import { useState, useEffect } from 'react';
import { HelpCircle, RefreshCw, Eye, Info, X, ChevronLeft, ChevronRight, Calendar, Loader2 } from 'lucide-react';
import { GuessInput } from './components/GuessInput';
import { GuessList } from './components/GuessList';
import type { GuessItem } from './components/GuessList';
import { HintSystem } from './components/HintSystem';
import { RevealModal } from './components/RevealModal';
import { WinScreen } from './components/WinScreen';

const API_BASE = 'http://localhost:3001/api';

const parseDateUTC = (dateStr: string) => {
  const parts = dateStr.split('-');
  return new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
};

interface GameStatus {
  status: 'not_started' | 'playing' | 'won' | 'gaveup';
  guessesCount: number;
}

export default function App() {
  const [gameInfo, setGameInfo] = useState<{ date: string; gameId: number } | null>(null);
  
  // Navigation / Page State
  const [page, setPage] = useState<'start' | 'guessing'>('start');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<number | null>(null);

  // Active Game State
  const [guesses, setGuesses] = useState<GuessItem[]>([]);
  const [hints, setHints] = useState<GuessItem[]>([]);
  const [gameState, setGameState] = useState<'playing' | 'won' | 'gaveup'>('playing');
  
  // Modals and Alerts
  const [error, setError] = useState<string | null>(null);
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [isRevealOpen, setIsRevealOpen] = useState(false);
  const [isWinOpen, setIsWinOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [loading, setLoading] = useState(true);



  // Calendar View State
  const [currentMonth, setCurrentMonth] = useState<number>(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState<number>(new Date().getFullYear());

  // Fetch Game Details on mount
  useEffect(() => {
    fetchTodayGame();
  }, []);

  const fetchTodayGame = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/new-game`);
      if (!res.ok) throw new Error('Failed to connect to the backend server.');
      const data = await res.json();
      setGameInfo(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Server connection error. Make sure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  // Helper to get status of a game from localStorage
  const getGameStatus = (date: string): GameStatus => {
    const saved = localStorage.getItem(`wordrank_state_${date}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const savedGuesses = parsed.guesses || [];
        return {
          status: parsed.gameState || 'playing',
          guessesCount: savedGuesses.length
        };
      } catch (e) {
        console.error(e);
      }
    }
    return { status: 'not_started', guessesCount: 0 };
  };

  // Select a game and transition to the guessing page
  const handleSelectGame = (date: string, gameId: number) => {
    setSelectedDate(date);
    setSelectedGameId(gameId);
    setGuesses([]);
    setHints([]);
    setGameState('playing');
    setIsWinOpen(false);
    setError(null);
    
    // Load state for selected date
    const saved = localStorage.getItem(`wordrank_state_${date}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setGuesses(parsed.guesses || []);
        
        // Convert legacy hints object to list for backward compatibility
        const loadedHints = parsed.hints || [];
        if (loadedHints && !Array.isArray(loadedHints)) {
          const converted = Object.entries(loadedHints).map(([r, w]) => ({
            word: w as string,
            rank: parseInt(r, 10)
          }));
          setHints(converted);
        } else {
          setHints(loadedHints);
        }

        setGameState(parsed.gameState || 'playing');
        if (parsed.gameState === 'won') {
          setIsWinOpen(true);
        }
      } catch (e) {
        console.error('Failed to parse saved state', e);
      }
    }
    setPage('guessing');
  };

  const handleBackToMenu = () => {
    if (selectedDate) {
      saveState(guesses, hints, gameState);
    }
    setSelectedDate(null);
    setSelectedGameId(null);
    setPage('start');
  };

  // Save game state helper
  const saveState = (
    newGuesses: GuessItem[], 
    newHints: GuessItem[], 
    newStatus: 'playing' | 'won' | 'gaveup'
  ) => {
    if (!selectedDate) return;
    const state = {
      guesses: newGuesses,
      hints: newHints,
      gameState: newStatus
    };
    localStorage.setItem(`wordrank_state_${selectedDate}`, JSON.stringify(state));
  };

  // Handle a new guess submission
  const handleGuess = async (word: string): Promise<boolean> => {
    if (!selectedDate) return false;
    setError(null);

    // 1. Prevent duplicate guesses
    if (guesses.some(g => g.word === word)) {
      setError(`You already guessed "${word}"!`);
      setShakeTrigger(prev => prev + 1);
      return false;
    }

    try {
      const res = await fetch(`${API_BASE}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word, date: selectedDate })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Server error occurred.');
        setShakeTrigger(prev => prev + 1);
        return false;
      }

      // Add new guess
      const newGuess: GuessItem = { word: data.word, rank: data.rank };
      const updatedGuesses = [...guesses, newGuess];
      setGuesses(updatedGuesses);

      // Check win condition
      let nextStatus = gameState;
      if (data.rank === 1) {
        nextStatus = 'won';
        setGameState('won');
        setIsWinOpen(true);
      }

      saveState(updatedGuesses, hints, nextStatus);
      return true;
    } catch (err) {
      console.error(err);
      setError('Failed to reach backend. Check connection.');
      setShakeTrigger(prev => prev + 1);
      return false;
    }
  };

  // Handle hint unlocks
  const handleUnlockHint = async (closestRank: number) => {
    if (!selectedDate) return;
    setError(null);

    try {
      const res = await fetch(`${API_BASE}/hint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDate, closestRank })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch hint.');

      const newHintItem: GuessItem = { word: data.word, rank: data.rank };
      const updatedHints = [...hints, newHintItem];
      setHints(updatedHints);

      // Add the hint word to guesses list if not already there, so they see its rank
      let updatedGuesses = [...guesses];
      if (!updatedGuesses.some(g => g.word === data.word)) {
        updatedGuesses.push(newHintItem);
        setGuesses(updatedGuesses);
      }

      saveState(updatedGuesses, updatedHints, gameState);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to unlock hint.');
    }
  };

  // Handle giving up
  const handleReveal = async (): Promise<string> => {
    if (!selectedDate) return '';
    const res = await fetch(`${API_BASE}/reveal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: selectedDate })
    });
    const data = await res.json();
    setGameState('gaveup');
    saveState(guesses, hints, 'gaveup');
    return data.word;
  };

  // Generate historical games list UTC safe
  const getGamesList = () => {
    if (!gameInfo) return [];
    const list = [];
    const start = parseDateUTC('2026-01-01');
    const today = parseDateUTC(gameInfo.date);
    
    let current = new Date(today.getTime());
    while (current >= start) {
      const year = current.getUTCFullYear();
      const month = String(current.getUTCMonth() + 1).padStart(2, '0');
      const day = String(current.getUTCDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      
      const msPerDay = 24 * 60 * 60 * 1000;
      const gameId = Math.floor((current.getTime() - start.getTime()) / msPerDay) + 1;
      
      list.push({
        date: dateStr,
        gameId: gameId,
      });
      
      current = new Date(current.getTime() - msPerDay);
    }
    return list;
  };

  // Loading Screen
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 p-4">
        <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mb-4" />
        <p className="text-slate-400 font-medium tracking-wide">Loading WordRank engine...</p>
      </div>
    );
  }

  // Generate games list for compact banner and helpers
  const allGamesList = getGamesList();
  const todayGame = allGamesList[0];

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const handlePrevMonth = () => {
    if (currentYear === 2026 && currentMonth === 0) return;
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    const todayObj = new Date();
    if (currentYear === todayObj.getFullYear() && currentMonth === todayObj.getMonth()) return;
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const renderCalendarDays = () => {
    const startOfMonth = new Date(currentYear, currentMonth, 1);
    const endOfMonth = new Date(currentYear, currentMonth + 1, 0);
    const daysInMonth = endOfMonth.getDate();
    const startDayOfWeek = startOfMonth.getDay();

    const cells = [];

    // Empty spacing alignment cells
    for (let i = 0; i < startDayOfWeek; i++) {
      cells.push(<div key={`empty-${i}`} className="h-10 sm:h-12 w-full bg-slate-900/10 rounded-lg" />);
    }

    const startEpoch = parseDateUTC('2026-01-01');
    const todayStr = new Date().toISOString().split('T')[0];
    const todayUTC = parseDateUTC(gameInfo?.date || todayStr);

    for (let day = 1; day <= daysInMonth; day++) {
      const monthStr = String(currentMonth + 1).padStart(2, '0');
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${currentYear}-${monthStr}-${dayStr}`;
      
      const cellDate = parseDateUTC(dateStr);
      const isPlayable = cellDate >= startEpoch && cellDate <= todayUTC;

      const msPerDay = 24 * 60 * 60 * 1000;
      const gameId = Math.floor((cellDate.getTime() - startEpoch.getTime()) / msPerDay) + 1;

      const info = getGameStatus(dateStr);
      const isToday = dateStr === (gameInfo?.date || todayStr);

      let statusColor = '';
      let dotColor = '';

      if (isPlayable) {
        if (info.status === 'won') {
          statusColor = 'bg-emerald-950/20 text-emerald-450 border-emerald-500/25 hover:bg-emerald-950/40 hover:border-emerald-500/40';
          dotColor = 'bg-emerald-500';
        } else if (info.status === 'gaveup') {
          statusColor = 'bg-red-955/20 text-red-405 border-red-500/25 hover:bg-red-955/40 hover:border-red-500/40';
          dotColor = 'bg-red-500';
        } else if (info.status === 'playing' && info.guessesCount > 0) {
          statusColor = 'bg-amber-955/20 text-amber-455 border-amber-500/25 hover:bg-amber-955/40 hover:border-amber-500/40';
          dotColor = 'bg-amber-500';
        } else {
          statusColor = 'bg-slate-900/40 border-slate-800 text-slate-200 hover:bg-slate-800/60 hover:border-slate-700/80';
        }
      } else {
        statusColor = 'text-slate-650 bg-slate-950/20 border-slate-950/10 cursor-not-allowed opacity-20';
      }

      cells.push(
        <button
          key={`day-${day}`}
          disabled={!isPlayable}
          onClick={() => handleSelectGame(dateStr, gameId)}
          className={`h-10 sm:h-12 w-full rounded-lg border flex flex-col items-center justify-center relative font-semibold text-xs sm:text-sm transition-all duration-200 ${statusColor} ${
            isToday && isPlayable ? 'ring-2 ring-emerald-500/60 ring-offset-2 ring-offset-slate-950 font-bold' : ''
          }`}
          title={isPlayable ? `Game #${gameId} - ${dateStr}` : 'Locked'}
        >
          <span>{day}</span>
          {dotColor && (
            <span className={`absolute bottom-1 w-1 h-1 rounded-full ${dotColor}`} />
          )}
          {isToday && (
            <span className="absolute top-1 right-1 w-1 h-1 rounded-full bg-emerald-400 animate-ping" />
          )}
        </button>
      );
    }

    return cells;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500/20 selection:text-emerald-300 antialiased">
      
      {/* ----------------- START PAGE ----------------- */}
      {page === 'start' && (
        <>
          {/* Header */}
          <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40 px-4 py-3 shadow-sm">
            <div className="max-w-4xl mx-auto flex justify-between items-center">
              <span className="font-extrabold text-2xl font-sans tracking-tight bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
                WordRank
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setIsHelpOpen(true)}
                  className="p-2 text-slate-400 hover:text-slate-200 bg-slate-900/60 hover:bg-slate-900 border border-slate-850 rounded-xl transition-all"
                  title="How to Play"
                >
                  <HelpCircle className="w-5 h-5" />
                </button>
                <button
                  onClick={fetchTodayGame}
                  className="p-2 text-slate-400 hover:text-slate-200 bg-slate-900/60 hover:bg-slate-900 border border-slate-850 rounded-xl transition-all"
                  title="Refresh Word Engine"
                >
                  <RefreshCw className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 max-w-lg w-full mx-auto px-4 py-8 flex flex-col justify-start">
            
            {/* Hero / Promo Header */}
            <div className="text-center mb-8">
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-100 sm:text-4xl">
                Daily Semantic Word Guessing
              </h1>
              <p className="mt-2 text-slate-400 text-sm max-w-lg mx-auto leading-relaxed">
                Guess words and get proximity rankings based on advanced word vector distances. Can you find the secret rank 1 word?
              </p>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="mb-6 max-w-lg mx-auto bg-red-950/20 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm flex items-center justify-between">
                <span>{error}</span>
                <button onClick={() => setError(null)} className="text-red-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Compact Banner today game */}
            {todayGame && (() => {
              const info = getGameStatus(todayGame.date);
              return (
                <div className="max-w-md w-full mx-auto mb-8 bg-slate-900/50 border border-slate-850 rounded-2xl p-4 flex items-center justify-between shadow-md relative overflow-hidden group">
                  <div className="absolute -top-10 -left-10 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl group-hover:bg-emerald-500/10 transition-all" />
                  <div className="flex items-center gap-3 relative z-10">
                    <Calendar className="w-5 h-5 text-emerald-400" />
                    <div className="text-left">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-100">Game #{todayGame.gameId}</span>
                        <span className="bg-emerald-500/10 border border-emerald-500/20 text-[9px] text-emerald-400 font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                          Today
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">{todayGame.date}</div>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => handleSelectGame(todayGame.date, todayGame.gameId)}
                    className="relative z-10 py-1.5 px-4 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-slate-100 text-xs font-bold rounded-xl transition-colors flex items-center gap-1 shadow-sm font-sans"
                  >
                    {info.status === 'won' ? 'Solved' : info.status === 'gaveup' ? 'Revealed' : info.status === 'playing' && info.guessesCount > 0 ? `Resume (${info.guessesCount})` : 'Play Today'}
                  </button>
                </div>
              );
            })()}

            {/* Calendar UI */}
            <div className="max-w-md w-full mx-auto bg-slate-900/30 border border-slate-850 rounded-2xl p-4 sm:p-5 shadow-lg">
              {/* Calendar Title & Navigation */}
              <div className="flex justify-between items-center mb-5 px-1">
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                  Game Archive
                </h2>
                
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={handlePrevMonth}
                    disabled={currentYear === 2026 && currentMonth === 0}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 border border-slate-700/60 rounded-lg transition-all text-slate-350 hover:text-slate-100 disabled:cursor-not-allowed"
                    title="Previous Month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  
                  <span className="text-sm font-bold text-slate-200 min-w-[110px] text-center select-none font-sans">
                    {monthNames[currentMonth]} {currentYear}
                  </span>
                  
                  <button
                    onClick={handleNextMonth}
                    disabled={currentYear === new Date().getFullYear() && currentMonth === new Date().getMonth()}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 border border-slate-700/60 rounded-lg transition-all text-slate-350 hover:text-slate-100 disabled:cursor-not-allowed"
                    title="Next Month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Weekdays */}
              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
              </div>

              {/* Days grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {renderCalendarDays()}
              </div>

              {/* Legend */}
              <div className="mt-4 pt-3 border-t border-slate-850/80 flex flex-wrap gap-x-4 gap-y-1.5 justify-center text-[10.5px] text-slate-450 font-medium">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded bg-emerald-500/20 border border-emerald-500/30 inline-block" /> Solved
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded bg-amber-500/20 border border-amber-500/30 inline-block" /> In Progress
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded bg-red-500/20 border border-red-500/30 inline-block" /> Given Up
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded bg-slate-900 border border-slate-800 inline-block" /> Unplayed
                </span>
              </div>
            </div>

          </main>
        </>
      )}

      {/* ----------------- GUESSING PAGE ----------------- */}
      {page === 'guessing' && selectedDate && selectedGameId && (
        <>
          {/* Header */}
          <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40 px-4 py-3 shadow-sm">
            <div className="max-w-2xl mx-auto flex justify-between items-center">
              <button
                onClick={handleBackToMenu}
                className="flex items-center gap-1 text-slate-400 hover:text-slate-200 bg-slate-900/60 hover:bg-slate-900 border border-slate-850 px-3 py-1.5 rounded-xl text-sm font-semibold transition-all"
              >
                <ChevronLeft className="w-4 h-4" /> Menu
              </button>
              
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg text-slate-200">
                  Game #{selectedGameId}
                </span>
                {selectedDate === gameInfo?.date && (
                  <span className="bg-emerald-500/10 border border-emerald-500/20 text-[9px] text-emerald-400 font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                    Today
                  </span>
                )}
              </div>

              <button
                onClick={() => setIsHelpOpen(true)}
                className="p-2 text-slate-400 hover:text-slate-200 bg-slate-900/60 hover:bg-slate-900 border border-slate-850 rounded-xl transition-all"
                title="How to Play"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 flex flex-col justify-start">
            
            {/* Game Info Title */}
            <div className="text-center mb-6">
              <h1 className="text-xl font-semibold text-slate-350">
                Find Today's Secret Word
              </h1>
              <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest font-bold">
                Date: {selectedDate}
              </p>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="mb-4 max-w-lg mx-auto bg-red-950/20 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm flex items-center justify-between">
                <span>{error}</span>
                <button onClick={() => setError(null)} className="text-red-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Input Submission */}
            <GuessInput
              onGuess={handleGuess}
              disabled={gameState !== 'playing'}
              shakeTrigger={shakeTrigger}
            />

            {/* Action Bar */}
            <div className="flex justify-between items-center max-w-lg w-full mx-auto mt-4 px-1">
              <div>
                {gameState === 'playing' ? (
                  <button
                    onClick={() => setIsRevealOpen(true)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-red-400/80 hover:text-red-400 hover:bg-red-500/5 px-3 py-1.5 rounded-lg border border-red-500/10 hover:border-red-500/20 transition-all"
                  >
                    <Eye className="w-3.5 h-3.5" /> Give Up & Reveal
                  </button>
                ) : gameState === 'won' ? (
                  <button
                    onClick={() => setIsWinOpen(true)}
                    className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-500/15 border border-emerald-500/20 px-3.5 py-1.5 rounded-lg hover:bg-emerald-500/25 transition-all shadow-sm"
                  >
                    🎉 View Results
                  </button>
                ) : (
                  <div className="text-xs font-semibold text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-1.5 rounded-lg">
                    Failed (Word Revealed)
                  </div>
                )}
              </div>

              <div className="text-xs text-slate-500 font-semibold">
                Guesses: {guesses.filter(g => g.rank > 1 || g.rank === 1).length}
              </div>
            </div>

            {/* Hints Drawer */}
            <HintSystem
              guesses={guesses}
              revealedHints={hints}
              onUnlockHint={handleUnlockHint}
              disabled={gameState !== 'playing'}
            />

            {/* Sorted History List */}
            <GuessList guesses={guesses} />

          </main>
        </>
      )}

      {/* Footer */}
      <footer className="py-4 border-t border-slate-900/60 bg-slate-950/40 text-center text-xs text-slate-500 font-medium">
        <p>© 2026 WordRank. Built with Word Embeddings.</p>
      </footer>

      {/* MODALS */}

      {/* Help Modal */}
      {isHelpOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="glass-panel w-full max-w-md rounded-2xl p-6 border border-slate-850 relative animate-scale-in">
            <button
              onClick={() => setIsHelpOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4 text-slate-200">
              <Info className="w-6 h-6 text-emerald-400" />
              <h3 className="text-lg font-bold">How to Play WordRank</h3>
            </div>

            <div className="space-y-3.5 text-sm text-slate-350 leading-relaxed font-sans">
              <p>
                Each day there is a hidden <strong>target word</strong>. Your goal is to find it in as few guesses as possible.
              </p>
              <p>
                You can guess any word. After each guess, the game returns a <strong>rank</strong> representing its semantic similarity to the target word:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-400">
                <li><strong>Rank 1</strong> is the target word itself.</li>
                <li><strong>Rank 2 to 100</strong> are extremely close in meaning (Green).</li>
                <li><strong>Rank 101 to 1000</strong> are moderately close (Yellow).</li>
                <li><strong>Ranks above 1000</strong> are distant or unrelated (Gray).</li>
              </ul>
              <p>
                Semantic similarity is computed in the vector space of a pre-trained word embedding model (GloVe). Lower ranks represent words that are close in meaning.
              </p>
              <div className="border border-slate-800/80 rounded-xl p-3 bg-slate-950/60 text-xs">
                <span className="font-semibold text-slate-200 block mb-1">Example: Target word is "bedroom"</span>
                <div className="flex justify-between items-center py-1 border-b border-slate-900">
                  <span className="capitalize">bedroom</span>
                  <span className="text-emerald-400 font-bold">Rank 1</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-slate-900">
                  <span className="capitalize">bed</span>
                  <span className="text-teal-400 font-semibold">Rank 9</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="capitalize">coffee</span>
                  <span className="text-amber-400 font-medium">Rank 997</span>
                </div>
              </div>
            </div>
            
            <button
              onClick={() => setIsHelpOpen(false)}
              className="mt-6 w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-100 rounded-xl font-semibold transition-colors"
            >
              Let's Play!
            </button>
          </div>
        </div>
      )}

      {/* Reveal Modal */}
      <RevealModal
        isOpen={isRevealOpen}
        onClose={() => setIsRevealOpen(false)}
        onConfirm={handleReveal}
      />

      {/* Win Stats Screen Modal */}
      {selectedDate && selectedGameId && isWinOpen && (
        <WinScreen
          guesses={guesses}
          hintsCount={hints.length}
          gameId={selectedGameId}
          date={selectedDate}
          onClose={() => setIsWinOpen(false)}
        />
      )}
    </div>
  );
}
