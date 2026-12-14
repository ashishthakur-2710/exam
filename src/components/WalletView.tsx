import { useMemo, useState } from 'react';
import { CheckCircle2, Download, Wallet } from 'lucide-react';
import type { LedgerEntryType, Member, SkillSwapState } from '../types/skillswap';
import {
  exportLedgerToCsv,
  formatShortDate,
  getWalletSummary,
} from '../engine/skillswap';

interface WalletViewProps {
  state: SkillSwapState;
  activeMember: Member;
  onNavigateToMarketplace: () => void;
}

const TYPE_LABELS: Record<LedgerEntryType, string> = {
  booking: 'Booking',
  refund: 'Refund',
  earning: 'Earning',
};

export function WalletView({
  state,
  activeMember,
  onNavigateToMarketplace,
}: WalletViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | LedgerEntryType>('all');

  const summary = useMemo(
    () => getWalletSummary(state, activeMember.id),
    [state, activeMember.id]
  );

  const filteredEntries = useMemo(() => {
    if (typeFilter === 'all') return summary.entries;
    return summary.entries.filter((entry) => entry.type === typeFilter);
  }, [summary.entries, typeFilter]);

  const handleDownloadCsv = () => {
    const csv = exportLedgerToCsv(summary.entries, activeMember.name);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = activeMember.name.toLowerCase().replace(/\s+/g, '-');
    link.href = url;
    link.setAttribute('download', `skillswap-ledger-${safeName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Wallet Summary & Ledger Reconciliation Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Wallet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Time-Credit Wallet · {activeMember.name}</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-display text-3xl font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {summary.balance}
              </span>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                {summary.balance === 1 ? 'credit available' : 'credits available'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Reconciled: {summary.startingCredits} start + ({summary.netFromLedger >= 0 ? `+${summary.netFromLedger}` : summary.netFromLedger} ledger) = {summary.balance}
              </span>
            </div>

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={summary.entries.length === 0}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Starting Credits</div>
            <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {summary.startingCredits}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Spent on Bookings</div>
            <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-red-600 dark:text-red-400">
              -{summary.spent}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Cancellation Refunds</div>
            <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              +{summary.refunded}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Earned Mentoring</div>
            <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              +{summary.earned}
            </div>
          </div>
        </div>
      </section>

      {/* Transaction Ledger */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Transaction Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every booking, refund, and completed teaching credit is recorded chronologically.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'booking', label: 'Bookings' },
                { id: 'refund', label: 'Refunds' },
                { id: 'earning', label: 'Earnings' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              {summary.entries.length === 0
                ? 'No transactions recorded yet'
                : 'No transactions match this filter'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {summary.entries.length === 0
                ? `${activeMember.name} starts with ${summary.startingCredits} credits. Book a skill session or teach a completed session to see ledger activity.`
                : 'Switch back to All to inspect every credit movement.'}
            </p>
            {summary.entries.length === 0 && (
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
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-5 py-3">TX ID</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Session</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEntries.map((entry) => {
                  const amountColor =
                    entry.amount > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : entry.amount < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-600 dark:text-slate-400';

                  const typeColor =
                    entry.type === 'earning'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : entry.type === 'refund'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300';

                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {entry.id}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatShortDate(entry.createdAt)}
                      </td>
                      <td className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${typeColor}`}>
                        {TYPE_LABELS[entry.type]}
                      </td>
                      <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {entry.bookingId}
                        </span>
                        <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-medium">{entry.offerTitle}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {entry.note}
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${amountColor}`}
                      >
                        {entry.amount > 0 ? `+${entry.amount}` : entry.amount} cr
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
