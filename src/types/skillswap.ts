export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type SessionDuration = 30 | 60;

export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';

export type LedgerEntryType = 'booking' | 'refund' | 'earning';

export type AppView = 'marketplace' | 'wallet' | 'sessions' | 'mentor';

export interface Member {
  id: string;
  name: string;
  department: string;
  year: string;
  bio: string;
  startingCredits: number;
}

export interface TimeSlot {
  id: string;
  offerId: string;
  startTime: string;
  endTime: string;
  bookedByBookingId: string | null;
  takenLabel?: string;
}

export interface SkillOffer {
  id: string;
  title: string;
  description: string;
  mentorId: string;
  mentorName: string;
  category: string;
  level: SkillLevel;
  duration: SessionDuration;
  creditCost: number;
  initialRatingSum: number;
  initialRatingCount: number;
  slots: TimeSlot[];
  createdAt: string;
}

export interface Booking {
  id: string;
  offerId: string;
  slotId: string;
  offerTitle: string;
  category: string;
  level: SkillLevel;
  duration: SessionDuration;
  mentorId: string;
  mentorName: string;
  learnerId: string;
  learnerName: string;
  startTime: string;
  endTime: string;
  creditsPaid: number;
  status: BookingStatus;
  createdAt: string;
  cancelledAt?: string;
  refundAmount?: number;
  completedAt?: string;
  rating?: number;
  ratedAt?: string;
}

export interface LedgerEntry {
  id: string;
  memberId: string;
  type: LedgerEntryType;
  amount: number;
  bookingId: string;
  offerTitle: string;
  note: string;
  createdAt: string;
}

export interface SkillSwapState {
  version: number;
  rollNumber: string;
  activeMemberId: string;
  members: Member[];
  offers: SkillOffer[];
  bookings: Booking[];
  ledger: LedgerEntry[];
  nextBookingSeq: number;
  nextTxSeq: number;
  nextOfferSeq: number;
  nextSlotSeq: number;
}

export interface ActionResult<T = SkillSwapState> {
  ok: boolean;
  error?: string;
  message?: string;
  state?: T;
  bookingId?: string;
  refundAmount?: number;
  isFullRefund?: boolean;
}
