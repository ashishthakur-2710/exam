import type {
  Booking,
  LedgerEntry,
  Member,
  SessionDuration,
  SkillLevel,
  SkillOffer,
  SkillSwapState,
  TimeSlot,
} from '../types/skillswap';
import { STARTING_CREDITS } from '../engine/skillswap';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function makeSlot(
  id: string,
  offerId: string,
  startMs: number,
  durationMin: SessionDuration,
  bookedByBookingId: string | null = null,
  takenLabel?: string
): TimeSlot {
  return {
    id,
    offerId,
    startTime: new Date(startMs).toISOString(),
    endTime: new Date(startMs + durationMin * MIN).toISOString(),
    bookedByBookingId,
    takenLabel,
  };
}

export function createInitialSkillSwapState(baseTimeMs: number = Date.now()): SkillSwapState {
  // Round baseTimeMs cleanly to the nearest minute so slot times look crisp
  const base = Math.floor(baseTimeMs / MIN) * MIN;

  const members: Member[] = [
    {
      id: 'mem-aarav',
      name: 'Aarav Mehta',
      department: 'Computer Science',
      year: '3rd Year',
      bio: 'Full-stack TypeScript, algorithms, and system design tutor.',
      startingCredits: STARTING_CREDITS,
    },
    {
      id: 'mem-priya',
      name: 'Priya Nair',
      department: 'Product Design',
      year: '4th Year',
      bio: 'Figma component systems, user research, and visual storytelling.',
      startingCredits: STARTING_CREDITS,
    },
    {
      id: 'mem-rohan',
      name: 'Rohan Verma',
      department: 'Economics & Data',
      year: '3rd Year',
      bio: 'SQL analytics, Python pandas, and quantitative finance.',
      startingCredits: STARTING_CREDITS,
    },
    {
      id: 'mem-elena',
      name: 'Elena Rostova',
      department: 'Humanities & Music',
      year: '2nd Year',
      bio: 'Conversational Spanish, acoustic guitar, and academic writing.',
      startingCredits: STARTING_CREDITS,
    },
    {
      id: 'mem-vikram',
      name: 'Vikram Patel',
      department: 'Mechanical Engineering',
      year: '4th Year',
      bio: 'CAD prototyping, technical interview prep, and presentation coaching.',
      startingCredits: STARTING_CREDITS,
    },
  ];

  // Shared timestamps across offers make overlap testing & 2-hour rule testing immediate:
  // +65m (< 2 hours -> 50% rounded-down refund), +5h (>= 2 hours -> full refund), +1d, +2d, +3d
  const tMinus35m = base - 35 * MIN; // already started (for immediate mentor completion demo!)
  const tMinus3h = base - 3 * HOUR;  // clearly in the past (to demonstrate past-slot block!)
  const tPlus65m = base + 65 * MIN;  // < 2 hours from now (to demonstrate 50% refund!)
  const tPlus5h = base + 5 * HOUR;   // >= 2 hours from now (to demonstrate full refund & overlap!)
  const tPlus1d = base + 1 * DAY;
  const tPlus2d = base + 2 * DAY;
  const tPlus3d = base + 3 * DAY;
  const tPlus4d = base + 4 * DAY;
  const tPlus5d = base + 5 * DAY;

  interface OfferSpec {
    id: string;
    title: string;
    description: string;
    mentorId: string;
    category: string;
    level: SkillLevel;
    duration: SessionDuration;
    creditCost: number;
    initialRatingSum: number;
    initialRatingCount: number;
    slots: TimeSlot[];
  }

  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? 'Peer Mentor';

  const offerSpecs: OfferSpec[] = [
    {
      id: 'offer-1',
      title: 'TypeScript Generics & Type Narrowing',
      description:
        'Hands-on walkthrough of discriminated unions, generic constraints, and strict React prop patterns.',
      mentorId: 'mem-aarav',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      initialRatingSum: 24,
      initialRatingCount: 5,
      slots: [
        makeSlot('slot-101', 'offer-1', tMinus3h, 60, null), // Past slot for testing
        makeSlot('slot-102', 'offer-1', tPlus65m, 60, null), // <2h slot for 50% refund test
        makeSlot('slot-103', 'offer-1', tPlus5h, 60, null),  // >=2h & overlap slot
        makeSlot('slot-104', 'offer-1', tPlus1d, 60, null),
        makeSlot('slot-105', 'offer-1', tPlus3d, 60, null),
      ],
    },
    {
      id: 'offer-2',
      title: 'Figma Auto-Layout & Component Systems',
      description:
        'Build scalable UI libraries with responsive constraints, design tokens, and interactive variants.',
      mentorId: 'mem-priya',
      category: 'Design',
      level: 'Beginner',
      duration: 60,
      creditCost: 2,
      initialRatingSum: 29,
      initialRatingCount: 6,
      slots: [
        // Pre-booked by Vikram 35m ago so Priya can test Mark Completed immediately!
        makeSlot('slot-106', 'offer-2', tMinus35m, 60, 'BK-1001', 'Taken by Vikram'),
        makeSlot('slot-107', 'offer-2', tPlus65m, 60, null),
        makeSlot('slot-108', 'offer-2', tPlus5h, 60, null),
        makeSlot('slot-109', 'offer-2', tPlus2d, 60, null),
      ],
    },
    {
      id: 'offer-3',
      title: 'SQL Window Functions for Data Analysis',
      description:
        'Master RANK, LAG, rolling averages, and query optimization using real student datasets.',
      mentorId: 'mem-rohan',
      category: 'Data & Math',
      level: 'Intermediate',
      duration: 60,
      creditCost: 4,
      initialRatingSum: 19,
      initialRatingCount: 4,
      slots: [
        makeSlot('slot-110', 'offer-3', tPlus65m, 60, null),
        makeSlot('slot-111', 'offer-3', tPlus5h, 60, null),
        makeSlot('slot-112', 'offer-3', tPlus1d + 2 * HOUR, 60, null),
        makeSlot('slot-113', 'offer-3', tPlus4d, 60, null),
      ],
    },
    {
      id: 'offer-4',
      title: 'Conversational Spanish Practice Lab',
      description:
        '30-minute guided speaking drill focused on everyday campus conversation and pronunciation.',
      mentorId: 'mem-elena',
      category: 'Languages',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      initialRatingSum: 34,
      initialRatingCount: 7,
      slots: [
        makeSlot('slot-114', 'offer-4', tPlus65m, 30, null),
        makeSlot('slot-115', 'offer-4', tPlus5h, 30, null),
        makeSlot('slot-116', 'offer-4', tPlus1d, 30, null),
        makeSlot('slot-117', 'offer-4', tPlus2d + 3 * HOUR, 30, null),
      ],
    },
    {
      id: 'offer-5',
      title: 'System Design Mock Interview',
      description:
        'Deep dive into caching, queues, database indexing, and trade-offs for senior internship rounds.',
      mentorId: 'mem-aarav',
      category: 'Programming',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      initialRatingSum: 25,
      initialRatingCount: 5,
      slots: [
        makeSlot('slot-118', 'offer-5', tPlus5h, 60, null),
        makeSlot('slot-119', 'offer-5', tPlus2d, 60, null),
        makeSlot('slot-120', 'offer-5', tPlus4d, 60, null),
      ],
    },
    {
      id: 'offer-6',
      title: 'Fingerstyle Acoustic Guitar Foundations',
      description:
        'Learn Travis picking patterns, chord transitions, and clean fretting technique from scratch.',
      mentorId: 'mem-elena',
      category: 'Music',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      initialRatingSum: 14,
      initialRatingCount: 3,
      slots: [
        makeSlot('slot-121', 'offer-6', tPlus1d + 4 * HOUR, 30, null),
        makeSlot('slot-122', 'offer-6', tPlus3d, 30, null),
        makeSlot('slot-123', 'offer-6', tPlus5d, 30, null),
      ],
    },
    {
      id: 'offer-7',
      title: 'Python Pandas Data Cleaning Sprint',
      description:
        'Clean messy CSV exports, handle missing values, reshape dataframes, and plot quick diagnostics.',
      mentorId: 'mem-rohan',
      category: 'Data & Math',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      initialRatingSum: 18,
      initialRatingCount: 4,
      slots: [
        makeSlot('slot-124', 'offer-7', tPlus5h, 30, null),
        makeSlot('slot-125', 'offer-7', tPlus1d, 30, null),
        makeSlot('slot-126', 'offer-7', tPlus3d + 2 * HOUR, 30, null),
      ],
    },
    {
      id: 'offer-8',
      title: 'UX Portfolio Case Study Critique',
      description:
        'Sharpen your narrative arc, problem framing, and visual hierarchy before design internship applications.',
      mentorId: 'mem-priya',
      category: 'Design',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      initialRatingSum: 23,
      initialRatingCount: 5,
      slots: [
        makeSlot('slot-127', 'offer-8', tPlus65m, 60, null),
        makeSlot('slot-128', 'offer-8', tPlus2d + 1 * HOUR, 60, null),
        makeSlot('slot-129', 'offer-8', tPlus4d, 60, null),
      ],
    },
    {
      id: 'offer-9',
      title: 'Technical Resume & Cold Outreach Review',
      description:
        'Line-by-line rewrite of project bullets to highlight measurable impact and engineering depth.',
      mentorId: 'mem-vikram',
      category: 'Career & Writing',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      initialRatingSum: 28,
      initialRatingCount: 6,
      slots: [
        makeSlot('slot-130', 'offer-9', tPlus5h, 30, null),
        makeSlot('slot-131', 'offer-9', tPlus1d + 3 * HOUR, 30, null),
        makeSlot('slot-132', 'offer-9', tPlus3d, 30, null),
      ],
    },
    {
      id: 'offer-10',
      title: 'SolidWorks Parametric Assemblies',
      description:
        'Mate strategies, tolerance checks, and interference detection for robotics and capstone builds.',
      mentorId: 'mem-vikram',
      category: 'Design',
      level: 'Advanced',
      duration: 60,
      creditCost: 4,
      initialRatingSum: 15,
      initialRatingCount: 3,
      slots: [
        makeSlot('slot-133', 'offer-10', tPlus2d, 60, null),
        makeSlot('slot-134', 'offer-10', tPlus4d + 2 * HOUR, 60, null),
        makeSlot('slot-135', 'offer-10', tPlus5d, 60, null),
      ],
    },
    {
      id: 'offer-11',
      title: 'Dynamic Programming Pattern Clinic',
      description:
        'Break down memoization, state transitions, and knapsack variants with whiteboard walkthroughs.',
      mentorId: 'mem-aarav',
      category: 'Programming',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      initialRatingSum: 19,
      initialRatingCount: 4,
      slots: [
        makeSlot('slot-136', 'offer-11', tPlus1d + 5 * HOUR, 60, null),
        makeSlot('slot-137', 'offer-11', tPlus3d + 1 * HOUR, 60, null),
        makeSlot('slot-138', 'offer-11', tPlus5d + 2 * HOUR, 60, null),
      ],
    },
    {
      id: 'offer-12',
      title: 'Academic Essay Structure & Argumentation',
      description:
        'Turn scattered research notes into crisp thesis-driven paragraphs with tight transitions.',
      mentorId: 'mem-elena',
      category: 'Career & Writing',
      level: 'Intermediate',
      duration: 30,
      creditCost: 2,
      initialRatingSum: 17,
      initialRatingCount: 4,
      slots: [
        makeSlot('slot-139', 'offer-12', tPlus5h, 30, null),
        makeSlot('slot-140', 'offer-12', tPlus2d + 4 * HOUR, 30, null),
        makeSlot('slot-141', 'offer-12', tPlus4d, 30, null),
      ],
    },
    {
      id: 'offer-13',
      title: 'Econometrics & Regression Diagnostics',
      description:
        'Interpret p-values, multicollinearity, and instrumental variables in R or Python.',
      mentorId: 'mem-rohan',
      category: 'Data & Math',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      initialRatingSum: 14,
      initialRatingCount: 3,
      slots: [
        makeSlot('slot-142', 'offer-13', tPlus1d + 1 * HOUR, 60, null),
        makeSlot('slot-143', 'offer-13', tPlus3d + 3 * HOUR, 60, null),
      ],
    },
    {
      id: 'offer-14',
      title: 'Linear Algebra Visual Intuition',
      description:
        'Eigenvalues, SVD, and matrix transformations explained visually for ML coursework.',
      mentorId: 'mem-rohan',
      category: 'Data & Math',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      initialRatingSum: 20,
      initialRatingCount: 4,
      // Fully Booked offer (all upcoming slots already taken by cohort peers)
      slots: [
        makeSlot('slot-144', 'offer-14', tPlus1d, 60, 'BK-PEER-1', 'Booked by cohort peer'),
        makeSlot('slot-145', 'offer-14', tPlus2d, 60, 'BK-PEER-2', 'Booked by cohort peer'),
      ],
    },
    {
      id: 'offer-15',
      title: 'Motion Prototyping in Principle & Figma',
      description:
        'Choreograph micro-interactions, spring curves, and seamless screen transitions for demos.',
      mentorId: 'mem-priya',
      category: 'Design',
      level: 'Advanced',
      duration: 30,
      creditCost: 4,
      initialRatingSum: 15,
      initialRatingCount: 3,
      // Fully Booked offer (no open future slots)
      slots: [
        makeSlot('slot-146', 'offer-15', tPlus3d, 30, 'BK-PEER-3', 'Booked by cohort peer'),
      ],
    },
  ];

  const offers: SkillOffer[] = offerSpecs.map((spec) => ({
    ...spec,
    mentorName: memberName(spec.mentorId),
    createdAt: new Date(base - 2 * DAY).toISOString(),
  }));

  // 1 pre-seeded Booked session for Vikram (started 35m ago) so Mentor Completion & Rating
  // can be demonstrated right away without waiting, while Aarav/Priya/Rohan/Elena start at exact 10 credits.
  const bookings: Booking[] = [
    {
      id: 'BK-1001',
      offerId: 'offer-2',
      slotId: 'slot-106',
      offerTitle: 'Figma Auto-Layout & Component Systems',
      category: 'Design',
      level: 'Beginner',
      duration: 60,
      mentorId: 'mem-priya',
      mentorName: 'Priya Nair',
      learnerId: 'mem-vikram',
      learnerName: 'Vikram Patel',
      startTime: new Date(tMinus35m).toISOString(),
      endTime: new Date(tMinus35m + 60 * MIN).toISOString(),
      creditsPaid: 2,
      status: 'Booked',
      createdAt: new Date(base - 4 * HOUR).toISOString(),
    },
  ];

  const ledger: LedgerEntry[] = [
    {
      id: 'TX-5001',
      memberId: 'mem-vikram',
      type: 'booking',
      amount: -2,
      bookingId: 'BK-1001',
      offerTitle: 'Figma Auto-Layout & Component Systems',
      note: 'Booked with Priya Nair',
      createdAt: new Date(base - 4 * HOUR).toISOString(),
    },
  ];

  return {
    version: 1,
    rollNumber: '2026CS104',
    activeMemberId: 'mem-aarav',
    members,
    offers,
    bookings,
    ledger,
    nextBookingSeq: 1002,
    nextTxSeq: 5002,
    nextOfferSeq: 16,
    nextSlotSeq: 147,
  };
}
