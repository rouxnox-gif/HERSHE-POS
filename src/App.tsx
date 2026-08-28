import React, { useState, useEffect, useMemo } from 'react';
import { TabType, Product, Order, Expense, PendingOrder, OrderItem, UserSession, StaffShift, PaymentMethod, InventoryItem, InventoryLog } from './types';
import { loadStorageData, resetToDefaultData, deductInventoryForOrderItems, restoreInventoryForOrderItems } from './utils/storage';
import { getBruneiDateString, getBruneiTimeString } from './data/initialData';
import { subscribeToFirebaseSync, saveDataToFirebase, getStoredPinCode } from './utils/firebaseSync';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { PosTerminalView } from './components/PosTerminalView';
import { InventoryView } from './components/InventoryView';
import { ExpensesView } from './components/ExpensesView';
import { ReportsView } from './components/ReportsView';
import { HistoryView } from './components/HistoryView';
import { PendingApprovalsView } from './components/PendingApprovalsView';
import { ReceiptsHistoryView } from './components/ReceiptsHistoryView';
import { PartnershipDistributionView } from './components/PartnershipDistributionView';
import { ReceiptModal } from './components/ReceiptModal';
import { StaffCheckInModal } from './components/StaffCheckInModal';
import { ShiftLogModal } from './components/ShiftLogModal';
import { GoogleSheetsSyncModal } from './components/GoogleSheetsSyncModal';
import { StorePinModal } from './components/StorePinModal';
import { ResetConfirmModal } from './components/ResetConfirmModal';

