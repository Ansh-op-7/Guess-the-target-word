import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Share2, Check, Trophy, Sparkles } from 'lucide-react';
import type { GuessItem } from './GuessList';

interface WinScreenProps {
  guesses: GuessItem[];
  hintsCount: number;
  gameId: number;
  date: string;
  onClose: () => void;
}

export const WinScreen: React.FC<WinScreenProps> = ({
  guesses,
  hintsCount,
  gameId,
  date,
  onClose
}) => {
  const [copied, setCopied] = useState(false);

  // Trigger confetti on mount
  useEffect(() => {
    // Standard confetti splash
    confetti({
      particleCount: 150,
      spread: 80,
      origin: { y: 0.6 }
    });

    // Secondary delayed showers
    const end = Date.now() + 2 * 1000;
    const interval = setInterval(() => {
      if (Date.now() > end) return clearInterval(interval);
      confetti({
        startVelocity: 30,
        spread: 360,
        ticks: 60,
        origin: { x: Math.random(), y: Math.random() - 0.2 }
      });
    }, 250);

    return () => clearInterval(interval);
  }, []);

  // Compute guess categories
  const greenCount = guesses.filter(g => g.rank <= 100 && g.rank > 1).length;
  const yellowCount = guesses.filter(g => g.rank > 100 && g.rank <= 1000).length;
  const grayCount = guesses.filter(g => g.rank > 1000).length;
  const totalGuesses = guesses.length;

  const handleShare = () => {
    const text = `WordRank #${gameId} (${date})
Guesses: ${totalGuesses}
Hints Used: ${hintsCount}

🟩 (Very Close): ${greenCount}
🟨 (Medium): ${yellowCount}
⬛ (Far): ${grayCount}
⭐ (Target Word): 1

Play WordRank today!`;

    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 border border-emerald-500/20 text-center relative overflow-hidden animate-scale-in">
        {/* Glow effect */}
        <div className="absolute -top-16 -left-16 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl" />
        <div className="absolute -bottom-16 -right-16 w-32 h-32 bg-teal-500/10 rounded-full blur-2xl" />

        <div className="mx-auto w-16 h-16 bg-emerald-500/20 border border-emerald-500/30 rounded-full flex items-center justify-center mb-4">
          <Trophy className="w-8 h-8 text-emerald-400" />
        </div>

        <h2 className="text-3xl font-extrabold font-sans text-slate-100 tracking-tight flex items-center justify-center gap-2">
          Splendid! <Sparkles className="w-6 h-6 text-emerald-400" />
        </h2>
        <p className="text-slate-400 mt-2 text-md">
          You guessed today's target word!
        </p>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 my-6">
          <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3">
            <div className="text-2xl font-bold text-slate-100">{totalGuesses}</div>
            <div className="text-xs text-slate-400 mt-0.5">Guesses Taken</div>
          </div>
          <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3">
            <div className="text-2xl font-bold text-slate-100">{hintsCount}</div>
            <div className="text-xs text-slate-400 mt-0.5">Hints Used</div>
          </div>
        </div>

        {/* Breakdown details */}
        <div className="bg-slate-900/30 border border-slate-850/60 rounded-xl p-4 mb-6 text-left space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Guess Proximity Breakdown
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-emerald-500" />
              <span className="text-slate-350">Very Close (Rank 2-100)</span>
            </span>
            <span className="text-slate-200 font-semibold">{greenCount}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-amber-500" />
              <span className="text-slate-350">Medium Close (Rank 101-1000)</span>
            </span>
            <span className="text-slate-200 font-semibold">{yellowCount}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-slate-500" />
              <span className="text-slate-350">Far (Rank &gt; 1000)</span>
            </span>
            <span className="text-slate-200 font-semibold">{grayCount}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            onClick={handleShare}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-slate-100 rounded-xl font-semibold transition-colors duration-200 shadow-md shadow-emerald-900/20"
          >
            {copied ? (
              <>
                <Check className="w-5 h-5 text-emerald-200" /> Copied to Clipboard!
              </>
            ) : (
              <>
                <Share2 className="w-5 h-5" /> Share Result
              </>
            )}
          </button>
          
          <button
            onClick={onClose}
            className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 active:bg-slate-850 text-slate-300 hover:text-slate-100 rounded-xl font-medium transition-all duration-200"
          >
            Close & View History
          </button>
        </div>
      </div>
    </div>
  );
};
