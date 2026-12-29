import {useMemo, useState} from 'react';
import {CheckCircle2, ClipboardList, Download, Search, ShieldAlert, Trash2, X} from 'lucide-react';
import {PageHeaderBox, SectionHeaderBox} from '../components/HeaderBox';
import {MediaImage} from '../components/MediaImage';
import {useEcoShield} from '../context/EcoShieldContext';
import {
  PRIORITY_LEVELS,
  REPORT_STATUSES,
  WASTE_CATEGORIES,
  type PriorityLevel,
  type ReportStatus,
  type WasteCategory,
  type WasteReport,
} from '../types';
import {
  formatShortDate,
  formatWeight,
  getPriorityOrder,
  getPriorityTextClass,
  getStatusTextClass,
} from '../utils/risk';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AdminPage() {
  const {reports, updateReport, deleteReport, settings} = useEcoShield();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReportStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | WasteCategory>('ALL');
  const [editingReport, setEditingReport] = useState<WasteReport | null>(null);
  const [teamDraft, setTeamDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports
      .filter((r) => {
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (priorityFilter !== 'ALL' && r.priority !== priorityFilter) return false;
        if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          r.id.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q) ||
          r.reporterName.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const openDiff = Number(a.status === 'Resolved') - Number(b.status === 'Resolved');
        if (openDiff !== 0) return openDiff;
        return getPriorityOrder(b.priority) - getPriorityOrder(a.priority);
      });
  }, [reports, search, statusFilter, priorityFilter, categoryFilter]);

  const openEditor = (report: WasteReport) => {
    setEditingReport(report);
    setTeamDraft(report.assignedTeam ?? '');
    setNotesDraft(report.adminNotes ?? '');
    setPendingDeleteId(null);
  };

  const handleSaveNotes = () => {
    if (!editingReport) return;
    updateReport(editingReport.id, {
      assignedTeam: teamDraft.trim(),
      adminNotes: notesDraft.trim(),
    });
    setEditingReport(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Title',
      'Category',
      'Priority',
      'Status',
      'Location',
      'DrainageBlockage',
      'Accumulation',
      'WeightKg',
      'Reporter',
      'AssignedTeam',
      'CreatedAt',
      'RewardIssued',
    ];
    const rows = filtered.map((r) =>
      [
        r.id,
        r.title,
        r.category,
        r.priority,
        r.status,
        r.location,
        r.drainageBlockage,
        r.accumulation,
        r.estimatedWeightKg,
        r.reporterName,
        r.assignedTeam ?? '',
        r.createdAt,
        r.rewardIssued ? 'Yes' : 'No',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ecoshield-reports.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const openCount = reports.filter((r) => r.status !== 'Resolved').length;
  const resolvedCount = reports.filter((r) => r.status === 'Resolved').length;

  return (
    <div className="space-y-6">
      <PageHeaderBox
        accent="indigo"
        icon={ShieldAlert}
        eyebrow="Operations Console"
        title="Admin Dashboard"
        subtitle="Review incoming reports, adjust cleanup priorities, assign crews, and resolve sites. Marking a report Resolved issues citizen points once (duplicates blocked)."
        right={
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#1b2436] bg-white hover:bg-[#eef2ff] rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#3730a3]" />
            Export CSV
          </button>
        }
      />

      {/* Quick Counts */}
      <div className="ecoshield-glass-soft border rounded-xl px-5 py-3 flex flex-wrap items-center gap-5 text-sm text-[#425a51]">
        <span>
          <strong className="font-mono tabular-nums text-[#10231c]">{reports.length}</strong> total
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="font-mono tabular-nums text-[#b45309]">{openCount}</strong> open
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="font-mono tabular-nums text-[#047857]">{resolvedCount}</strong> resolved
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Showing <strong className="font-mono tabular-nums text-[#10231c]">{filtered.length}</strong>{' '}
          matching
        </span>
      </div>

      {/* Search & Filters */}
      <div className="ecoshield-glass border rounded-xl p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#647a71] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by report ID, title, street, or reporter..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
            aria-label="Search reports"
          />
        </div>

        <div className="flex flex-wrap gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-2 text-xs font-medium bg-[#f8fbf9] border border-[#dce4df] rounded-lg focus:outline-none"
            aria-label="Filter by status"
          >
            <option value="ALL">All statuses</option>
            {REPORT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
            className="px-3 py-2 text-xs font-medium bg-[#f8fbf9] border border-[#dce4df] rounded-lg focus:outline-none"
            aria-label="Filter by priority"
          >
            <option value="ALL">All priorities</option>
            {PRIORITY_LEVELS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
            className="px-3 py-2 text-xs font-medium bg-[#f8fbf9] border border-[#dce4df] rounded-lg focus:outline-none"
            aria-label="Filter by category"
          >
            <option value="ALL">All categories</option>
            {WASTE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Reports Table */}
      <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
        <SectionHeaderBox
          accent="indigo"
          icon={ClipboardList}
          title={`Waste Reports Queue (${filtered.length})`}
          subtitle="Update priorities, statuses, and crew assignments inline"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#f8fbf9] border-b border-[#dce4df] text-left text-xs font-medium text-[#647a71]">
                <th className="py-3 px-4 whitespace-nowrap">Report</th>
                <th className="py-3 px-3 whitespace-nowrap">Category</th>
                <th className="py-3 px-3 whitespace-nowrap">Priority</th>
                <th className="py-3 px-3 whitespace-nowrap">Status</th>
                <th className="py-3 px-3 whitespace-nowrap">Weight</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef3f0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[#647a71]">
                    No waste reports match your current search and filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((report) => (
                  <tr key={report.id} className="hover:bg-[#f8fbf9] transition-colors align-top">
                    <td className="py-3.5 px-4 min-w-[240px]">
                      <div className="font-medium text-[#10231c]">{report.title}</div>
                      <div className="text-xs text-[#647a71] mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono tabular-nums">{report.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{report.location}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(report.createdAt)}</span>
                      </div>
                      {report.assignedTeam && (
                        <p className="text-xs text-[#155d45] mt-1">Team: {report.assignedTeam}</p>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-xs text-[#425a51] whitespace-nowrap">
                      <div>{report.category}</div>
                      <div className="text-[#647a71] mt-0.5">{report.drainageBlockage}</div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <select
                        value={report.priority}
                        onChange={(e) =>
                          updateReport(report.id, {priority: e.target.value as PriorityLevel})
                        }
                        aria-label={`Priority for ${report.id}`}
                        className={`text-xs font-semibold bg-white border border-[#dce4df] rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#059669]/30 ${getPriorityTextClass(
                          report.priority,
                        )}`}
                      >
                        {PRIORITY_LEVELS.map((p) => (
                          <option key={p} value={p} className="text-[#10231c]">
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <select
                        value={report.status}
                        onChange={(e) =>
                          updateReport(report.id, {status: e.target.value as ReportStatus})
                        }
                        aria-label={`Status for ${report.id}`}
                        className={`text-xs font-semibold bg-white border border-[#dce4df] rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#059669]/30 ${getStatusTextClass(
                          report.status,
                        )}`}
                      >
                        {REPORT_STATUSES.map((s) => (
                          <option key={s} value={s} className="text-[#10231c]">
                            {s}
                          </option>
                        ))}
                      </select>
                      {report.rewardIssued && (
                        <div className="text-[11px] text-[#059669] mt-1">Reward issued</div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 font-mono text-xs text-[#425a51] tabular-nums whitespace-nowrap">
                      {formatWeight(report.estimatedWeightKg, settings.defaultUnit)}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {report.status !== 'Resolved' && (
                          <button
                            type="button"
                            onClick={() => updateReport(report.id, {status: 'Resolved'})}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-md transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Resolve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditor(report)}
                          className="px-2.5 py-1 text-xs font-medium text-[#10231c] bg-white hover:bg-[#eef3f0] border border-[#dce4df] rounded-md transition-colors"
                        >
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report Detail / Dispatch Modal */}
      {editingReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#062118]/50"
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${editingReport.id}`}
        >
          <div className="ecoshield-glass-modal rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#e9eef8] via-[#f2f5fb] to-[#f9fafd] border-b border-[#cbd6ea]">
              <div>
                <p className="font-mono text-xs text-[#3730a3] font-medium tabular-nums">{editingReport.id}</p>
                <h3 className="font-display text-lg font-semibold text-[#1e2d4d]">
                  {editingReport.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                className="p-1.5 text-[#4c5b7a] hover:text-[#1e2d4d] rounded-md"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {editingReport.imageUrl && (
                <div className="aspect-[16/9] rounded-lg overflow-hidden bg-[#eef3f0]">
                  <MediaImage src={editingReport.imageUrl} alt={editingReport.title} />
                </div>
              )}

              <p className="text-sm text-[#425a51] leading-relaxed">{editingReport.description}</p>

              <dl className="grid grid-cols-2 gap-3 text-xs bg-[#f8fbf9] border border-[#eef3f0] rounded-lg p-3.5">
                <div>
                  <dt className="text-[#647a71]">Reporter</dt>
                  <dd className="text-[#10231c] font-medium">{editingReport.reporterName}</dd>
                </div>
                <div>
                  <dt className="text-[#647a71]">Drainage</dt>
                  <dd className="text-[#10231c] font-medium">{editingReport.drainageBlockage}</dd>
                </div>
                <div>
                  <dt className="text-[#647a71]">Coordinates</dt>
                  <dd className="font-mono text-[#10231c] tabular-nums">
                    {editingReport.latitude.toFixed(4)}, {editingReport.longitude.toFixed(4)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#647a71]">Record type</dt>
                  <dd className="text-[#10231c]">
                    {editingReport.isDemo ? 'Demonstration' : 'User submission'}
                  </dd>
                </div>
              </dl>

              <div>
                <label htmlFor="admin-team" className="block text-xs font-medium text-[#425a51] mb-1">
                  Assigned cleanup team
                </label>
                <input
                  id="admin-team"
                  type="text"
                  value={teamDraft}
                  onChange={(e) => setTeamDraft(e.target.value)}
                  placeholder="e.g., Ward 8 Drainage Crew"
                  className="w-full px-3 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
                />
              </div>

              <div>
                <label htmlFor="admin-notes" className="block text-xs font-medium text-[#425a51] mb-1">
                  Dispatch notes
                </label>
                <textarea
                  id="admin-notes"
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Add verification notes, equipment needed, or recovery yard destination..."
                  className="w-full px-3 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
                />
              </div>

              <div className="pt-3 border-t border-[#eef3f0] flex flex-wrap items-center justify-between gap-3">
                {pendingDeleteId === editingReport.id ? (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#991b1b] font-medium">Move to Recycle Bin?</span>
                    <button
                      type="button"
                      onClick={() => {
                        deleteReport(editingReport.id);
                        setEditingReport(null);
                        setPendingDeleteId(null);
                      }}
                      className="px-2.5 py-1 bg-[#dc2626] text-white rounded-md font-medium"
                    >
                      Move to Bin
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      className="text-[#647a71] hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(editingReport.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b91c1c] hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Move to Recycle Bin
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingReport(null)}
                    className="px-3.5 py-2 text-xs font-medium text-[#425a51] bg-white hover:bg-[#eef3f0] border border-[#dce4df] rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] rounded-lg"
                  >
                    Save Dispatch Info
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
