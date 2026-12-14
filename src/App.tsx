import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Moon,
  Pencil,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import type {
  AppView,
  SessionDuration,
  SkillLevel,
  SkillOffer,
  SkillSwapState,
} from './types/skillswap';
import { createInitialSkillSwapState } from './data/seed';
import {
  MAX_ACTIVE_BOOKINGS,
  bookSession,
  cancelBooking,
  completeSession,
  createSkillOffer,
  getActiveBookingsForLearner,
  getMemberBalance,
  rateCompletedSession,
} from './engine/skillswap';
import { TopBar } from './components/TopBar';
import { MarketplaceView } from './components/MarketplaceView';
import { BookingModal } from './components/BookingModal';
import { WalletView } from './components/WalletView';
import { MySessionsView } from './components/MySessionsView';
import { MentorDeskView } from './components/MentorDeskView';

const STORAGE_KEY = 'skillswap_state_v1';
const THEME_STORAGE_KEY = 'skillswap_theme';

interface BannerFeedback {
  type: 'success' | 'error';
  text: string;
  bookingId?: string;
}

function loadInitialState(): SkillSwapState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SkillSwapState;
      if (
        parsed &&
        Array.isArray(parsed.members) &&
        Array.isArray(parsed.offers) &&
        Array.isArray(parsed.bookings) &&
        Array.isArray(parsed.ledger)
      ) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seeded state
  }
  return createInitialSkillSwapState();
}

