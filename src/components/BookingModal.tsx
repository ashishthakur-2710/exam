import { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Star, X } from 'lucide-react';
import type { Member, SkillOffer, SkillSwapState, TimeSlot } from '../types/skillswap';
import {
  MAX_ACTIVE_BOOKINGS,
  TWO_HOURS_MS,
  formatTimeRange,
  getActiveBookingsForLearner,
  getMemberBalance,
  getOfferRatingStats,
} from '../engine/skillswap';

interface BookingModalProps {
  state: SkillSwapState;
  offer: SkillOffer;
  activeMember: Member;
  onClose: () => void;
  onBookSlot: (offerId: string, slotId: string) => { ok: boolean; error?: string; bookingId?: string };
}

export function BookingModal({
  state,
  offer,
  activeMember,
  onClose,
  onBookSlot,
}: BookingModalProps) {
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(() => {
    const now = Date.now();
    const firstOpen = [...offer.slots]
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
      .find((s) => s.bookedByBookingId === null && new Date(s.startTime).getTime() > now);
    return firstOpen?.id ?? offer.slots[0]?.id ?? null;
  });
  const [attemptError, setAttemptError] = useState<string | null>(null);

  const nowMs = Date.now();
  const balance = getMemberBalance(state, activeMember.id);
  const activeBookingsCount = getActiveBookingsForLearner(state, activeMember.id).length;
  const mentor = state.members.find((m) => m.id === offer.mentorId);
  const rating = getOfferRatingStats(offer, state.bookings);
  const isOwnOffer = offer.mentorId === activeMember.id;

  const sortedSlots = [...offer.slots].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  const getSlotState = (slot: TimeSlot) => {
    const startMs = new Date(slot.startTime).getTime();
    if (slot.bookedByBookingId !== null) {
      return {
        kind: 'taken' as const,
        label: slot.takenLabel ? `Taken (${slot.takenLabel})` : 'Taken',
      };
    }
    if (startMs <= nowMs) {
      return { kind: 'past' as const, label: 'Past slot' };
    }
    const isUnder2h = startMs - nowMs < TWO_HOURS_MS;
    return {
      kind: 'open' as const,
      label: isUnder2h ? 'Open (< 2h: 50% refund if cancelled)' : 'Open (>= 2h: full refund if cancelled)',
    };
  };

  const handleConfirm = () => {
    setAttemptError(null);
    if (!selectedSlotId) {
      setAttemptError('Please select a time slot first.');
      return;
    }
    const res = onBookSlot(offer.id, selectedSlotId);
    if (!res.ok && res.error) {
      setAttemptError(res.error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{offer.category}</span>
              <span aria-hidden="true">·</span>
              <span>{offer.level}</span>
              <span aria-hidden="true">·</span>
              <span>{offer.duration} min</span>
            </div>
            <h2
              id="booking-modal-title"
              className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {offer.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Mentor: <span className="font-medium text-slate-900 dark:text-slate-100">{offer.mentorName}</span>
              {mentor ? ` · ${mentor.department}` : ''}
              {rating.count > 0 ? (
                <span className="ml-2 inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  <span className="font-mono tabular-nums">{rating.average.toFixed(1)}</span>
                  <span className="text-slate-400">({rating.count})</span>
                </span>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {offer.description}
        </p>

        {/* Learner Context Summary */}
        <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-200 py-3 text-sm dark:border-slate-800">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Session Cost</div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {offer.creditCost} {offer.creditCost === 1 ? 'credit' : 'credits'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Your Balance</div>
            <div
              className={`mt-0.5 font-mono font-semibold tabular-nums ${
                balance < offer.creditCost
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {balance} credits
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Active Bookings</div>
            <div
              className={`mt-0.5 font-mono font-semibold tabular-nums ${
                activeBookingsCount >= MAX_ACTIVE_BOOKINGS
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {activeBookingsCount} / {MAX_ACTIVE_BOOKINGS}
            </div>
          </div>
        </div>

        {isOwnOffer && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              You are viewing your own skill offer. Self-booking is blocked — switch members in the top bar to test booking this session.
            </span>
          </div>
        )}

        {/* Slot Selection */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Select a Time Slot
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              1 learner per slot
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            {sortedSlots.map((slot) => {
              const slotState = getSlotState(slot);
              const isSelected = selectedSlotId === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    setSelectedSlotId(slot.id);
                    setAttemptError(null);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                      <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="font-mono text-xs sm:text-sm tabular-nums">
                        {formatTimeRange(slot.startTime, slot.endTime)}
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 pl-6 text-xs ${
                        slotState.kind === 'open'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {slotState.label}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-medium ${
                      isSelected
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Choose'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {attemptError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>{attemptError}</span>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap dark:bg-blue-500 dark:hover:bg-blue-600"
          >
            <CheckCircle2 className="h-4 w-4" />
            Confirm Booking ({offer.creditCost} {offer.creditCost === 1 ? 'credit' : 'credits'})
          </button>
        </div>
      </div>
    </div>
  );
}
