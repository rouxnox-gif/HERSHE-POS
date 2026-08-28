import React, { useState, useEffect } from 'react';
import {
  registerNewStorePin,
  connectExistingStorePin,
  getStoredPinCode,
  clearStoredPinCode,
} from '../utils/firebaseSync';
import { StorageData } from '../utils/storage';
import {
  KeyRound,
  Store,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  X,
  Radio,
  Building2,
  Delete,
  RotateCcw
} from 'lucide-react';

interface StorePinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPinSuccess: (syncedData: StorageData, pinCode: string) => void;
  canCloseWithoutPin?: boolean;
}

export const StorePinModal: React.FC<StorePinModalProps> = ({
  isOpen,
  onClose,
  onPinSuccess,
  canCloseWithoutPin = false,
}) => {
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [pinDigits, setPinDigits] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentActivePin, setCurrentActivePin] = useState<string | null>(getStoredPinCode());

  useEffect(() => {
    if (isOpen) {
      const active = getStoredPinCode();
      setCurrentActivePin(active);
      setErrorMessage(null);
      setPinDigits('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleKeyPress = (digit: string) => {
    if (pinDigits.length < 4) {
      setPinDigits((prev) => prev + digit);
      setErrorMessage(null);
    }
  };

  const handleDelete = () => {
    setPinDigits((prev) => prev.slice(0, -1));
    setErrorMessage(null);
  };

  const handleClear = () => {
    setPinDigits('');
    setErrorMessage(null);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (pinDigits.length !== 4) {
      setErrorMessage('Please enter all 4 digits of your Store PIN.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      if (mode === 'new') {
        const data = await registerNewStorePin(pinDigits);
        setCurrentActivePin(pinDigits);
        onPinSuccess(data, pinDigits);
        onClose();
      } else {
        const data = await connectExistingStorePin(pinDigits);
        setCurrentActivePin(pinDigits);
        onPinSuccess(data, pinDigits);
        onClose();
      }
    } catch (err: any) {
      console.error('Store PIN error:', err);
      setErrorMessage(err?.message || 'Failed to process store PIN. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnectCurrentPin = () => {
    clearStoredPinCode();
    setCurrentActivePin(null);
    setPinDigits('');
    setErrorMessage(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-6">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                Store 4-Digit PIN Sync
                <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  REAL-TIME
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Connect your phone, laptop & tablet to the same store data
              </p>
            </div>
          </div>
          {canCloseWithoutPin && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Current Active Pin Status if set */}
        {currentActivePin && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <span className="text-xs font-bold text-white block">Connected to Store PIN</span>
                <span className="text-sm font-mono font-extrabold text-emerald-400">#{currentActivePin}</span>
              </div>
            </div>
            <button
              onClick={handleDisconnectCurrentPin}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-300 border border-slate-700/80 transition cursor-pointer"
            >
              Switch PIN
            </button>
          </div>
        )}

        {/* Mode Selector Tabs: Existing vs New */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-2xl border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('existing');
              setErrorMessage(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
              mode === 'existing'
                ? 'bg-slate-800 text-amber-300 shadow-md border border-amber-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Existing Store</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('new');
              setErrorMessage(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
              mode === 'new'
                ? 'bg-slate-800 text-emerald-300 shadow-md border border-emerald-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create New Store</span>
          </button>
        </div>

        {/* Mode Instruction */}
        <div className="text-center space-y-1">
          <p className="text-xs text-slate-300 font-medium">
            {mode === 'existing'
              ? 'Enter your store’s 4-digit PIN to listen & sync across all devices.'
              : 'Create a unique 4-digit PIN for your new store terminal.'}
          </p>
          {mode === 'new' && (
            <p className="text-[11px] text-amber-400 font-semibold flex items-center justify-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Rejects registration if PIN is already taken by another user.
            </p>
          )}
        </div>

        {/* 4 Discrete PIN Display Boxes */}
        <div className="flex items-center justify-center gap-3 py-2">
          {[0, 1, 2, 3].map((index) => {
            const digit = pinDigits[index];
            return (
              <div
                key={index}
                className={`w-14 h-16 rounded-2xl border-2 flex items-center justify-center text-2xl font-mono font-extrabold transition shadow-inner ${
                  digit
                    ? 'border-amber-400 bg-amber-500/10 text-white shadow-amber-500/10'
                    : 'border-slate-800 bg-slate-950 text-slate-600'
                }`}
              >
                {digit ? digit : '•'}
              </div>
            );
          })}
        </div>

        {/* Error Alert Box */}
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold block">Action Rejected</span>
              <p className="text-[11px] leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Numeric On-Screen Keypad */}
        <div className="grid grid-cols-3 gap-2 max-w-xs mx-auto">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleKeyPress(num)}
              disabled={loading || pinDigits.length >= 4}
              className="py-3.5 rounded-2xl bg-slate-950 hover:bg-slate-800 active:scale-95 text-white font-mono font-bold text-lg border border-slate-800 transition disabled:opacity-40 cursor-pointer"
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            onClick={handleClear}
            disabled={loading || !pinDigits}
            className="py-3.5 rounded-2xl bg-slate-950 hover:bg-slate-800 active:scale-95 text-slate-400 hover:text-white text-xs font-bold border border-slate-800 transition disabled:opacity-40 flex items-center justify-center cursor-pointer"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            disabled={loading || pinDigits.length >= 4}
            className="py-3.5 rounded-2xl bg-slate-950 hover:bg-slate-800 active:scale-95 text-white font-mono font-bold text-lg border border-slate-800 transition disabled:opacity-40 cursor-pointer"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={loading || !pinDigits}
            className="py-3.5 rounded-2xl bg-slate-950 hover:bg-slate-800 active:scale-95 text-slate-400 hover:text-white border border-slate-800 transition disabled:opacity-40 flex items-center justify-center cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {/* Submit Button */}
        <div className="pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={loading || pinDigits.length !== 4}
            className={`w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition shadow-xl active:scale-95 cursor-pointer disabled:opacity-50 ${
              mode === 'new'
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Verifying Store PIN...</span>
              </>
            ) : mode === 'new' ? (
              <>
                <PlusCircle className="w-5 h-5" />
                <span>Register Store PIN #{pinDigits || '____'}</span>
              </>
            ) : (
              <>
                <Store className="w-5 h-5" />
                <span>Connect Store PIN #{pinDigits || '____'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
