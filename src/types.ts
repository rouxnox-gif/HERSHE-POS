export type PaymentMethod = 'Cash' | 'Card Lulu' | 'Card Mizah' | 'Binti Gym Transfer';

export interface Product {
  id: string;
  name: string;
  price: number;
  category?: string;
}

export interface CartItem {
  id: string;
  name: string;
  basePrice: number;
  qty: number;
  protein: boolean;
  oat: boolean;
  lineTotal?: number;
}

export interface OrderItem {
  name: string;
  addonString: string;
  qty: number;
  lineTotal: number;
  finalPrice: number;
}

export interface Order {
  orderId: string;
  date: string;
  time: string;
  paymentType: PaymentMethod;
  subtotal: number;
  discountValue: number;
  totalAmount: number;
  items: OrderItem[];
  itemsSummary?: string;
  staffName?: string;
  paymentReceivedDate?: string;
  paymentReceivedTime?: string;
  paymentReceivedAt?: string;
}

export interface Expense {
  id: string;
  date: string;
  description: string;
  paymentType: PaymentMethod;
  amount: number;
}

export interface PendingOrder {
  orderId: string;
  date: string;
  time: string;
  totalAmount: number;
  paymentType: PaymentMethod;
  source: string;
  itemsSummary: string;
  staffName?: string;
  inventoryDeducted?: boolean;
  items: {
    name: string;
    qty: number;
    price: number;
    protein?: boolean;
    oat?: boolean;
    addonString?: string;
    lineTotal?: number;
  }[];
}

export interface AccountBalances {
  cash: number;
  cardLulu: number;
  cardMizah: number;
  total: number;
}

export interface DailyAccountBreakdown {
  date: string;
  cashIn: number;
  cashOut: number;
  cashNet: number;
  luluIn: number;
  luluOut: number;
  luluNet: number;
  mizahIn: number;
  mizahOut: number;
  mizahNet: number;
  totalSales: number;
  totalExpenses: number;
  dailyNet: number;
  asOfCash: number;
  asOfCardLulu: number;
  asOfCardMizah: number;
  asOfTotal: number;
}

export interface PeriodReport {
  totalSales: number;
  cashSales: number;
  luluSales: number;
  mizahSales: number;
  totalExpenses: number;
  cashExpenses: number;
  luluExpenses: number;
  mizahExpenses: number;
  netProfit: number;
}

export interface PartnerShare {
  id: string;
  name: string;
  percentage: number;
}

export interface MonthlyDistributionConfig {
  month: string;
  juices: number;
  juiceCount?: number;
  rental: number;
  bottles: number;
  customAccountNet?: number | null;
  cashCarriedForward: number;
  partners: PartnerShare[];
}

export interface InventoryItem {
  id: string;
  productName: string;
  currentStock: number;
  unit: string; // e.g. 'bottles' | 'shots' | 'cups' | 'pcs'
  lowStockThreshold: number;
  costPerUnit?: number;
  lastRestockedDate?: string;
  lastRestockedQty?: number;
}

export interface InventoryLog {
  id: string;
  timestamp: string;
  date: string;
  time: string;
  productName: string;
  type: 'sale' | 'restock' | 'spoilage' | 'adjustment';
  quantityChange: number;
  balanceAfter: number;
  reason?: string;
  staffName?: string;
}

export type TabType = 'dashboard' | 'sales' | 'inventory' | 'expenses' | 'monthly' | 'distribution' | 'history' | 'pending' | 'receipts';

export type UserRole = 'admin' | 'staff';

export interface UserSession {
  name: string;
  role: UserRole;
  checkInTime: string;
  date: string;
}

export interface StaffShift {
  id: string;
  staffName: string;
  role: UserRole;
  checkInDate: string;
  checkInTime: string;
  checkOutTime?: string;
  status: 'active' | 'ended';
}
