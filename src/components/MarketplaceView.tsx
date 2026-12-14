import { useMemo, useState } from 'react';
import { ArrowUpDown, Search, Sparkles, Star } from 'lucide-react';
import type { Member, SkillLevel, SkillOffer, SkillSwapState } from '../types/skillswap';
import {
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  getOfferOpenSlots,
  getOfferRatingStats,
  getRecommendedOffers,
} from '../engine/skillswap';

type SortOption = 'rating_desc' | 'rating_asc' | 'cost_asc' | 'cost_desc';

interface MarketplaceViewProps {
  state: SkillSwapState;
  activeMember: Member;
  onInspectOffer: (offer: SkillOffer) => void;
  onBlockedSelfBook: (offerTitle: string) => void;
}

export function MarketplaceView({
  state,
  activeMember,
  onInspectOffer,
  onBlockedSelfBook,
}: MarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedLevel, setSelectedLevel] = useState<'All' | SkillLevel>('All');
  const [sortBy, setSortBy] = useState<SortOption>('rating_desc');

  const nowMs = Date.now();

  const { offers: recommendedOffers, basedOnCategories } = useMemo(
    () => getRecommendedOffers(state, activeMember.id, nowMs),
    [state, activeMember.id, nowMs]
  );

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = state.offers.filter((offer) => {
      if (q) {
        const matchesTitle = offer.title.toLowerCase().includes(q);
        const matchesMentor = offer.mentorName.toLowerCase().includes(q);
        if (!matchesTitle && !matchesMentor) return false;
      }
      if (selectedCategory !== 'All' && offer.category !== selectedCategory) {
        return false;
      }
      if (selectedLevel !== 'All' && offer.level !== selectedLevel) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const ratingA = getOfferRatingStats(a, state.bookings).average;
      const ratingB = getOfferRatingStats(b, state.bookings).average;
      if (sortBy === 'rating_desc') return ratingB - ratingA || a.creditCost - b.creditCost;
      if (sortBy === 'rating_asc') return ratingA - ratingB || a.creditCost - b.creditCost;
      if (sortBy === 'cost_asc') return a.creditCost - b.creditCost || ratingB - ratingA;
      return b.creditCost - a.creditCost || ratingB - ratingA;
    });

    return list;
  }, [state.offers, state.bookings, searchQuery, selectedCategory, selectedLevel, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedCategory !== 'All' || selectedLevel !== 'All';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedLevel('All');
  };

  return (
    <div className="space-y-8">
      {/* Recommended Offers (based on categories booked before) */}
      {recommendedOffers.length > 0 && (
        <section aria-label="Recommended for you" className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 dark:border-blue-900/50 dark:bg-blue-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Recommended for {activeMember.name}
              </h2>
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Based on your sessions in {basedOnCategories.slice(0, 2).join(', ')}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {recommendedOffers.map((offer) => {
              const openCount = getOfferOpenSlots(offer, nowMs).length;
              const rating = getOfferRatingStats(offer, state.bookings);
              return (
                <div
                  key={offer.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {offer.category} · {offer.level} · {offer.duration} min
                    </div>
                    <h3 className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {offer.title}
                    </h3>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {offer.mentorName} · ★ {rating.count > 0 ? rating.average.toFixed(1) : 'New'}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {offer.creditCost} cr · {openCount} open
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectOffer(offer)}
                      className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap dark:bg-blue-500 dark:hover:bg-blue-600"
                    >
                      Book
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <section aria-label="Marketplace filters" className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="marketplace-search" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Search skill or mentor
            </label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="marketplace-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search TypeScript, Figma, Priya..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="category-filter" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Category
            </label>
            <select
              id="category-filter"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="All">All Categories</option>
              {SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="level-filter" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Level
            </label>
            <select
              id="level-filter"
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value as 'All' | SkillLevel)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="All">All Levels</option>
              {SKILL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="sort-offers" className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              <ArrowUpDown className="h-3 w-3" />
              Sort by
            </label>
            <select
              id="sort-offers"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="rating_desc">Rating: High to Low</option>
              <option value="rating_asc">Rating: Low to High</option>
              <option value="cost_asc">Credits: Low to High</option>
              <option value="cost_desc">Credits: High to Low</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>
            Showing <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">{filteredOffers.length}</span> of{' '}
            <span className="font-mono tabular-nums">{state.offers.length}</span> skill offers
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Clear search &amp; filters
            </button>
          )}
        </div>
      </section>

      {/* Offers Grid */}
      {filteredOffers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No matching skill offers
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try adjusting your search query, category, or difficulty level filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredOffers.map((offer) => {
            const openSlots = getOfferOpenSlots(offer, nowMs);
            const openCount = openSlots.length;
            const isFullyBooked = openCount === 0;
            const isOwnOffer = offer.mentorId === activeMember.id;
            const rating = getOfferRatingStats(offer, state.bookings);

            return (
              <article
                key={offer.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div>
                  {/* Unboxed quiet metadata line */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      {offer.category} · {offer.level} · {offer.duration} min
                    </span>
                    <span className="flex shrink-0 items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                      <span className="font-mono tabular-nums">
                        {rating.count > 0 ? rating.average.toFixed(1) : 'New'}
                      </span>
                      {rating.count > 0 && (
                        <span className="text-slate-400 dark:text-slate-500">
                          ({rating.count})
                        </span>
                      )}
                    </span>
                  </div>

                  <h3 className="mt-2.5 font-display text-lg font-semibold leading-snug text-slate-900 dark:text-slate-100">
                    {offer.title}
                  </h3>

                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                    {offer.description}
                  </p>

                  <div className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                    Mentor:{' '}
                    <span className="font-medium text-slate-900 dark:text-slate-200">
                      {offer.mentorName}
                    </span>
                    {isOwnOffer && (
                      <span className="ml-1.5 font-medium text-blue-600 dark:text-blue-400">
                        (You)
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div>
                    <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {offer.creditCost} {offer.creditCost === 1 ? 'credit' : 'credits'}
                    </div>
                    <div
                      className={`text-xs font-medium ${
                        isFullyBooked
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {isFullyBooked
                        ? 'Fully Booked'
                        : `${openCount} open ${openCount === 1 ? 'slot' : 'slots'}`}
                    </div>
                  </div>

                  {isFullyBooked ? (
                    <button
                      type="button"
                      disabled
                      className="min-h-[40px] cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-400 whitespace-nowrap dark:border-slate-800 dark:bg-slate-800 dark:text-slate-500"
                    >
                      Fully Booked
                    </button>
                  ) : isOwnOffer ? (
                    <button
                      type="button"
                      onClick={() => onBlockedSelfBook(offer.title)}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Your Offer
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onInspectOffer(offer)}
                      className="min-h-[40px] rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap dark:bg-blue-500 dark:hover:bg-blue-600"
                    >
                      Book Session
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
