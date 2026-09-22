import React, { useState } from 'react';
import { Eye, AlertTriangle, ArrowRight } from 'lucide-react';

interface RevealModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<string>;
}

export const RevealModal: React.FC<RevealModalProps> = ({ isOpen, onClose, onConfirm }) => {
  const [revealedWord, setRevealedWord] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleConfirmReveal = async () => {
    setLoading(true);
    try {
      const word = await onConfirm();
      setRevealedWord(word);
    } catch (err) {
      console.error('Error revealing word:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="glass-panel w-full max-w-sm rounded-2xl p-6 border border-red-500/20 text-center relative overflow-hidden animate-scale-in">
        {/* Glow effect */}
        <div className="absolute -top-16 -left-16 w-32 h-32 bg-red-500/5 rounded-full blur-2xl" />

        {!revealedWord ? (
          <>
            <div className="mx-auto w-12 h-12 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-red-400" />
            </div>

            <h3 className="text-xl font-bold text-slate-100 tracking-tight">
              Give up & reveal word?
            </h3>
            
            <p className="text-slate-400 mt-2 text-sm leading-relaxed">
              Are you sure? You won't be able to make any more guesses for today's word once it's revealed.
            </p>

            <div className="flex gap-3 mt-6">
              <button
                onClick={onClose}
                disabled={loading}
                className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-350 rounded-xl font-medium transition-colors"
              >
                Cancel
              </button>
              
              <button
                onClick={handleConfirmReveal}
                disabled={loading}
                className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-slate-100 rounded-xl font-semibold transition-colors flex items-center justify-center gap-1.5"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-slate-400 border-t-red-200 rounded-full animate-spin" />
                ) : (
                  <>
                    <Eye className="w-4 h-4" /> Reveal
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto w-12 h-12 bg-slate-800 border border-slate-700/50 rounded-full flex items-center justify-center mb-4">
              <Eye className="w-6 h-6 text-slate-300" />
            </div>

            <h3 className="text-xl font-bold text-slate-100 tracking-tight animate-fade-in">
              Today's Word Was:
            </h3>

            <div className="my-5 p-4 bg-slate-900 border border-slate-850 rounded-2xl inline-block animate-bounce shadow-md">
              <span className="text-3xl font-extrabold text-red-400 tracking-wide uppercase px-4 select-all">
                {revealedWord}
              </span>
            </div>

            <p className="text-slate-400 text-xs mt-1">
              Come back tomorrow for a new semantic target word!
            </p>

            <button
              onClick={onClose}
              className="mt-6 w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-medium transition-colors flex items-center justify-center gap-1.5"
            >
              Back to Game <ArrowRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
