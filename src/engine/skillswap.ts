import type {
  ActionResult,
  Booking,
  LedgerEntry,
  SkillLevel,
  SessionDuration,
  SkillOffer,
  SkillSwapState,
  TimeSlot,
} from '../types/skillswap';

export const STARTING_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export const SKILL_CATEGORIES = [
  'Programming',
  'Design',
  'Data & Math',
  'Languages',
  'Music',
  'Career & Writing',
] as const;

export const SKILL_LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export function formatTimeRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const datePart = start.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const startTimePart = start.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endTimePart = end.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${startTimePart} – ${endTimePart}`;
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getMemberLedger(state: SkillSwapState, memberId: string): LedgerEntry[] {
  return state.ledger
    .filter((entry) => entry.memberId === memberId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getMemberBalance(state: SkillSwapState, memberId: string): number {
  const member = state.members.find((m) => m.id === memberId);
  const starting = member ? member.startingCredits : STARTING_CREDITS;
  const ledgerSum = state.ledger
    .filter((entry) => entry.memberId === memberId)
    .reduce((acc, entry) => acc + entry.amount, 0);
  return starting + ledgerSum;
}

export function getWalletSummary(state: SkillSwapState, memberId: string) {
  const member = state.members.find((m) => m.id === memberId);
  const startingCredits = member ? member.startingCredits : STARTING_CREDITS;
  const entries = getMemberLedger(state, memberId);

  let spent = 0;
  let refunded = 0;
  let earned = 0;

  for (const entry of entries) {
    if (entry.type === 'booking') {
      spent += Math.abs(entry.amount);
    } else if (entry.type === 'refund') {
      refunded += entry.amount;
    } else if (entry.type === 'earning') {
      earned += entry.amount;
    }
  }

  const netFromLedger = entries.reduce((sum, e) => sum + e.amount, 0);
  const balance = startingCredits + netFromLedger;

  return {
    startingCredits,
    spent,
    refunded,
    earned,
    netFromLedger,
    balance,
    reconciled: balance === startingCredits + netFromLedger,
    entries,
  };
}

export function getActiveBookingsForLearner(state: SkillSwapState, learnerId: string): Booking[] {
  return state.bookings.filter((b) => b.learnerId === learnerId && b.status === 'Booked');
}

export function getOfferRatingStats(offer: SkillOffer, bookings: Booking[]) {
  const ratedBookings = bookings.filter(
    (b) => b.offerId === offer.id && typeof b.rating === 'number'
  );
  const sum =
    offer.initialRatingSum + ratedBookings.reduce((acc, b) => acc + (b.rating ?? 0), 0);
  const count = offer.initialRatingCount + ratedBookings.length;
  const average = count > 0 ? Number((sum / count).toFixed(2)) : 0;
  return { average, count };
}

export function isSlotOpen(slot: TimeSlot, nowMs: number = Date.now()): boolean {
  return slot.bookedByBookingId === null && new Date(slot.startTime).getTime() > nowMs;
}

export function getOfferOpenSlots(offer: SkillOffer, nowMs: number = Date.now()): TimeSlot[] {
  return [...offer.slots]
    .filter((slot) => isSlotOpen(slot, nowMs))
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
}

export function slotsOverlap(
  startA: string | number,
  endA: string | number,
  startB: string | number,
  endB: string | number
): boolean {
  const s1 = typeof startA === 'number' ? startA : new Date(startA).getTime();
  const e1 = typeof endA === 'number' ? endA : new Date(endA).getTime();
  const s2 = typeof startB === 'number' ? startB : new Date(startB).getTime();
  const e2 = typeof endB === 'number' ? endB : new Date(endB).getTime();
  return s1 < e2 && s2 < e1;
}

export function bookSession(
  state: SkillSwapState,
  params: { learnerId: string; offerId: string; slotId: string },
  nowMs: number = Date.now()
): ActionResult {
  const { learnerId, offerId, slotId } = params;
  const learner = state.members.find((m) => m.id === learnerId);
  const offer = state.offers.find((o) => o.id === offerId);

  if (!learner || !offer) {
    return { ok: false, error: 'Selected member or skill offer could not be found.' };
  }

  // Block 5: Learner cannot book their own offer
  if (offer.mentorId === learnerId) {
    return {
      ok: false,
      error: 'Self-booking is blocked: you cannot book your own skill offer.',
    };
  }

  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return { ok: false, error: 'Selected time slot was not found.' };
  }

  // Block 2a: Slot already taken (checks both slot flag and active/completed bookings)
  const existingSlotBooking = state.bookings.find(
    (b) => b.slotId === slot.id && b.status !== 'Cancelled'
  );
  if (slot.bookedByBookingId !== null || existingSlotBooking) {
    return {
      ok: false,
      error: 'Slot unavailable: this time slot has already been taken by another learner.',
    };
  }

  // Block 2b: Slot is in the past
  if (new Date(slot.startTime).getTime() <= nowMs) {
    return {
      ok: false,
      error: 'Slot unavailable: this time slot is in the past and cannot be booked.',
    };
  }

  // Block 1: Not enough credits
  const currentBalance = getMemberBalance(state, learnerId);
  if (currentBalance < offer.creditCost) {
    return {
      ok: false,
      error: `Not enough credits: "${offer.title}" costs ${offer.creditCost} credit${
        offer.creditCost === 1 ? '' : 's'
      }, but you only have ${currentBalance}.`,
    };
  }

  // Block 3: Learner already has 3 active bookings
  const activeLearnerBookings = getActiveBookingsForLearner(state, learnerId);
  if (activeLearnerBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      error: `Booking limit reached: you already have ${MAX_ACTIVE_BOOKINGS} active bookings. Complete or cancel one first.`,
    };
  }

  // Block 4: Overlapping time with another active session (learning or mentoring)
  const overlappingSession = state.bookings.find(
    (b) =>
      b.status === 'Booked' &&
      (b.learnerId === learnerId || b.mentorId === learnerId) &&
      slotsOverlap(slot.startTime, slot.endTime, b.startTime, b.endTime)
  );
  if (overlappingSession) {
    const roleHint =
      overlappingSession.mentorId === learnerId ? 'you are teaching' : 'you already booked';
    return {
      ok: false,
      error: `Time overlap blocked: ${roleHint} "${overlappingSession.offerTitle}" (${formatTimeRange(
        overlappingSession.startTime,
        overlappingSession.endTime
      )}).`,
    };
  }

  const bookingId = `BK-${state.nextBookingSeq}`;
  const txId = `TX-${state.nextTxSeq}`;
  const nowIso = new Date(nowMs).toISOString();

  const newBooking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    offerTitle: offer.title,
    category: offer.category,
    level: offer.level,
    duration: offer.duration,
    mentorId: offer.mentorId,
    mentorName: offer.mentorName,
    learnerId: learner.id,
    learnerName: learner.name,
    startTime: slot.startTime,
    endTime: slot.endTime,
    creditsPaid: offer.creditCost,
    status: 'Booked',
    createdAt: nowIso,
  };

  const newLedgerEntry: LedgerEntry = {
    id: txId,
    memberId: learner.id,
    type: 'booking',
    amount: -offer.creditCost,
    bookingId,
    offerTitle: offer.title,
    note: `Booked with ${offer.mentorName} (${formatShortDate(slot.startTime)})`,
    createdAt: nowIso,
  };

  const nextOffers = state.offers.map((o) =>
    o.id === offer.id
      ? {
          ...o,
          slots: o.slots.map((s) =>
            s.id === slot.id ? { ...s, bookedByBookingId: bookingId } : s
          ),
        }
      : o
  );

  const nextState: SkillSwapState = {
    ...state,
    offers: nextOffers,
    bookings: [newBooking, ...state.bookings],
    ledger: [newLedgerEntry, ...state.ledger],
    nextBookingSeq: state.nextBookingSeq + 1,
    nextTxSeq: state.nextTxSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    bookingId,
    message: `Booking confirmed (${bookingId}). ${offer.creditCost} credit${
      offer.creditCost === 1 ? '' : 's'
    } deducted from your wallet.`,
  };
}

export function getCancellationPreview(booking: Booking, nowMs: number = Date.now()) {
  const startMs = new Date(booking.startTime).getTime();
  const msUntilStart = startMs - nowMs;
  const isFullRefund = msUntilStart >= TWO_HOURS_MS;
  const refundAmount = isFullRefund
    ? booking.creditsPaid
    : Math.floor(booking.creditsPaid * 0.5);

  return {
    isFullRefund,
    refundAmount,
    msUntilStart,
    ruleLabel: isFullRefund
      ? 'Full refund (at least 2 hours before start)'
      : '50% refund rounded down (less than 2 hours before start)',
  };
}

export function cancelBooking(
  state: SkillSwapState,
  params: { learnerId: string; bookingId: string },
  nowMs: number = Date.now()
): ActionResult {
  const { learnerId, bookingId } = params;
  const booking = state.bookings.find((b) => b.id === bookingId);

  if (!booking) {
    return { ok: false, error: 'Booking record could not be found.' };
  }

  if (booking.learnerId !== learnerId) {
    return { ok: false, error: 'Only the learner who booked this session can cancel it.' };
  }

  if (booking.status !== 'Booked') {
    return {
      ok: false,
      error: `Cannot cancel: this session is already ${booking.status}.`,
    };
  }

  const { isFullRefund, refundAmount } = getCancellationPreview(booking, nowMs);
  const nowIso = new Date(nowMs).toISOString();
  const txId = `TX-${state.nextTxSeq}`;

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: 'Cancelled' as const,
          cancelledAt: nowIso,
          refundAmount,
        }
      : b
  );

  // Free the slot so it becomes available again
  const nextOffers = state.offers.map((o) =>
    o.id === booking.offerId
      ? {
          ...o,
          slots: o.slots.map((s) =>
            s.id === booking.slotId ? { ...s, bookedByBookingId: null } : s
          ),
        }
      : o
  );

  const refundEntry: LedgerEntry = {
    id: txId,
    memberId: booking.learnerId,
    type: 'refund',
    amount: refundAmount,
    bookingId: booking.id,
    offerTitle: booking.offerTitle,
    note: isFullRefund
      ? `Full refund for ${booking.id} (>= 2h before start)`
      : `50% refund rounded down for ${booking.id} (< 2h before start)`,
    createdAt: nowIso,
  };

  const nextState: SkillSwapState = {
    ...state,
    offers: nextOffers,
    bookings: nextBookings,
    ledger: [refundEntry, ...state.ledger],
    nextTxSeq: state.nextTxSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    refundAmount,
    isFullRefund,
    message: `Session ${booking.id} cancelled. ${refundAmount} credit${
      refundAmount === 1 ? '' : 's'
    } refunded (${isFullRefund ? 'full refund >= 2h rule' : '50% rounded down < 2h rule'}) and slot reopened.`,
  };
}

export function completeSession(
  state: SkillSwapState,
  params: { mentorId: string; bookingId: string },
  nowMs: number = Date.now()
): ActionResult {
  const { mentorId, bookingId } = params;
  const booking = state.bookings.find((b) => b.id === bookingId);

  if (!booking) {
    return { ok: false, error: 'Booking record could not be found.' };
  }

  if (booking.mentorId !== mentorId) {
    return { ok: false, error: 'Only the mentor of this offer can mark it completed.' };
  }

  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      error: 'Cannot complete a Cancelled session. Cancelled bookings cannot be completed.',
    };
  }

  if (booking.status === 'Completed') {
    return {
      ok: false,
      error: 'This session has already been marked as Completed.',
    };
  }

  const startMs = new Date(booking.startTime).getTime();
  if (nowMs < startMs) {
    return {
      ok: false,
      error: `Cannot mark completed before the session starts (${formatShortDate(
        booking.startTime
      )}).`,
    };
  }

  const nowIso = new Date(nowMs).toISOString();
  const txId = `TX-${state.nextTxSeq}`;

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: 'Completed' as const,
          completedAt: nowIso,
        }
      : b
  );

  const earningEntry: LedgerEntry = {
    id: txId,
    memberId: booking.mentorId,
    type: 'earning',
    amount: booking.creditsPaid,
    bookingId: booking.id,
    offerTitle: booking.offerTitle,
    note: `Completed session with ${booking.learnerName}`,
    createdAt: nowIso,
  };

  const nextState: SkillSwapState = {
    ...state,
    bookings: nextBookings,
    ledger: [earningEntry, ...state.ledger],
    nextTxSeq: state.nextTxSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    message: `Session ${booking.id} marked Completed. ${booking.creditsPaid} credit${
      booking.creditsPaid === 1 ? '' : 's'
    } added to your wallet.`,
  };
}

export function rateCompletedSession(
  state: SkillSwapState,
  params: { learnerId: string; bookingId: string; rating: number },
  nowMs: number = Date.now()
): ActionResult {
  const { learnerId, bookingId, rating } = params;
  const booking = state.bookings.find((b) => b.id === bookingId);

  if (!booking) {
    return { ok: false, error: 'Booking record could not be found.' };
  }

  if (booking.learnerId !== learnerId) {
    return { ok: false, error: 'Only the learner can rate this session.' };
  }

  if (booking.status !== 'Completed') {
    return { ok: false, error: 'You can only rate a session after it is Completed.' };
  }

  if (typeof booking.rating === 'number') {
    return {
      ok: false,
      error: `Already rated (${booking.rating}/5). Each completed session can only be rated once.`,
    };
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'Rating must be a whole number from 1 to 5.' };
  }

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          rating,
          ratedAt: new Date(nowMs).toISOString(),
        }
      : b
  );

  return {
    ok: true,
    state: {
      ...state,
      bookings: nextBookings,
    },
    message: `Submitted ${rating}/5 rating for "${booking.offerTitle}". Average rating updated.`,
  };
}

export function createSkillOffer(
  state: SkillSwapState,
  input: {
    mentorId: string;
    title: string;
    description: string;
    category: string;
    level: SkillLevel;
    duration: SessionDuration;
    creditCost: number;
    slotStartTimes: string[];
  },
  nowMs: number = Date.now()
): ActionResult {
  const mentor = state.members.find((m) => m.id === input.mentorId);
  if (!mentor) {
    return { ok: false, error: 'Mentor profile not found.' };
  }

  const title = input.title.trim();
  const description = input.description.trim();
  const category = input.category.trim();

  if (title.length < 3) {
    return { ok: false, error: 'Offer title must be at least 3 characters long.' };
  }

  if (!category) {
    return { ok: false, error: 'Please select a valid skill category.' };
  }

  if (!SKILL_LEVELS.includes(input.level)) {
    return { ok: false, error: 'Please choose Beginner, Intermediate, or Advanced.' };
  }

  if (input.duration !== 30 && input.duration !== 60) {
    return { ok: false, error: 'Session duration must be 30 or 60 minutes.' };
  }

  if (!Number.isInteger(input.creditCost) || input.creditCost < 1 || input.creditCost > 5) {
    return { ok: false, error: 'Credit cost must be between 1 and 5 credits.' };
  }

  if (!input.slotStartTimes || input.slotStartTimes.length === 0) {
    return { ok: false, error: 'Add at least one future time slot before publishing.' };
  }

  const offerId = `offer-${state.nextOfferSeq}`;
  let slotSeq = state.nextSlotSeq;
  const parsedSlots: TimeSlot[] = [];

  for (const rawStart of input.slotStartTimes) {
    if (!rawStart || !rawStart.trim()) {
      return { ok: false, error: 'Time slot date and time cannot be empty.' };
    }
    const startMs = new Date(rawStart).getTime();
    if (Number.isNaN(startMs)) {
      return { ok: false, error: `Invalid date/time format: "${rawStart}".` };
    }
    if (startMs <= nowMs) {
      return {
        ok: false,
        error: `All time slots must be in the future (${formatShortDate(
          new Date(startMs).toISOString()
        )} is in the past).`,
      };
    }

    const endMs = startMs + input.duration * 60 * 1000;
    const overlapping = parsedSlots.find((existing) =>
      slotsOverlap(startMs, endMs, existing.startTime, existing.endTime)
    );
    if (overlapping) {
      return {
        ok: false,
        error: 'Two time slots in the same offer cannot overlap.',
      };
    }

    parsedSlots.push({
      id: `slot-${slotSeq++}`,
      offerId,
      startTime: new Date(startMs).toISOString(),
      endTime: new Date(endMs).toISOString(),
      bookedByBookingId: null,
    });
  }

  parsedSlots.sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  const newOffer: SkillOffer = {
    id: offerId,
    title,
    description:
      description ||
      `Focused ${input.duration}-minute ${input.level.toLowerCase()} peer session led by ${mentor.name}.`,
    mentorId: mentor.id,
    mentorName: mentor.name,
    category,
    level: input.level,
    duration: input.duration,
    creditCost: input.creditCost,
    initialRatingSum: 0,
    initialRatingCount: 0,
    slots: parsedSlots,
    createdAt: new Date(nowMs).toISOString(),
  };

  return {
    ok: true,
    state: {
      ...state,
      offers: [newOffer, ...state.offers],
      nextOfferSeq: state.nextOfferSeq + 1,
      nextSlotSeq: slotSeq,
    },
    message: `Published "${title}" with ${parsedSlots.length} open time slot${
      parsedSlots.length === 1 ? '' : 's'
    }.`,
  };
}

export function getRecommendedOffers(
  state: SkillSwapState,
  memberId: string,
  nowMs: number = Date.now()
): { offers: SkillOffer[]; basedOnCategories: string[] } {
  const memberHistory = state.bookings.filter(
    (b) => b.learnerId === memberId && b.status !== 'Cancelled'
  );
  const categoryCounts = new Map<string, number>();
  for (const b of memberHistory) {
    categoryCounts.set(b.category, (categoryCounts.get(b.category) ?? 0) + 1);
  }

  const basedOnCategories = [...categoryCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cat]) => cat);

  if (basedOnCategories.length === 0) {
    return { offers: [], basedOnCategories: [] };
  }

  const bookedOfferIds = new Set(memberHistory.map((b) => b.offerId));

  const recommended = state.offers
    .filter((offer) => {
      if (offer.mentorId === memberId) return false;
      if (bookedOfferIds.has(offer.id)) return false;
      if (getOfferOpenSlots(offer, nowMs).length === 0) return false;
      return basedOnCategories.includes(offer.category);
    })
    .sort((a, b) => {
      const catRankA = basedOnCategories.indexOf(a.category);
      const catRankB = basedOnCategories.indexOf(b.category);
      if (catRankA !== catRankB) return catRankA - catRankB;
      return (
        getOfferRatingStats(b, state.bookings).average -
        getOfferRatingStats(a, state.bookings).average
      );
    })
    .slice(0, 3);

  return { offers: recommended, basedOnCategories };
}

export function getMentorLeaderboard(state: SkillSwapState) {
  return state.members
    .map((member) => {
      const completedTaught = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === 'Completed'
      );
      const mentorOffers = state.offers.filter((o) => o.mentorId === member.id);
      const creditsEarned = state.ledger
        .filter((e) => e.memberId === member.id && e.type === 'earning')
        .reduce((sum, e) => sum + e.amount, 0);

      let ratingSum = 0;
      let ratingCount = 0;
      for (const offer of mentorOffers) {
        const stats = getOfferRatingStats(offer, state.bookings);
        ratingSum += stats.average * stats.count;
        ratingCount += stats.count;
      }

      return {
        memberId: member.id,
        name: member.name,
        department: member.department,
        completedCount: completedTaught.length,
        activeOffersCount: mentorOffers.length,
        creditsEarned,
        averageRating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : 0,
        ratingCount,
      };
    })
    .sort((a, b) => {
      if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
      if (b.creditsEarned !== a.creditsEarned) return b.creditsEarned - a.creditsEarned;
      return b.averageRating - a.averageRating;
    });
}

export function exportLedgerToCsv(entries: LedgerEntry[], memberName: string): string {
  const header = ['Transaction ID', 'Date', 'Type', 'Amount (Credits)', 'Booking ID', 'Skill Offer', 'Details'];
  const escapeCell = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((e) => [
    e.id,
    new Date(e.createdAt).toISOString(),
    e.type,
    e.amount > 0 ? `+${e.amount}` : String(e.amount),
    e.bookingId,
    e.offerTitle,
    `${memberName}: ${e.note}`,
  ]);

  return [header, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n');
}
