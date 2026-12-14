import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, List, Star, XCircle } from 'lucide-react';
import type { Booking, BookingStatus, Member, SkillSwapState } from '../types/skillswap';
import {
  MAX_ACTIVE_BOOKINGS,
  formatTimeRange,
  getActiveBookingsForLearner,
  getCancellationPreview,
} from '../engine/skillswap';

interface MySessionsViewProps {
  state: SkillSwapState;
  activeMember: Member;
  onCancelBooking: (bookingId: string) => void;
  onRateSession: (bookingId: string, rating: number) => void;
  onNavigateToMarketplace: () => void;
}

export function MySessionsView({
  state,
  activeMember,
  onCancelBooking,
  onRateSession,
  onNavigateToMarketplace,
}: MySessionsViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [draftRatings, setDraftRatings] = useState<Record<string, number>>({});

  const nowMs = Date.now();

  const learnerBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.learnerId === activeMember.id)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [state.bookings, activeMember.id]);

  const activeCount = getActiveBookingsForLearner(state, activeMember.id).length;

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'All') return learnerBookings;
    return learnerBookings.filter((b) => b.status === statusFilter);
  }, [learnerBookings, statusFilter]);

  // Calendar view includes all active/completed sessions where activeMember is learner OR mentor
  const calendarSessions = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const horizonEnd = startOfToday.getTime() + 8 * 24 * 60 * 60 * 1000;

    const relevant = state.bookings.filter(
      (b) =>
        b.status !== 'Cancelled' &&
        (b.learnerId === activeMember.id || b.mentorId === activeMember.id) &&
        new Date(b.startTime).getTime() >= startOfToday.getTime() - 2 * 60 * 60 * 1000 &&
        new Date(b.startTime).getTime() <= horizonEnd
    );

    const groups = new Map<string, { label: string; items: Booking[] }>();
    for (const session of relevant.sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    )) {
      const d = new Date(session.startTime);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      });
      if (!groups.has(key)) {
        groups.set(key, { label, items: [] });
      }
      groups.get(key)!.items.push(session);
    }

    return [...groups.entries()];
  }, [state.bookings, activeMember.id]);

  const statusTextClass = (status: BookingStatus) => {
    if (status === 'Booked') return 'text-blue-700 dark:text-blue-400';
    if (status === 'Completed') return 'text-emerald-700 dark:text-emerald-400';
    return 'text-red-600 dark:text-red-400';
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            My Learning Sessions
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Active bookings:{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {activeCount} / {MAX_ACTIVE_BOOKINGS}
            </span>{' '}
            · Cancel at least 2 hours early for a 100% refund, or 50% rounded down after.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {viewMode === 'list' && (
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['All', 'Booked', 'Completed', 'Cancelled'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'calendar'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Calendar
            </button>
          </div>
        </div>
      </section>

      {viewMode === 'calendar' ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Upcoming 7-Day Schedule (Learning &amp; Teaching)
          </h3>
          {calendarSessions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No upcoming booked or completed sessions on your 7-day calendar.
              </p>
              <button
                type="button"
                onClick={onNavigateToMarketplace}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
              >
                Explore Marketplace
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-6">
              {calendarSessions.map(([dateKey, group]) => (
                <div key={dateKey} className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0 dark:border-slate-800">
                  <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {group.label}
                  </h4>
                  <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {group.items.map((session) => {
                      const isTeaching = session.mentorId === activeMember.id;
                      return (
                        <div
                          key={session.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3.5 dark:border-slate-800"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono">{session.id}</span>
                              <span aria-hidden="true">·</span>
                              <span className={isTeaching ? 'font-semibold text-blue-600 dark:text-blue-400' : ''}>
                                {isTeaching ? 'Teaching' : 'Learning'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-semibold ${statusTextClass(session.status)}`}>
                                {session.status}
                              </span>
                            </div>
                            <div className="mt-1 truncate font-medium text-slate-900 dark:text-slate-100">
                              {session.offerTitle}
                            </div>
                            <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                              {formatTimeRange(session.startTime, session.endTime)} ·{' '}
                              {isTeaching ? `Learner: ${session.learnerName}` : `Mentor: ${session.mentorName}`}
                            </div>
                          </div>
                          <div className="shrink-0 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {session.creditsPaid} cr
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {learnerBookings.length === 0
              ? 'No booked sessions yet'
              : `No ${statusFilter.toLowerCase()} sessions`}
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {learnerBookings.length === 0
              ? 'Visit the Skill Marketplace to book an available session with your time credits.'
              : 'Try selecting All to view all of your sessions.'}
          </p>
          {learnerBookings.length === 0 && (
            <button
              type="button"
              onClick={onNavigateToMarketplace}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
            >
              Browse Skill Marketplace
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => {
            const preview = getCancellationPreview(booking, nowMs);
            const isConfirmingCancel = confirmCancelId === booking.id;
            const selectedRating = draftRatings[booking.id] ?? 5;

            return (
              <article
                key={booking.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                        {booking.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{booking.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{booking.duration} min</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${statusTextClass(booking.status)}`}>
                        {booking.status}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {booking.offerTitle}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                      <span>
                        Mentor: <span className="font-medium">{booking.mentorName}</span>
                      </span>
                      <span className="font-mono text-xs sm:text-sm tabular-nums text-slate-500 dark:text-slate-400">
                        {formatTimeRange(booking.startTime, booking.endTime)}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {booking.creditsPaid} {booking.creditsPaid === 1 ? 'credit' : 'credits'}
                      </span>
                    </div>

                    {booking.status === 'Cancelled' && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Refunded {booking.refundAmount ?? 0} credit
                        {(booking.refundAmount ?? 0) === 1 ? '' : 's'} · Slot released
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {booking.status === 'Booked' && !isConfirmingCancel && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(booking.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <XCircle className="h-4 w-4" />
                        Cancel Session
                      </button>
                    )}

                    {booking.status === 'Completed' && typeof booking.rating === 'number' && (
                      <div className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          Rated <span className="font-mono tabular-nums">{booking.rating}/5</span>
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Inline Cancellation Rule Preview & Confirmation */}
                {booking.status === 'Booked' && isConfirmingCancel && (
                  <div className="mt-4 flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center dark:border-amber-900/60 dark:bg-amber-950/30">
                    <div className="text-sm text-amber-950 dark:text-amber-200">
                      <div className="font-semibold">Confirm cancellation for {booking.id}</div>
                      <div className="mt-0.5 text-xs">
                        {preview.ruleLabel}: you will receive{' '}
                        <span className="font-mono font-bold tabular-nums">
                          {preview.refundAmount} credit{preview.refundAmount === 1 ? '' : 's'}
                        </span>{' '}
                        back and this time slot will reopen.
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(null)}
                        className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        Keep Booking
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCancelBooking(booking.id);
                          setConfirmCancelId(null);
                        }}
                        className="min-h-[38px] rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                      >
                        Confirm Cancel (+{preview.refundAmount} cr)
                      </button>
                    </div>
                  </div>
                )}

                {/* One-time Rating Form for Completed Unrated Sessions */}
                {booking.status === 'Completed' && typeof booking.rating !== 'number' && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div className="text-sm text-slate-700 dark:text-slate-300">
                      Session completed! Leave a one-time rating (1–5) for {booking.mentorName}:
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1" role="radiogroup" aria-label={`Rate ${booking.offerTitle}`}>
                        {[1, 2, 3, 4, 5].map((starValue) => {
                          const active = starValue <= selectedRating;
                          return (
                            <button
                              key={starValue}
                              type="button"
                              onClick={() =>
                                setDraftRatings((prev) => ({ ...prev, [booking.id]: starValue }))
                              }
                              aria-label={`${starValue} star${starValue === 1 ? '' : 's'}`}
                              className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Star
                                className={`h-5 w-5 ${
                                  active
                                    ? 'fill-amber-400 text-amber-500'
                                    : 'text-slate-300 dark:text-slate-600'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => onRateSession(booking.id, selectedRating)}
                        className="min-h-[38px] rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap dark:bg-blue-500 dark:hover:bg-blue-600"
                      >
                        Submit {selectedRating}/5 Rating
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
