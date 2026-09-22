import React, { useState } from 'react';
import { HelpCircle, Eye, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import type { GuessItem } from './GuessList';

interface HintSystemProps {
  guesses: GuessItem[];
  revealedHints: GuessItem[];
  onUnlockHint: (closestRank: number) => Promise<void>;
  disabled: boolean;
}

export const HintSystem: React.FC<HintSystemProps> = ({
  guesses,
  revealedHints,
  onUnlockHint,
  disabled
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Compute the player's closest guess rank. Defaults to 15000 (max vocabulary size)
  const closestRank = guesses.length > 0
    ? Math.min(...guesses.map(g => g.rank))
    : 15000;

  // Next hint target rank (half of closest guess, clamped to a minimum of 2)
  const nextHintRank = Math.max(2, Math.floor(closestRank / 2));

  // Determine if hints are disabled (e.g. they solved it, or they are already at rank 2)
  const isHintDisabled = disabled || closestRank <= 2;

  const handleRequestHint = async () => {
    if (isHintDisabled || loading) return;
    setLoading(true);
    try {
      await onUnlockHint(closestRank);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto mt-6">
      <div className="border border-slate-800 bg-slate-900/40 rounded-xl overflow-hidden shadow-sm">
        {/* Toggle Button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full p-4 flex items-center justify-between hover:bg-slate-900/60 transition-colors"
        >
          <div className="flex items-center gap-2.5 text-slate-200 font-semibold text-[15px]">
            <HelpCircle className="w-5 h-5 text-emerald-400" />
            <span>Hint System</span>
            {revealedHints.length > 0 && (
              <span className="bg-emerald-500/20 text-emerald-350 text-xs px-2 py-0.5 rounded-full border border-emerald-500/10 font-bold">
                {revealedHints.length} Used
              </span>
            )}
          </div>
          {isOpen ? (
            <ChevronUp className="w-5 h-5 text-slate-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-400" />
          )}
        </button>

        {/* Hints Content */}
        {isOpen && (
          <div className="border-t border-slate-800/80 p-4 space-y-4 bg-slate-900/20">
            <p className="text-xs text-slate-400 leading-relaxed">
              Stuck? Request a hint! It dynamically reveals a word that is <strong>twice as close</strong> (half the rank number) as your current best guess.
            </p>

            {/* Request Hint Action */}
            <div className="bg-slate-950/40 border border-slate-850 p-4 rounded-xl text-center">
              {closestRank <= 2 ? (
                <div className="text-xs text-amber-400/90 font-medium">
                  You are extremely close (Rank {closestRank})! Hints are disabled when you are only one step away from the target word.
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="text-xs text-slate-400">
                    Your Best Guess Rank: <span className="text-slate-200 font-semibold">{guesses.length > 0 ? closestRank.toLocaleString() : 'None (15,000)'}</span>
                  </div>
                  <button
                    onClick={handleRequestHint}
                    disabled={isHintDisabled || loading}
                    className="mt-1 w-full max-w-sm flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-850 text-slate-100 disabled:text-slate-500 rounded-lg font-semibold text-sm transition-colors duration-200"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-slate-450 border-t-slate-100 rounded-full animate-spin" />
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        <span>Ask for Hint (Reveals Rank {nextHintRank.toLocaleString()})</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Hint History list */}
            {revealedHints.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider pl-1">
                  Revealed Hints
                </div>
                <div className="grid gap-2">
                  {revealedHints.map((hint, idx) => (
                    <div
                      key={`${hint.word}-${idx}`}
                      className="flex items-center justify-between p-3 rounded-lg border bg-emerald-950/10 border-emerald-500/20 shadow-sm animate-slide-in"
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="capitalize font-bold text-emerald-400 select-all text-sm">
                          {hint.word}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-emerald-450 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/10">
                        Rank {hint.rank.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
