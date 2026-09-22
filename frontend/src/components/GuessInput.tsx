import React, { useState, useEffect } from 'react';
import { Send } from 'lucide-react';

interface GuessInputProps {
  onGuess: (word: string) => Promise<boolean>;
  disabled: boolean;
  shakeTrigger: number;
}

export const GuessInput: React.FC<GuessInputProps> = ({ onGuess, disabled, shakeTrigger }) => {
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [shouldShake, setShouldShake] = useState(false);

  // Trigger shake animation
  useEffect(() => {
    if (shakeTrigger > 0) {
      setShouldShake(true);
      const timer = setTimeout(() => setShouldShake(false), 500);
      return () => clearTimeout(timer);
    }
  }, [shakeTrigger]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || loading) return;

    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return;

    // Client-side regex check for alphabetic words only
    if (!/^[a-z]+$/.test(trimmed)) {
      setShouldShake(true);
      setTimeout(() => setShouldShake(false), 500);
      return;
    }

    setLoading(true);
    const success = await onGuess(trimmed);
    setLoading(false);

    if (success) {
      setValue('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-lg mx-auto">
      <div 
        className={`flex items-center gap-2 bg-slate-900 border border-slate-700/80 rounded-xl p-2 transition-all duration-300 focus-within:border-emerald-500/80 focus-within:ring-2 focus-within:ring-emerald-500/10 shadow-lg ${
          shouldShake ? 'animate-shake border-red-500/80 focus-within:border-red-500/80 focus-within:ring-red-500/10' : ''
        }`}
      >
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^a-zA-Z]/g, ''))}
          disabled={disabled || loading}
          placeholder={disabled ? "Game completed for today" : "Type your guess..."}
          className="flex-1 bg-transparent px-3 py-2 text-slate-100 placeholder-slate-400 focus:outline-none disabled:opacity-50 text-lg tracking-wide"
          maxLength={20}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        <button
          type="submit"
          disabled={disabled || loading || !value.trim()}
          className="flex items-center justify-center p-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-slate-100 disabled:text-slate-500 rounded-lg transition-colors duration-200"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-slate-500 border-t-emerald-100 rounded-full animate-spin" />
          ) : (
            <Send className="w-5 h-5" />
          )}
        </button>
      </div>
    </form>
  );
};
