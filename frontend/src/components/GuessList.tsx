import React from 'react';

export interface GuessItem {
  word: string;
  rank: number;
}

interface GuessListProps {
  guesses: GuessItem[];
}

export const GuessList: React.FC<GuessListProps> = ({ guesses }) => {
  // Sort guesses by rank ascending (closest/lowest rank first)
  const sortedGuesses = [...guesses].sort((a, b) => a.rank - b.rank);

  // Calculates a logarithmic progress percentage from 1 to 15000
  const getProgressWidth = (rank: number) => {
    if (rank <= 1) return 100;
    const maxRank = 15000;
    const clampedRank = Math.max(1, Math.min(rank, maxRank));
    // Logarithmic scale so closer ranks feel much more prominent
    const percent = ((Math.log(maxRank) - Math.log(clampedRank)) / Math.log(maxRank)) * 100;
    return Math.max(4, percent); // Keep a small progress indicator visible
  };

  const getRankColorClass = (rank: number) => {
    if (rank === 1) return {
      bar: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]',
      text: 'text-emerald-400 font-bold',
      bg: 'bg-emerald-950/20 border-emerald-500/20'
    };
    if (rank <= 100) return {
      bar: 'bg-teal-500 shadow-[0_0_6px_rgba(20,184,166,0.2)]',
      text: 'text-teal-400 font-semibold',
      bg: 'bg-teal-950/10 border-teal-500/20'
    };
    if (rank <= 1000) return {
      bar: 'bg-amber-500',
      text: 'text-amber-400 font-medium',
      bg: 'bg-amber-950/10 border-amber-500/25'
    };
    return {
      bar: 'bg-slate-500',
      text: 'text-slate-400',
      bg: 'bg-slate-900/35 border-slate-700/20'
    };
  };

  if (guesses.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500 font-medium">
        <p className="text-lg">No guesses yet.</p>
        <p className="text-sm mt-1">Start by typing any English word above!</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg mx-auto mt-8">
      <div className="flex justify-between items-center px-2 mb-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
        <span>Word ({guesses.length} total)</span>
        <span>Semantic Rank</span>
      </div>
      <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
        {sortedGuesses.map((item, index) => {
          const colors = getRankColorClass(item.rank);
          const progress = getProgressWidth(item.rank);

          return (
            <div
              key={item.word}
              className={`relative overflow-hidden rounded-xl border p-3 flex justify-between items-center shadow-sm transition-all duration-300 hover:scale-[1.01] animate-slide-in ${colors.bg}`}
              style={{ animationDelay: `${index * 30}ms` }}
            >
              {/* Progress Bar Background */}
              <div 
                className={`absolute top-0 left-0 bottom-0 opacity-15 transition-all duration-700 ease-out ${colors.bar}`}
                style={{ width: `${progress}%` }}
              />

              {/* Word content */}
              <div className="z-10 flex items-center gap-3">
                {item.rank === 1 && (
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                )}
                <span className="text-slate-100 font-medium tracking-wide text-[17px] capitalize">
                  {item.word}
                </span>
              </div>

              {/* Rank indicator */}
              <div className="z-10 flex items-center gap-3 text-right">
                <span className={`text-[16px] ${colors.text}`}>
                  {item.rank === 1 ? 'Rank 1' : item.rank.toLocaleString()}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
