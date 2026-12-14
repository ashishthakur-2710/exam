import type { AppView, Member } from '../types/skillswap';
import { getMemberBalance } from '../engine/skillswap';
import type { SkillSwapState } from '../types/skillswap';

interface TopBarProps {
  state: SkillSwapState;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onSelectMember: (memberId: string) => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'wallet', label: 'Credit Wallet' },
  { id: 'sessions', label: 'My Sessions' },
  { id: 'mentor', label: 'Mentor Desk' },
];

export function TopBar({
  state,
  activeView,
  onSelectView,
  onSelectMember,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('marketplace')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded dark:text-slate-100 dark:hover:text-blue-400"
        >
          SkillSwap
        </button>

        {/* Zone 2: Desktop Single-Line Navigation Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-blue-600 dark:bg-blue-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Member Switcher Primary Control */}
        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="member-switcher" className="sr-only">
            Switch active demo member
          </label>
          <select
            id="member-switcher"
            value={state.activeMemberId}
            onChange={(e) => onSelectMember(e.target.value)}
            className="h-10 max-w-[210px] sm:max-w-[260px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600"
          >
            {state.members.map((member: Member) => {
              const bal = getMemberBalance(state, member.id);
              return (
                <option key={member.id} value={member.id}>
                  {member.name} ({bal} cr)
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Mobile Navigation Row */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-200 px-3 py-1.5 dark:border-slate-800"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white dark:bg-blue-500'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
