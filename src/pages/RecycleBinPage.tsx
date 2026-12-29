import {useMemo, useState} from 'react';
import {RotateCcw, Trash2} from 'lucide-react';
import {PageHeaderBox} from '../components/HeaderBox';
import {MediaImage} from '../components/MediaImage';
import {useEcoShield} from '../context/EcoShieldContext';
import type {RecycleBinItem} from '../types';
import {formatShortDate} from '../utils/risk';

type BinFilter = 'ALL' | RecycleBinItem['itemType'];

const TYPE_LABELS: Record<RecycleBinItem['itemType'], string> = {
  scan: 'Photo Scan',
  report: 'Waste Report',
  listing: 'Marketplace Listing',
};

export function RecycleBinPage() {
  const {
    recycleBin,
    restoreFromBin,
    restoreAllFromBin,
    permanentlyDeleteFromBin,
    emptyRecycleBin,
  } = useEcoShield();

  const [filter, setFilter] = useState<BinFilter>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmEmptyAll, setConfirmEmptyAll] = useState(false);

  const filtered = useMemo(
    () =>
      filter === 'ALL'
        ? recycleBin
        : recycleBin.filter((item) => item.itemType === filter),
    [recycleBin, filter],
  );

  const counts = useMemo(
    () => ({
      all: recycleBin.length,
      scan: recycleBin.filter((i) => i.itemType === 'scan').length,
      report: recycleBin.filter((i) => i.itemType === 'report').length,
      listing: recycleBin.filter((i) => i.itemType === 'listing').length,
    }),
    [recycleBin],
  );

  return (
    <div className="space-y-6">
      <PageHeaderBox
        accent="sage"
        icon={Trash2}
        eyebrow="Safe Recovery"
        title="Recycle Bin"
        subtitle="Deleted photos, AI scans, waste reports, and marketplace listings wait safely here so you can restore anything anytime with zero stress."
        right={
          recycleBin.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={restoreAllFromBin}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#192b26] bg-[#99e8c8] hover:bg-[#82dfba] rounded-lg shadow-sm transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Restore All ({recycleBin.length})
              </button>

              {confirmEmptyAll ? (
                <div className="inline-flex items-center gap-2 px-3 py-2 bg-[#fef2f2] border border-[#fecaca] rounded-lg text-xs">
                  <span className="font-medium text-[#991b1b]">Delete all forever?</span>
                  <button
                    type="button"
                    onClick={() => {
                      emptyRecycleBin();
                      setConfirmEmptyAll(false);
                    }}
                    className="px-2.5 py-1 bg-[#dc2626] text-white rounded font-medium"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEmptyAll(false)}
                    className="text-[#425a51] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmEmptyAll(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#fecaca] bg-white/10 hover:bg-[#dc2626]/25 border border-white/25 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" />
                  Empty Bin
                </button>
              )}
            </div>
          ) : undefined
        }
      />

      {/* Category Filter Tabs */}
      <div
        className="inline-flex items-center gap-1 p-1 ecoshield-glass-tabs rounded-xl overflow-x-auto max-w-full"
        role="tablist"
        aria-label="Filter recycle bin items"
      >
        {(
          [
            {id: 'ALL', label: `All (${counts.all})`},
            {id: 'scan', label: `Photos & Scans (${counts.scan})`},
            {id: 'report', label: `Reports (${counts.report})`},
            {id: 'listing', label: `Listings (${counts.listing})`},
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                active
                  ? 'ecoshield-glass-tab-active text-[#10231c]'
                  : 'text-[#425a51] hover:text-[#10231c]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="ecoshield-glass border rounded-xl py-16 px-6 text-center space-y-2">
          <span className="w-12 h-12 rounded-xl bg-[#eaf4ef] text-[#155d45] flex items-center justify-center mx-auto mb-3">
            <Trash2 className="w-6 h-6" strokeWidth={1.7} />
          </span>
          <h3 className="font-display text-base font-semibold text-[#10231c]">
            {recycleBin.length === 0 ? 'Recycle Bin is empty' : 'No matching items in this tab'}
          </h3>
          <p className="text-sm text-[#647a71] max-w-md mx-auto">
            {recycleBin.length === 0
              ? 'Whenever you delete a scanned photo, waste report, or marketplace listing, it moves here automatically so you can restore it whenever needed.'
              : 'Switch tabs above to inspect other deleted photos or records.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <article
              key={item.binId}
              className="bg-white border border-[#dce4df] rounded-xl overflow-hidden flex flex-col ecoshield-card ecoshield-card-hover"
            >
              <div className="aspect-[16/10] bg-[#e8f0ec] overflow-hidden">
                <MediaImage
                  src={item.imageUrl}
                  alt={item.label}
                  fallbackLabel={TYPE_LABELS[item.itemType]}
                />
              </div>

              <div className="p-4 flex-1 flex flex-col space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#059669]">
                    {TYPE_LABELS[item.itemType]}
                  </span>
                  <span className="text-[#647a71] font-mono tabular-nums">
                    Deleted {formatShortDate(item.deletedAt)}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-base font-semibold text-[#10231c] line-clamp-1">
                    {item.label}
                  </h3>
                  <p className="text-xs text-[#647a71] mt-0.5 line-clamp-2">{item.subtitle}</p>
                </div>

                <div className="mt-auto pt-3 border-t border-[#eef3f0] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => restoreFromBin(item.binId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore
                  </button>

                  {confirmDeleteId === item.binId ? (
                    <div className="inline-flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          permanentlyDeleteFromBin(item.binId);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1 bg-[#dc2626] text-white rounded-md font-medium"
                      >
                        Delete forever
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[#647a71] hover:underline"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.binId)}
                      className="text-xs font-medium text-[#b91c1c] hover:underline"
                    >
                      Delete forever
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
