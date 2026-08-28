import React from 'react';
import { StaffShift } from '../types';
import { Clock, UserCheck, ShieldCheck, X, CheckCircle, Calendar } from 'lucide-react';

interface ShiftLogModalProps {
  shifts: StaffShift[];
  onClose: () => void;
  onClearShifts?: () => void;
}

export const ShiftLogModal: React.FC<ShiftLogModalProps> = ({
  shifts,
  onClose,
  onClearShifts,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl p-5 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">Staff Shift Logs & Attendance</h3>
              <p className="text-[11px] text-slate-400">Record of staff check-ins, check-outs, and active shifts</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Shift List Table */}
        <div className="overflow-y-auto flex-1 min-h-0 pr-1 space-y-2">
          {shifts.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs">
              No staff shift records found yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
                  <th className="py-2 px-3">Staff Name</th>
                  <th className="py-2 px-3">Role</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Check In</th>
                  <th className="py-2 px-3">Check Out</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {shifts.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-2.5 px-3 font-bold text-slate-200">{s.staffName}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${s.role === 'admin' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>
                        {s.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-400">{s.checkInDate}</td>
                    <td className="py-2.5 px-3 font-mono text-emerald-400">{s.checkInTime}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-400">{s.checkOutTime || '—'}</td>
                    <td className="py-2.5 px-3 text-center">
                      {s.status === 'active' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Active
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                          Ended
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800 shrink-0">
          <span className="text-[11px] text-slate-500">Total shifts recorded: {shifts.length}</span>

          <div className="flex items-center gap-2">
            {shifts.length > 0 && onClearShifts && (
              <button
                onClick={onClearShifts}
                className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-bold text-xs transition cursor-pointer"
              >
                Clear Log
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
