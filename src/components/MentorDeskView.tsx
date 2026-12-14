import { useMemo, useState } from 'react';
import { Award, CalendarPlus, CheckCircle2, Plus, Star, Trash2 } from 'lucide-react';
import type {
  Member,
  SessionDuration,
  SkillLevel,
  SkillSwapState,
} from '../types/skillswap';
import {
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  formatTimeRange,
  getMentorLeaderboard,
  getOfferOpenSlots,
  getOfferRatingStats,
} from '../engine/skillswap';

interface MentorDeskViewProps {
  state: SkillSwapState;
  activeMember: Member;
  onCreateOffer: (input: {
    title: string;
    description: string;
    category: string;
    level: SkillLevel;
    duration: SessionDuration;
    creditCost: number;
    slotStartTimes: string[];
  }) => { ok: boolean; error?: string };
  onCompleteSession: (bookingId: string) => void;
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function MentorDeskView({
  state,
  activeMember,
  onCreateOffer,
  onCompleteSession,
}: MentorDeskViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(SKILL_CATEGORIES[0]);
  const [level, setLevel] = useState<SkillLevel>('Beginner');
  const [duration, setDuration] = useState<SessionDuration>(60);
  const [creditCost, setCreditCost] = useState<string>('2');
  const [slotInput, setSlotInput] = useState<string>(() => {
    const d = new Date(Date.now() + 4 * 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    return toLocalDateTimeInput(d);
  });
  const [slotStartTimes, setSlotStartTimes] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const nowMs = Date.now();

  const mentorOffers = useMemo(
    () => state.offers.filter((o) => o.mentorId === activeMember.id),
    [state.offers, activeMember.id]
  );

  const mentorBookings = useMemo(
    () =>
      state.bookings
        .filter((b) => b.mentorId === activeMember.id)
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()),
    [state.bookings, activeMember.id]
  );

  const leaderboard = useMemo(() => getMentorLeaderboard(state), [state]);

  const handleAddSlot = (rawValue?: string) => {
    setFormError(null);
    const val = (rawValue ?? slotInput).trim();
    if (!val) {
      setFormError('Choose a date and time before adding a slot.');
      return;
    }
    const ms = new Date(val).getTime();
    if (Number.isNaN(ms)) {
      setFormError('Invalid date/time selected.');
      return;
    }
    if (ms <= Date.now()) {
      setFormError('Time slot must be in the future.');
      return;
    }
    if (slotStartTimes.some((existing) => new Date(existing).getTime() === ms)) {
      setFormError('That exact time slot is already in your list.');
      return;
    }
    setSlotStartTimes((prev) =>
      [...prev, val].sort((a, b) => new Date(a).getTime() - new Date(b).getTime())
    );
  };

  const handleQuickPreset = (hoursAhead: number) => {
    const d = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
    d.setSeconds(0, 0);
    const formatted = toLocalDateTimeInput(d);
    handleAddSlot(formatted);
  };

  const handleSubmitOffer = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsedCost = Number(creditCost);
    const res = onCreateOffer({
      title,
      description,
      category,
      level,
      duration,
      creditCost: parsedCost,
      slotStartTimes,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not create skill offer.');
      return;
    }
    setTitle('');
    setDescription('');
    setSlotStartTimes([]);
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Create Offer Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Create Skill Offer
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Publishing as <span className="font-medium text-slate-800 dark:text-slate-200">{activeMember.name}</span>. Earn credits when sessions are marked completed.
          </p>

          <form onSubmit={handleSubmitOffer} className="mt-5 space-y-4">
            <div>
              <label htmlFor="offer-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Skill Title
              </label>
              <input
                id="offer-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., React Hooks & State Architecture"
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="offer-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Session Overview (optional)
              </label>
              <textarea
                id="offer-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What learners will practice or build during the session..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="offer-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  id="offer-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {SKILL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="offer-level" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Level
                </label>
                <select
                  id="offer-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as SkillLevel)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {SKILL_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="offer-duration" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Duration
                </label>
                <select
                  id="offer-duration"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value) as SessionDuration)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>