export default function App() {
  const [state, setState] = useState<SkillSwapState>(() => loadInitialState());
  const [activeView, setActiveView] = useState<AppView>('marketplace');
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<BannerFeedback | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const [editingRoll, setEditingRoll] = useState(false);
  const [rollDraft, setRollDraft] = useState(state.rollNumber);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Persist SkillSwap state to localStorage on every update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const activeMember = useMemo(
    () => state.members.find((m) => m.id === state.activeMemberId) ?? state.members[0],
    [state.members, state.activeMemberId]
  );

  const activeBalance = useMemo(
    () => getMemberBalance(state, activeMember.id),
    [state, activeMember.id]
  );

  const activeBookingsCount = useMemo(
    () => getActiveBookingsForLearner(state, activeMember.id).length,
    [state, activeMember.id]
  );

  const selectedOffer: SkillOffer | null = useMemo(() => {
    if (!selectedOfferId) return null;
    return state.offers.find((o) => o.id === selectedOfferId) ?? null;
  }, [state.offers, selectedOfferId]);

  const handleSelectMember = (memberId: string) => {
    setState((prev) => ({ ...prev, activeMemberId: memberId }));
    setSelectedOfferId(null);
    setFeedback(null);
  };

  const handleSaveRollNumber = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = rollDraft.trim();
    if (!cleaned) return;
    setState((prev) => ({ ...prev, rollNumber: cleaned }));
    setEditingRoll(false);
    setFeedback({ type: 'success', text: `Roll number updated to ${cleaned}.` });
  };

  const handleResetDemo = () => {
    const fresh = createInitialSkillSwapState();
    setState((prev) => ({
      ...fresh,
      rollNumber: prev.rollNumber || fresh.rollNumber,
    }));
    setSelectedOfferId(null);
    setConfirmingReset(false);
    setFeedback({
      type: 'success',
      text: 'Demo data restored to starting state (all balances, slots, and ledger reset).',
    });
  };

  const handleBookSlot = (offerId: string, slotId: string) => {
    const res = bookSession(state, {
      learnerId: activeMember.id,
      offerId,
      slotId,
    });
    if (!res.ok || !res.state) {
      return { ok: false, error: res.error };
    }
    setState(res.state);
    setSelectedOfferId(null);
    setFeedback({
      type: 'success',
      text: res.message ?? 'Session booked.',
      bookingId: res.bookingId,
    });
    return { ok: true, bookingId: res.bookingId };
  };

  const handleBlockedSelfBook = (offerTitle: string) => {
    setFeedback({
      type: 'error',
      text: `Self-booking is blocked: "${offerTitle}" is your own offer. Switch demo members to book it as a learner.`,
    });
  };

  const handleCancelBooking = (bookingId: string) => {
    const res = cancelBooking(state, {
      learnerId: activeMember.id,
      bookingId,
    });
    if (!res.ok || !res.state) {
      setFeedback({ type: 'error', text: res.error ?? 'Could not cancel booking.' });
      return;
    }
    setState(res.state);
    setFeedback({ type: 'success', text: res.message ?? 'Booking cancelled.' });
  };

  const handleRateSession = (bookingId: string, rating: number) => {
    const res = rateCompletedSession(state, {
      learnerId: activeMember.id,
      bookingId,
      rating,
    });
    if (!res.ok || !res.state) {
      setFeedback({ type: 'error', text: res.error ?? 'Could not submit rating.' });
      return;
    }
    setState(res.state);
    setFeedback({ type: 'success', text: res.message ?? 'Rating submitted.' });
  };

  const handleCreateOffer = (input: {
    title: string;
    description: string;
    category: string;
    level: SkillLevel;
    duration: SessionDuration;
    creditCost: number;
    slotStartTimes: string[];
  }) => {
    const res = createSkillOffer(state, {
      mentorId: activeMember.id,
      ...input,
    });
    if (!res.ok || !res.state) {
      return { ok: false, error: res.error };
    }
    setState(res.state);
    setFeedback({ type: 'success', text: res.message ?? 'Skill offer published.' });
    return { ok: true };
  };

  const handleCompleteSession = (bookingId: string) => {
    const res = completeSession(state, {
      mentorId: activeMember.id,
      bookingId,
    });
    if (!res.ok || !res.state) {
      setFeedback({ type: 'error', text: res.error ?? 'Cannot complete session.' });
      return;
    }
    setState(res.state);
    setFeedback({ type: 'success', text: res.message ?? 'Session completed.' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      <TopBar
        state={state}
        activeView={activeView}
        onSelectView={setActiveView}
        onSelectMember={handleSelectMember}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
        {/* Landing Header & Student Context Strip */}
        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Peer Skill Exchange &amp; Time-Credit Platform</span>
                <span aria-hidden="true">·</span>
                {editingRoll ? (
                  <form onSubmit={handleSaveRollNumber} className="inline-flex items-center gap-1.5">
                    <label htmlFor="roll-number-input" className="sr-only">
                      Roll Number
                    </label>
                    <input
                      id="roll-number-input"
                      type="text"
                      value={rollDraft}
                      onChange={(e) => setRollDraft(e.target.value)}
                      className="h-7 w-32 rounded border border-slate-300 bg-white px-2 font-mono text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      aria-label="Save roll number"
                      className="inline-flex h-7 items-center gap-1 rounded bg-blue-600 px-2 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      <Check className="h-3 w-3" />
                      Save
                    </button>
                  </form>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    Roll No: {state.rollNumber}
                    <button
                      type="button"
                      onClick={() => {
                        setRollDraft(state.rollNumber);
                        setEditingRoll(true);
                      }}
                      title="Edit roll number"
                      aria-label="Edit roll number"
                      className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100 [text-wrap:balance]">
                {activeView === 'marketplace' && 'Teach what you know. Learn what you need.'}
                {activeView === 'wallet' && 'Credit Wallet & Reconciled Ledger'}
                {activeView === 'sessions' && 'My Sessions & Schedule'}
                {activeView === 'mentor' && 'Mentor Desk & Top Mentors'}
              </h1>
            </div>

            {/* Active Member Metrics + Utilities */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-center gap-5 text-sm">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Active Member</div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {activeMember.name}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Balance</div>
                  <div className="font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
                    {activeBalance} credits
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Active Bookings</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {activeBookingsCount} / {MAX_ACTIVE_BOOKINGS}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDark((prev) => !prev)}
                  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {isDark ? 'Light' : 'Dark'}
                </button>

                {confirmingReset ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="min-h-[38px] rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="min-h-[38px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Demo
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Global Action Feedback Banner */}
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mb-6 flex items-start justify-between gap-3 rounded-xl border p-4 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              )}
              <div>
                <p className="font-medium">{feedback.text}</p>
                {feedback.bookingId && (
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-mono font-semibold">Booking ID: {feedback.bookingId}</span>
                    <button
                      type="button"
                      onClick={() => setActiveView('sessions')}
                      className="font-semibold underline hover:no-underline"
                    >
                      View in My Sessions
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('wallet')}
                      className="font-semibold underline hover:no-underline"
                    >
                      Inspect Wallet Ledger
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              className="rounded p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Active Module Viewport */}
        {activeView === 'marketplace' && (
          <MarketplaceView
            state={state}
            activeMember={activeMember}
            onInspectOffer={(offer) => setSelectedOfferId(offer.id)}
            onBlockedSelfBook={handleBlockedSelfBook}
          />
        )}

        {activeView === 'wallet' && (
          <WalletView
            state={state}
            activeMember={activeMember}
            onNavigateToMarketplace={() => setActiveView('marketplace')}
          />
        )}

        {activeView === 'sessions' && (
          <MySessionsView
            state={state}
            activeMember={activeMember}
            onCancelBooking={handleCancelBooking}
            onRateSession={handleRateSession}
            onNavigateToMarketplace={() => setActiveView('marketplace')}
          />
        )}

        {activeView === 'mentor' && (
          <MentorDeskView
            state={state}
            activeMember={activeMember}
            onCreateOffer={handleCreateOffer}
            onCompleteSession={handleCompleteSession}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>SkillSwap — Teach one hour. Learn one hour. Keep every credit honest.</span>
          <span className="font-mono">Roll No: {state.rollNumber}</span>
        </div>
      </footer>

      {selectedOffer && (
        <BookingModal
          state={state}
          offer={selectedOffer}
          activeMember={activeMember}
          onClose={() => setSelectedOfferId(null)}
          onBookSlot={handleBookSlot}
        />
      )}
    </div>
  );
}
