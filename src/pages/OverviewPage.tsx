import {useMemo} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  MapPin,
  PieChart as PieChartIcon,
  ScanLine,
  ShieldAlert,
} from 'lucide-react';
import {PageHeaderBox, SectionHeaderBox} from '../components/HeaderBox';
import {useEcoShield} from '../context/EcoShieldContext';
import {CATEGORY_COLORS, type NavPage, type WasteCategory} from '../types';
import {
  formatShortDate,
  formatWeight,
  getPriorityOrder,
  getPriorityTextClass,
  getStatusTextClass,
} from '../utils/risk';

interface OverviewPageProps {
  onNavigate: (page: NavPage) => void;
}

export function OverviewPage({onNavigate}: OverviewPageProps) {
  const {reports, listings, totalPoints, settings} = useEcoShield();

  const stats = useMemo(() => {
    const total = reports.length;
    const pending = reports.filter((r) => r.status === 'Pending').length;
    const underReview = reports.filter((r) => r.status === 'Under Review').length;
    const assigned = reports.filter((r) => r.status === 'Cleanup Assigned').length;
    const resolved = reports.filter((r) => r.status === 'Resolved').length;
    const highPriorityOpen = reports.filter(
      (r) => r.status !== 'Resolved' && (r.priority === 'High' || r.priority === 'Critical'),
    ).length;
    const totalWasteKg = reports.reduce((sum, r) => sum + r.estimatedWeightKg, 0);
    const resolvedWasteKg = reports
      .filter((r) => r.status === 'Resolved')
      .reduce((sum, r) => sum + r.estimatedWeightKg, 0);
    const marketplaceKg = listings.reduce((sum, l) => sum + l.quantityKg, 0);
    const completionPct = total > 0 ? Math.round((resolved / total) * 100) : 0;
    const demoCount = reports.filter((r) => r.isDemo).length;

    return {
      total,
      pending,
      underReview,
      assigned,
      resolved,
      highPriorityOpen,
      totalWasteKg,
      resolvedWasteKg,
      marketplaceKg,
      completionPct,
      demoCount,
    };
  }, [reports, listings]);

  const categoryData = useMemo(() => {
    const counts = new Map<WasteCategory, number>();
    reports.forEach((r) => {
      counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, value]) => ({
        name,
        value,
        color: CATEGORY_COLORS[name],
      }))
      .sort((a, b) => b.value - a.value);
  }, [reports]);

  const monthlyData = useMemo(() => {
    const buckets = new Map<string, {label: string; sortKey: string; reported: number; resolved: number}>();
    reports.forEach((r) => {
      const d = new Date(r.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', {month: 'short'});
      const existing = buckets.get(sortKey) ?? {label, sortKey, reported: 0, resolved: 0};
      existing.reported += 1;
      if (r.status === 'Resolved') existing.resolved += 1;
      buckets.set(sortKey, existing);
    });
    return Array.from(buckets.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [reports]);

  const recentReports = useMemo(
    () =>
      [...reports]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
    [reports],
  );

  const priorityQueue = useMemo(
    () =>
      [...reports]
        .filter((r) => r.status !== 'Resolved')
        .sort((a, b) => {
          const pDiff = getPriorityOrder(b.priority) - getPriorityOrder(a.priority);
          if (pDiff !== 0) return pDiff;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        })
        .slice(0, 4),
    [reports],
  );

  return (
    <div className="space-y-6">
      <PageHeaderBox
        accent="forest"
        icon={LayoutDashboard}
        eyebrow={settings.cityLabel}
        title="Community waste & drainage oversight"
        subtitle={
          <>
            Track citizen reports, classify materials with real-time AI vision, and prioritize
            cleanup crews around reported drainage obstructions.
            {settings.showDemoLabels && stats.demoCount > 0 && (
              <span>
                {' '}
                Showing {stats.demoCount} demonstration records mixed with your saved submissions.
              </span>
            )}
          </>
        }
        right={
          <>
            <button
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#063124] bg-[#6ee7b7] hover:bg-[#5ee0ab] rounded-lg shadow-sm transition-colors whitespace-nowrap"
            >
              <ScanLine className="w-4 h-4" />
              Scan Waste
            </button>
            <button
              onClick={() => onNavigate('risk-map')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-white/12 hover:bg-white/20 border border-white/25 rounded-lg transition-colors whitespace-nowrap"
            >
              <MapPin className="w-4 h-4" />
              Open Risk Map
            </button>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-[#dce4df] rounded-xl p-5 ecoshield-card ecoshield-card-hover">
          <p className="text-xs font-medium text-[#647a71]">Total Waste Reports</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#10231c] tabular-nums">
            {stats.total}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71] tabular-nums">
            {formatWeight(stats.totalWasteKg, settings.defaultUnit)} reported volume
          </p>
        </div>

        <div className="bg-white border border-[#dce4df] rounded-xl p-5 ecoshield-card ecoshield-card-hover">
          <p className="text-xs font-medium text-[#647a71]">Pending Reports</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#b45309] tabular-nums">
            {stats.pending}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71] tabular-nums">
            {stats.underReview} reviewing · {stats.assigned} assigned
          </p>
        </div>

        <div className="bg-white border border-[#dce4df] rounded-xl p-5 ecoshield-card ecoshield-card-hover">
          <p className="text-xs font-medium text-[#647a71]">Resolved Reports</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#047857] tabular-nums">
            {stats.resolved}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71] tabular-nums">
            {stats.completionPct}% cleanup completion
          </p>
        </div>

        <div className="bg-white border border-[#dce4df] rounded-xl p-5 ecoshield-card ecoshield-card-hover">
          <p className="text-xs font-medium text-[#647a71]">High-Priority Open</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#b91c1c] tabular-nums">
            {stats.highPriorityOpen}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71] tabular-nums">
            High or critical drainage priority
          </p>
        </div>
      </section>

      {/* Secondary Recycling & Rewards Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="ecoshield-glass-soft ecoshield-card-hover border rounded-xl px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#155d45]">Recovered &amp; Resolved Waste</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#0a3326] tabular-nums">
              {formatWeight(stats.resolvedWasteKg, settings.defaultUnit)}
            </p>
          </div>
          <button
            onClick={() => onNavigate('analytics')}
            className="text-xs font-medium text-[#0a3326] hover:underline whitespace-nowrap shrink-0"
          >
            View analytics
          </button>
        </div>

        <div className="ecoshield-glass-soft ecoshield-card-hover border rounded-xl px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#155d45]">Marketplace Materials</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#0a3326] tabular-nums">
              {formatWeight(stats.marketplaceKg, settings.defaultUnit)}{' '}
              <span className="text-xs font-sans font-normal text-[#425a51]">
                across {listings.length} lots
              </span>
            </p>
          </div>
          <button
            onClick={() => onNavigate('marketplace')}
            className="text-xs font-medium text-[#0a3326] hover:underline whitespace-nowrap shrink-0"
          >
            Browse
          </button>
        </div>

        <div className="ecoshield-glass-soft ecoshield-card-hover border rounded-xl px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#155d45]">Citizen Reward Points</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#0a3326] tabular-nums">
              {totalPoints} pts
            </p>
          </div>
          <button
            onClick={() => onNavigate('rewards')}
            className="text-xs font-medium text-[#0a3326] hover:underline whitespace-nowrap shrink-0"
          >
            Ledger
          </button>
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Reports vs Resolved */}
        <div className="lg:col-span-2 bg-white border border-[#dce4df] rounded-xl overflow-hidden flex flex-col ecoshield-card">
          <SectionHeaderBox
            accent="emerald"
            icon={BarChart3}
            title="Monthly Reports vs. Resolved"
            subtitle="Calculated directly from active report creation dates and statuses"
            right={
              <div className="flex items-center gap-4 text-xs text-[#396559] shrink-0">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#0f4735]" aria-hidden="true" />
                  Reported
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#10b981]" aria-hidden="true" />
                  Resolved
                </span>
              </div>
            }
          />

          <div className="p-5 flex-1">
          <div className="h-64 w-full">
            {monthlyData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#647a71]">
                Submit a report to populate monthly trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{top: 8, right: 12, left: -18, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5ece8" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{fill: '#425a51', fontSize: 12}}
                    axisLine={{stroke: '#dce4df'}}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{fill: '#425a51', fontSize: 12}}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#dce4df',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="reported" name="Reported" fill="#0f4735" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden flex flex-col ecoshield-card">
          <SectionHeaderBox
            accent="teal"
            icon={PieChartIcon}
            title="Waste by Category"
            subtitle={`Share of ${stats.total} submitted reports`}
          />

          <div className="p-5 flex-1 flex flex-col">
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={44}
                  outerRadius={70}
                  paddingAngle={2}
                >
                  {categoryData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#dce4df',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="mt-2 space-y-1.5 text-xs">
            {categoryData.map((item) => (
              <li key={item.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#425a51] truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{backgroundColor: item.color}}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono text-[#10231c] tabular-nums shrink-0">
                  {item.value}
                </span>
              </li>
            ))}
          </ul>
          </div>
        </div>
      </section>

      {/* Bottom Split: Recent Reports + Priority Queue */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
          <SectionHeaderBox
            accent="sky"
            icon={ClipboardList}
            title="Recent Reports"
            subtitle="Latest citizen and demonstration entries"
            right={
              <button
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369a1] hover:text-[#0c4a6e] whitespace-nowrap"
              >
                Manage all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#eef3f0] bg-[#f8fbf9] text-left text-xs font-medium text-[#647a71]">
                  <th className="py-2.5 px-5 whitespace-nowrap">Report</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Category</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Priority</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-5 text-right whitespace-nowrap">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3f0]">
                {recentReports.map((report) => (
                  <tr key={report.id} className="hover:bg-[#f8fbf9] transition-colors">
                    <td className="py-3 px-5">
                      <div className="font-medium text-[#10231c] line-clamp-1">{report.title}</div>
                      <div className="text-xs text-[#647a71] mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono tabular-nums">{report.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[220px]">{report.location}</span>
                        {settings.showDemoLabels && report.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Demo</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#425a51] whitespace-nowrap">
                      {report.category}
                    </td>
                    <td
                      className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${getPriorityTextClass(
                        report.priority,
                      )}`}
                    >
                      {report.priority}
                    </td>
                    <td
                      className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${getStatusTextClass(
                        report.status,
                      )}`}
                    >
                      {report.status}
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-xs text-[#647a71] tabular-nums whitespace-nowrap">
                      {formatShortDate(report.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden flex flex-col ecoshield-card">
          <SectionHeaderBox
            accent="crimson"
            icon={ShieldAlert}
            title="Priority Queue"
            subtitle="Urgent open drainage sites"
            right={
              <button
                onClick={() => onNavigate('risk-map')}
                className="text-xs font-semibold text-[#b91c1c] hover:text-[#7f1d1d] whitespace-nowrap"
              >
                Inspect map
              </button>
            }
          />

          <div className="flex-1 divide-y divide-[#eef3f0]">
            {priorityQueue.length === 0 ? (
              <div className="p-6 text-sm text-[#647a71] text-center">
                All active reports are resolved.
              </div>
            ) : (
              priorityQueue.map((report) => (
                <div key={report.id} className="px-5 py-3.5 hover:bg-[#f8fbf9] transition-colors">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-semibold ${getPriorityTextClass(report.priority)}`}>
                      {report.priority} priority
                    </span>
                    <span className="font-mono text-[#647a71] tabular-nums">{report.id}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#10231c] line-clamp-1">
                    {report.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#647a71] line-clamp-1">
                    {report.drainageBlockage} · {report.accumulation} volume
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="px-5 py-3 bg-[#f8fbf9] border-t border-[#eef3f0] rounded-b-xl">
            <p className="text-xs text-[#647a71] leading-relaxed">
              Priorities rank field inspections based on reported accumulation and drainage
              blockage. They do not predict flooding.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