              <div>
                <label htmlFor="offer-cost" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Credit Cost (1–5)
                </label>
                <input
                  id="offer-cost"
                  type="number"
                  min={1}
                  max={5}
                  value={creditCost}
                  onChange={(e) => setCreditCost(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Time Slots Builder */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <label htmlFor="slot-datetime" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Add Future Time Slots
                </label>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {slotStartTimes.length} added
                </span>
              </div>

              <div className="mt-1.5 flex gap-2">
                <input
                  id="slot-datetime"
                  type="datetime-local"
                  value={slotInput}
                  onChange={(e) => setSlotInput(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => handleAddSlot()}
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Slot
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400">Quick add:</span>
                {[
                  { label: '+1h', hours: 1 },
                  { label: '+4h', hours: 4 },
                  { label: '+24h', hours: 24 },
                  { label: '+48h', hours: 48 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleQuickPreset(preset.hours)}
                    className="rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-600 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-blue-400 dark:hover:text-blue-400"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {slotStartTimes.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {slotStartTimes.map((s) => (
                    <li
                      key={s}
                      className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-800"
                    >
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {new Date(s).toLocaleString(undefined, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        ({duration}m)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSlotStartTimes((prev) => prev.filter((item) => item !== s))
                        }
                        aria-label="Remove slot"
                        className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
            >
              <CalendarPlus className="h-4 w-4" />
              Publish Skill Offer
            </button>
          </form>
        </section>

        {/* Right: Incoming Bookings + Mentor's Offers */}
        <div className="space-y-6 lg:col-span-7">
          {/* Bookings on Mentor's Offers (sorted by start time) */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Bookings on Your Offers
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Sorted by start time. Mark Booked sessions as Completed only after they begin to earn credits.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                {mentorBookings.length} total
              </span>
            </div>

            {mentorBookings.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No learners have booked your offers yet. Switch to another member in the top bar and book one of {activeMember.name}&apos;s offers to test teaching completion.
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {mentorBookings.map((booking) => {
                  const hasStarted = nowMs >= new Date(booking.startTime).getTime();
                  const statusClass =
                    booking.status === 'Booked'
                      ? 'text-blue-700 dark:text-blue-400'
                      : booking.status === 'Completed'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400';

                  return (
                    <div
                      key={booking.id}
                      className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                            {booking.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-semibold ${statusClass}`}>{booking.status}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {booking.creditsPaid} cr
                          </span>
                        </div>

                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {booking.offerTitle}
                        </div>

                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          Learner: <span className="font-medium text-slate-900 dark:text-slate-200">{booking.learnerName}</span>
                          <span className="mx-1.5">·</span>
                          <span className="font-mono tabular-nums">
                            {formatTimeRange(booking.startTime, booking.endTime)}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {booking.status === 'Booked' ? (
                          <button
                            type="button"
                            onClick={() => onCompleteSession(booking.id)}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              hasStarted
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                                : 'border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {hasStarted ? 'Mark Completed' : 'Mark Completed (Not Started)'}
                          </button>
                        ) : booking.status === 'Completed' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            +{booking.creditsPaid} cr earned
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                            Cancelled (locked)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Mentor's Active Offers */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Your Published Offers ({mentorOffers.length})
            </h3>
            {mentorOffers.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                You haven&apos;t published any skill offers yet. Use the form on the left to publish one.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {mentorOffers.map((offer) => {
                  const openCount = getOfferOpenSlots(offer, nowMs).length;
                  const rating = getOfferRatingStats(offer, state.bookings);
                  return (
                    <div key={offer.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {offer.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {offer.category} · {offer.level} · {offer.duration} min ·{' '}
                          <span className="font-mono tabular-nums">{offer.creditCost} cr</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                          <span className="font-mono tabular-nums">
                            {rating.count > 0 ? `${rating.average.toFixed(1)} (${rating.count})` : 'New'}
                          </span>
                        </span>
                        <span
                          className={`font-medium ${
                            openCount === 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {openCount === 0 ? 'Fully Booked' : `${openCount} open`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Top Mentors Leaderboard (Optional Enhancement) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Top Mentors Leaderboard
          </h3>
        </div>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Ranked by completed teaching sessions, earned credits, and peer ratings.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Rank</th>
                <th className="py-2.5 px-4">Mentor</th>
                <th className="py-2.5 px-4 text-right">Completed Sessions</th>
                <th className="py-2.5 px-4 text-right">Credits Earned</th>
                <th className="py-2.5 pl-4 text-right">Avg Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {leaderboard.map((row, index) => (
                <tr key={row.memberId}>
                  <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                    #{index + 1}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {row.name}
                    </span>
                    <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                      {row.department}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {row.completedCount}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{row.creditsEarned}
                  </td>
                  <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.ratingCount > 0 ? `${row.averageRating.toFixed(1)} (${row.ratingCount})` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
