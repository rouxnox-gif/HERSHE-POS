import React, { useState } from 'react';
import { PendingOrder } from '../types';
import { Clock, CheckCircle2, XCircle, CheckCheck, Eye, X, FileText, User } from 'lucide-react';
import { formatTimeDisplay } from '../utils/storage';

interface PendingApprovalsViewProps {
  pendingOrders: PendingOrder[];
  onApproveOrder: (pending: PendingOrder) => void;
  onRejectOrder: (orderId: string) => void;
  onApproveAll: () => void;
}

export const PendingApprovalsView: React.FC<PendingApprovalsViewProps> = ({
  pendingOrders,
  onApproveOrder,
  onRejectOrder,
  onApproveAll,
}) => {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedPending, setSelectedPending] = useState<PendingOrder | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleSingleApprove = (order: PendingOrder, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onApproveOrder(order);
    if (selectedPending?.orderId === order.orderId) {
      setSelectedPending(null);
    }
    showToast(`Approved order ${order.orderId}`);
  };

  const handleSingleReject = (orderId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onRejectOrder(orderId);
    if (selectedPending?.orderId === orderId) {
      setSelectedPending(null);
    }
    showToast(`Rejected order ${orderId}`);
  };

  const handleBatchApprove = () => {
    if (pendingOrders.length === 0) return;
    const count = pendingOrders.length;
    onApproveAll();
    showToast(`Approved ${count} order${count !== 1 ? 's' : ''}`);
  };

  return (
    <div className="max-w-6xl mx-auto w-full px-1.5 py-2 sm:p-4 md:p-6 space-y-4 sm:space-y-6 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-slate-950 font-extrabold px-5 py-3 rounded-xl shadow-2xl text-xs flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="p-3 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Pending Approvals</h2>
              <p className="text-xs text-slate-400">Review and approve web, delivery, and online pre-orders</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleBatchApprove}
              disabled={pendingOrders.length === 0}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-xs transition shadow-lg shadow-emerald-500/20 flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              APPROVE ALL ({pendingOrders.length})
            </button>
          </div>
        </div>

        {/* Streamlined Table: Shows Order ID, Staff Name, Payment Type, Price */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono font-bold border-b border-slate-800 text-[11px] sm:text-xs">
              <tr>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3">Order ID</th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3">Staff Name</th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3">Payment Type</th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-right">Price</th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {pendingOrders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    No pending approvals at the moment. All caught up! 🥤
                  </td>
                </tr>
              ) : (
                pendingOrders.map(p => (
                  <tr 
                    key={p.orderId}
                    onClick={() => setSelectedPending(p)}
                    className="hover:bg-slate-800/40 transition cursor-pointer"
                  >
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3 font-mono font-bold text-amber-400">{p.orderId}</td>
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-sky-500/10 text-sky-300 border border-sky-500/20 inline-flex items-center gap-1">
                        <User className="w-3 h-3 text-sky-400 shrink-0" />
                        {p.source ? p.source.replace(/^Staff\s*\((.*)\)$/i, '$1') : 'Staff'}
                      </span>
                    </td>
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3">
                      <span className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-bold inline-block border
                        ${p.paymentType === 'Binti Gym Transfer'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 font-extrabold'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                        }
                      `}>
                        {p.paymentType}
                      </span>
                    </td>
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-right font-mono font-bold text-emerald-400 text-xs sm:text-sm">
                      ${p.totalAmount.toFixed(2)}
                    </td>
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedPending(p)}
                          className="p-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 transition cursor-pointer active:scale-95"
                          title="View order details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleSingleApprove(p, e)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition flex items-center gap-1 cursor-pointer"
                          title="Approve order"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          onClick={(e) => handleSingleReject(p.orderId, e)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 font-bold text-xs transition flex items-center gap-1 cursor-pointer"
                          title="Reject order"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* POP UP DETAILS MODAL FOR PENDING ORDER */}
      {selectedPending && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-mono font-extrabold text-amber-400 text-base">{selectedPending.orderId}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border
                      ${selectedPending.paymentType === 'Binti Gym Transfer'
                        ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 font-extrabold'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                      }
                    `}>
                      {selectedPending.paymentType}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{selectedPending.date} at {formatTimeDisplay(selectedPending.time)} • Source: {selectedPending.source}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedPending(null)}
                className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Order ID</div>
                  <div className="font-mono font-bold text-xs text-amber-400 truncate">{selectedPending.orderId}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Payment</div>
                  <div className="font-bold text-xs text-slate-200 truncate">{selectedPending.paymentType}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Price</div>
                  <div className="font-mono font-bold text-xs text-emerald-400">${selectedPending.totalAmount.toFixed(2)}</div>
                </div>
              </div>

              {selectedPending.paymentType === 'Binti Gym Transfer' && (
                <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/30 text-purple-200 text-xs flex items-center justify-between">
                  <span className="font-bold text-purple-300">Binti Gym Transfer Notice</span>
                  <span className="text-[11px] font-semibold text-purple-200">Will be recorded as Cash on approval</span>
                </div>
              )}

              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ordered Items</div>
              <div className="border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800/60 bg-slate-950">
                {selectedPending.items.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-bold text-slate-100 flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-[10px] text-amber-400 font-bold">{item.qty}x</span>
                        <span>{item.name}</span>
                      </div>
                      {item.addonString && item.addonString !== 'None' && (
                        <div className="text-[11px] text-emerald-400/80 font-medium pl-6">
                          + {item.addonString}
                        </div>
                      )}
                    </div>
                    <div className="font-mono font-bold text-slate-200">
                      ${item.lineTotal.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-1.5 text-xs">
                <div className="flex justify-between text-base font-extrabold text-white">
                  <span>Total Amount Due:</span>
                  <span className="font-mono text-emerald-400">${selectedPending.totalAmount.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2">
              <button
                onClick={(e) => handleSingleReject(selectedPending.orderId, e)}
                className="px-3.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <XCircle className="w-4 h-4" />
                <span>Reject Order</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => handleSingleApprove(selectedPending, e)}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve Order</span>
                </button>
                <button
                  onClick={() => setSelectedPending(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold hover:bg-slate-700 transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