export default function App() {
  const [data, setData] = useState(() => loadStorageData());
  const [activeTab, setActiveTab] = useState<TabType>('sales');
  const [activePinCode, setActivePinCode] = useState<string | null>(() => getStoredPinCode());
  const [storePinModalOpen, setStorePinModalOpen] = useState<boolean>(() => !getStoredPinCode());

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('hershe_sidebar_collapsed') === 'true';
  });

  const [activeReceipt, setActiveReceipt] = useState<Order | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState<boolean>(false);
  const [shiftLogsOpen, setShiftLogsOpen] = useState<boolean>(false);
  const [googleSheetsOpen, setGoogleSheetsOpen] = useState<boolean>(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState<boolean>(false);

  // Low stock counter for header badge
  const lowStockCount = useMemo(() => {
    if (!data.inventory) return 0;
    return data.inventory.filter(it => it.currentStock <= it.lowStockThreshold).length;
  }, [data.inventory]);

  // Real-time synchronization across devices (Mobile Phone, Desktop, Tablet, etc.) listening to store 4-digit PIN
  useEffect(() => {
    const unsubscribe = subscribeToFirebaseSync((syncedData) => {
      setData(syncedData);
    });
    return () => unsubscribe();
  }, [activePinCode]);

  useEffect(() => {
    localStorage.setItem('hershe_sidebar_collapsed', String(collapsed));
  }, [collapsed]);

  // Lock staff to POS terminal view only
  useEffect(() => {
    if (data.currentUser?.role === 'staff' && activeTab !== 'sales') {
      setActiveTab('sales');
    }
  }, [data.currentUser, activeTab]);

  // Save changes to Firebase and local storage whenever data mutates
  const updateData = (newData: typeof data) => {
    setData(newData);
    saveDataToFirebase(newData);
  };

  // Staff Check-In
  const handleCheckIn = (session: UserSession, newShift: StaffShift) => {
    const updatedShifts = [newShift, ...data.shifts];
    updateData({
      ...data,
      currentUser: session,
      shifts: updatedShifts,
    });
    if (session.role === 'staff') {
      setActiveTab('sales');
    }
  };

  // End Shift / Logout
  const handleEndShift = () => {
    if (!data.currentUser) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    const updatedShifts = data.shifts.map(s => {
      if (s.status === 'active' && s.staffName.toLowerCase().includes(data.currentUser!.name.toLowerCase())) {
        return { ...s, status: 'ended' as const, checkOutTime: timeStr };
      }
      return s;
    });

    updateData({
      ...data,
      currentUser: null,
      shifts: updatedShifts,
    });
    setActiveTab('sales');
  };

  // Clear Shift Logs (Admin)
  const handleClearShiftLogs = () => {
    updateData({
      ...data,
      shifts: [],
    });
  };

  // Charge order from POS terminal
  const handleChargeOrder = (newOrder: Order) => {
    const activeShiftStaff = data.shifts.find(s => s.status === 'active')?.staffName;
    const resolvedStaffName = newOrder.staffName || data.currentUser?.name || activeShiftStaff || 'Admin';

    if (data.currentUser?.role === 'staff') {
      // Automatically deduct inventory stock immediately upon checkout from staff terminal and record audit log
      const { updatedInventory, updatedLogs } = deductInventoryForOrderItems(
        newOrder.items.map(it => ({ name: it.name, qty: it.qty })),
        newOrder.orderId,
        resolvedStaffName,
        data.inventory,
        data.inventoryLogs,
        newOrder.date,
        newOrder.time
      );

      // Staff sales move to Pending Orders for Admin approval
      const pendingOrder: PendingOrder = {
        orderId: newOrder.orderId,
        date: newOrder.date,
        time: newOrder.time,
        totalAmount: newOrder.totalAmount,
        paymentType: newOrder.paymentType,
        source: `Staff (${resolvedStaffName})`,
        staffName: resolvedStaffName,
        inventoryDeducted: true,
        itemsSummary: newOrder.itemsSummary || newOrder.items.map(i => `${i.qty}x ${i.name}`).join(', '),
        items: newOrder.items.map(i => ({
          name: i.name,
          qty: i.qty,
          price: (i.lineTotal || i.finalPrice) / (i.qty || 1),
          protein: i.addonString.includes('Protein'),
          oat: i.addonString.includes('Oat'),
          addonString: i.addonString,
          lineTotal: i.lineTotal || i.finalPrice,
        })),
      };

      const updatedPending = [pendingOrder, ...data.pendingOrders];
      updateData({
        ...data,
        pendingOrders: updatedPending,
        inventory: updatedInventory,
        inventoryLogs: updatedLogs,
      });
    } else {
      // Admin sales go directly to completed sales (Binti Gym Transfer is counted as Cash)
      const finalPaymentType: PaymentMethod = newOrder.paymentType === 'Binti Gym Transfer' ? 'Cash' : newOrder.paymentType;
      const approveDate = getBruneiDateString();
      const approveTime = getBruneiTimeString();
      const orderWithStaff: Order = {
        ...newOrder,
        paymentType: finalPaymentType,
        staffName: resolvedStaffName,
        paymentReceivedDate: newOrder.paymentReceivedDate || newOrder.date || approveDate,
        paymentReceivedTime: newOrder.paymentReceivedTime || newOrder.time || approveTime,
        paymentReceivedAt: newOrder.paymentReceivedAt || `${newOrder.date || approveDate} ${newOrder.time || approveTime}`,
      };
      const updatedOrders = [orderWithStaff, ...data.orders];

      // Automatically deduct inventory stock for completed sale
      const { updatedInventory, updatedLogs } = deductInventoryForOrderItems(
        newOrder.items.map(it => ({ name: it.name, qty: it.qty })),
        orderWithStaff.orderId,
        resolvedStaffName,
        data.inventory,
        data.inventoryLogs,
        orderWithStaff.paymentReceivedDate,
        orderWithStaff.paymentReceivedTime
      );

      updateData({
        ...data,
        orders: updatedOrders,
        inventory: updatedInventory,
        inventoryLogs: updatedLogs,
      });
      
      // Automatically trigger receipt display for Admin
      setActiveReceipt(orderWithStaff);
      setReceiptModalOpen(true);
    }
  };

  // Save new custom drink to catalog
  const handleSaveNewProduct = (newProd: Product) => {
    const updatedProducts = [...data.products, newProd];
    updateData({ ...data, products: updatedProducts });
  };

  // Update existing drink in catalog
  const handleUpdateProduct = (updatedProd: Product) => {
    const updatedProducts = data.products.map(p => p.id === updatedProd.id ? updatedProd : p);
    updateData({ ...data, products: updatedProducts });
  };

  // Delete drink from catalog
  const handleDeleteProduct = (productId: string) => {
    const updatedProducts = data.products.filter(p => p.id !== productId);
    updateData({ ...data, products: updatedProducts });
  };

  // Add Expense
  const handleAddExpense = (newExp: Expense) => {
    const updatedExpenses = [newExp, ...data.expenses];
    updateData({ ...data, expenses: updatedExpenses });
  };

  // Delete Expense
  const handleDeleteExpense = (id: string) => {
    const updatedExpenses = data.expenses.filter(e => e.id !== id);
    updateData({ ...data, expenses: updatedExpenses });
  };

  // Approve single pending order
  const handleApprovePendingOrder = (pending: PendingOrder) => {
    let subtotal = 0;
    const items: OrderItem[] = pending.items.map(it => {
      const addons: string[] = [];
      if (it.protein) addons.push('With Protein');
      if (it.oat) addons.push('With Oat');

      const addonStr = it.addonString || (addons.length > 0 ? addons.join(', ') : 'None');
      let lineTotal = it.lineTotal !== undefined ? it.lineTotal : ((it.price || 0) + (it.protein ? 2.0 : 0) + (it.oat ? 0.5 : 0)) * (it.qty || 1);
      subtotal += lineTotal;

      return {
        name: it.name,
        addonString: addonStr,
        qty: it.qty || 1,
        lineTotal: lineTotal,
        finalPrice: lineTotal,
      };
    });

    const finalSubtotal = subtotal > 0 ? subtotal : pending.totalAmount;

    const extractedStaff = pending.staffName || (pending.source ? pending.source.replace(/^Staff\s*\((.*)\)$/i, '$1').replace(/[()]/g, '').trim() : 'Staff');

    // Binti Gym Transfer is counted as Cash when approved
    const approvedPaymentType: PaymentMethod = pending.paymentType === 'Binti Gym Transfer' ? 'Cash' : pending.paymentType;
    const approveDate = getBruneiDateString();
    const approveTime = getBruneiTimeString();

    const newOrder: Order = {
      orderId: pending.orderId,
      date: pending.date,
      time: pending.time,
      paymentType: approvedPaymentType,
      subtotal: finalSubtotal,
      discountValue: Math.max(0, finalSubtotal - pending.totalAmount),
      totalAmount: pending.totalAmount || finalSubtotal,
      items: items,
      itemsSummary: pending.itemsSummary,
      staffName: extractedStaff,
      paymentReceivedDate: approveDate,
      paymentReceivedTime: approveTime,
      paymentReceivedAt: `${approveDate} ${approveTime}`,
    };

    const updatedOrders = [newOrder, ...data.orders];
    const updatedPending = data.pendingOrders.filter(p => p.orderId !== pending.orderId);

    // Only deduct inventory if it hasn't already been deducted at checkout
    let updatedInventory = data.inventory || [];
    let updatedLogs = data.inventoryLogs || [];
    if (!pending.inventoryDeducted) {
      const res = deductInventoryForOrderItems(
        pending.items.map(it => ({ name: it.name, qty: it.qty })),
        newOrder.orderId,
        extractedStaff,
        data.inventory,
        data.inventoryLogs,
        approveDate,
        approveTime
      );
      updatedInventory = res.updatedInventory;
      updatedLogs = res.updatedLogs;
    }

    updateData({
      ...data,
      orders: updatedOrders,
      pendingOrders: updatedPending,
      inventory: updatedInventory,
      inventoryLogs: updatedLogs,
    });

    // Show receipt for approved order
    setActiveReceipt(newOrder);
    setReceiptModalOpen(true);
  };

  // Reject pending order (and restore stock if it was deducted upon staff checkout)
  const handleRejectPendingOrder = (orderId: string) => {
    const targetPending = data.pendingOrders.find(p => p.orderId === orderId);
    const updatedPending = data.pendingOrders.filter(p => p.orderId !== orderId);

    let updatedInventory = data.inventory || [];
    let updatedLogs = data.inventoryLogs || [];

    if (targetPending && targetPending.inventoryDeducted) {
      const extractedStaff = targetPending.staffName || (targetPending.source ? targetPending.source.replace(/^Staff\s*\((.*)\)$/i, '$1').replace(/[()]/g, '').trim() : 'Staff');
      const res = restoreInventoryForOrderItems(
        targetPending.items.map(it => ({ name: it.name, qty: it.qty })),
        targetPending.orderId,
        extractedStaff,
        data.inventory,
        data.inventoryLogs,
        `Order #${targetPending.orderId} rejected by Admin - stock restored`
      );
      updatedInventory = res.updatedInventory;
      updatedLogs = res.updatedLogs;
    }

    updateData({
      ...data,
      pendingOrders: updatedPending,
      inventory: updatedInventory,
      inventoryLogs: updatedLogs,
    });
  };

  // Approve all pending orders in batch
  const handleApproveAllPending = () => {
    if (data.pendingOrders.length === 0) return;

    const approveDate = getBruneiDateString();
    const approveTime = getBruneiTimeString();

    let curInv = data.inventory || [];
    let curLogs = data.inventoryLogs || [];

    const newOrders: Order[] = data.pendingOrders.map(pending => {
      let subtotal = 0;
      const items: OrderItem[] = pending.items.map(it => {
        const addons: string[] = [];
        if (it.protein) addons.push('With Protein');
        if (it.oat) addons.push('With Oat');

        const addonStr = it.addonString || (addons.length > 0 ? addons.join(', ') : 'None');
        let lineTotal = it.lineTotal !== undefined ? it.lineTotal : ((it.price || 0) + (it.protein ? 2.0 : 0) + (it.oat ? 0.5 : 0)) * (it.qty || 1);
        subtotal += lineTotal;

        return {
          name: it.name,
          addonString: addonStr,
          qty: it.qty || 1,
          lineTotal: lineTotal,
          finalPrice: lineTotal,
        };
      });

      const finalSubtotal = subtotal > 0 ? subtotal : pending.totalAmount;
      const extractedStaff = pending.staffName || (pending.source ? pending.source.replace(/^Staff\s*\((.*)\)$/i, '$1').replace(/[()]/g, '').trim() : 'Staff');

      // Binti Gym Transfer is counted as Cash when approved
      const approvedPaymentType: PaymentMethod = pending.paymentType === 'Binti Gym Transfer' ? 'Cash' : pending.paymentType;

      // Deduct inventory only for orders where inventory wasn't already deducted upon checkout
      if (!pending.inventoryDeducted) {
        const res = deductInventoryForOrderItems(
          pending.items.map(it => ({ name: it.name, qty: it.qty })),
          pending.orderId,
          extractedStaff,
          curInv,
          curLogs,
          approveDate,
          approveTime
        );
        curInv = res.updatedInventory;
        curLogs = res.updatedLogs;
      }

      return {
        orderId: pending.orderId,
        date: pending.date,
        time: pending.time,
        paymentType: approvedPaymentType,
        subtotal: finalSubtotal,
        discountValue: Math.max(0, finalSubtotal - pending.totalAmount),
        totalAmount: pending.totalAmount || finalSubtotal,
        items: items,
        itemsSummary: pending.itemsSummary,
        staffName: extractedStaff,
        paymentReceivedDate: approveDate,
        paymentReceivedTime: approveTime,
        paymentReceivedAt: `${approveDate} ${approveTime}`,
      };
    });

    updateData({
      ...data,
      orders: [...newOrders, ...data.orders],
      pendingOrders: [],
      inventory: curInv,
      inventoryLogs: curLogs,
    });
  };

  // Reset Store Data
  const handleResetData = () => {
    const reset = resetToDefaultData();
    updateData(reset);
  };

  // Delete specific order from sales history
  const handleDeleteOrder = (orderId: string) => {
    const updatedOrders = data.orders.filter(o => o.orderId !== orderId);
    updateData({ ...data, orders: updatedOrders });
  };

  // Clear all sales history
  const handleClearAllHistory = () => {
    updateData({ ...data, orders: [] });
  };

  // Update partnership distribution config per month
  const handleUpdateDistribution = (month: string, config: any) => {
    const updatedDistributions = {
      ...(data.distributions || {}),
      [month]: config,
    };
    updateData({
      ...data,
      distributions: updatedDistributions,
    });
  };

  // View specific receipt
  const handleViewReceipt = (order: Order) => {
    setActiveReceipt(order);
    setReceiptModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row font-sans selection:bg-emerald-500 selection:text-slate-950 overflow-x-hidden">
      {/* Staff Check-In Screen Overlay when not checked in */}
      {!data.currentUser && (
        <StaffCheckInModal
          onCheckIn={handleCheckIn}
          activeShiftCount={data.shifts.length}
        />
      )}

      {/* Admin Shift Logs Modal */}
      {shiftLogsOpen && (
        <ShiftLogModal
          shifts={data.shifts}
          onClose={() => setShiftLogsOpen(false)}
          onClearShifts={handleClearShiftLogs}
        />
      )}

      {/* Sidebar Header Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        pendingCount={data.pendingOrders.length}
        lowStockCount={lowStockCount}
        onResetData={() => setResetConfirmOpen(true)}
        currentUser={data.currentUser}
        onEndShift={handleEndShift}
        onOpenShiftLogs={() => setShiftLogsOpen(true)}
        onOpenGoogleSheets={() => setGoogleSheetsOpen(true)}
        activePinCode={activePinCode}
        onOpenStorePinModal={() => setStorePinModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto no-scrollbar h-[calc(100vh-56px)] md:h-screen bg-slate-950 flex flex-col pb-20 md:pb-0">
        <div className="flex-1">
          {/* Pos Terminal View - rendered when activeTab is sales or user is staff */}
          {(activeTab === 'sales' || data.currentUser?.role === 'staff') && (
            <PosTerminalView
              products={data.products}
              inventory={data.inventory}
              onSaveNewProduct={handleSaveNewProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onChargeOrder={handleChargeOrder}
              currentUserRole={data.currentUser?.role}
              currentUserName={data.currentUser?.name}
              activeShiftStaffName={data.shifts.find(s => s.status === 'active')?.staffName}
            />
          )}

          {data.currentUser?.role !== 'staff' && activeTab === 'inventory' && (
            <InventoryView
              inventory={data.inventory || []}
              inventoryLogs={data.inventoryLogs || []}
              orders={data.orders}
              products={data.products}
              onUpdateInventory={(updatedInv, updatedLogs) => {
                updateData({
                  ...data,
                  inventory: updatedInv,
                  inventoryLogs: updatedLogs,
                });
              }}
              currentUserRole={data.currentUser?.role}
              currentUserName={data.currentUser?.name || 'Admin'}
            />
          )}

          {data.currentUser?.role !== 'staff' && activeTab === 'dashboard' && (
            <DashboardView orders={data.orders} expenses={data.expenses} />
          )}

          {data.currentUser?.role !== 'staff' && activeTab === 'expenses' && (
            <ExpensesView
              expenses={data.expenses}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
            />
          )}

          {data.currentUser?.role !== 'staff' && activeTab === 'monthly' && (
            <ReportsView
              orders={data.orders}
              expenses={data.expenses}
              onOpenGoogleSheets={() => setGoogleSheetsOpen(true)}
            />
          )}

          {data.currentUser?.role !== 'staff' && activeTab === 'distribution' && (
            <PartnershipDistributionView
              orders={data.orders}
              expenses={data.expenses}
              savedDistributions={data.distributions}
              onUpdateDistribution={handleUpdateDistribution}
            />
          )}

          {data.currentUser?.role !== 'staff' && activeTab === 'history' && (
            <HistoryView
              orders={data.orders}
              onDeleteOrder={handleDeleteOrder}
              onClearAllHistory={handleClearAllHistory}
              onViewReceipt={handleViewReceipt}
            />
          )}

          {data.currentUser?.role !== 'staff' && activeTab === 'pending' && (
            <PendingApprovalsView
              pendingOrders={data.pendingOrders}
              onApproveOrder={handleApprovePendingOrder}
              onRejectOrder={handleRejectPendingOrder}
              onApproveAll={handleApproveAllPending}
            />
          )}

          {data.currentUser?.role !== 'staff' && activeTab === 'receipts' && (
            <ReceiptsHistoryView
              orders={data.orders}
              onViewReceipt={handleViewReceipt}
              onDeleteOrder={handleDeleteOrder}
            />
          )}
        </div>
      </main>

      {/* Global Thermal Receipt Modal */}
      <ReceiptModal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        order={activeReceipt}
      />

      {/* Google Sheets Live Sync Modal */}
      <GoogleSheetsSyncModal
        isOpen={googleSheetsOpen}
        onClose={() => setGoogleSheetsOpen(false)}
        data={data}
      />

      {/* 4-Digit Store PIN Gateway & Real-Time Sync Modal */}
      <StorePinModal
        isOpen={storePinModalOpen}
        canCloseWithoutPin={Boolean(activePinCode)}
        onClose={() => setStorePinModalOpen(false)}
        onPinSuccess={(syncedData, pinCode) => {
          setActivePinCode(pinCode);
          setData(syncedData);
        }}
      />

      {/* Confirmation Modal before resetting store data */}
      <ResetConfirmModal
        isOpen={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleResetData}
      />
    </div>
  );
}
