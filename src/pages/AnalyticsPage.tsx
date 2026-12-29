import {useMemo} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Activity, BarChart3, Layers, Recycle, TrendingUp} from 'lucide-react';
import {PageHeaderBox, SectionHeaderBox} from '../components/HeaderBox';
import {useEcoShield} from '../context/EcoShieldContext';
import {
  CATEGORY_COLORS,
  MARKETPLACE_CATEGORIES,
  REPORT_STATUSES,
  WASTE_CATEGORIES,
} from '../types';
import {formatWeight} from '../utils/risk';

export function AnalyticsPage() {
  const {reports, listings, settings} = useEcoShield();

  const metrics = useMemo(() => {
    const totalReports = reports.length;
    const resolvedReports = reports.filter((r) => r.status === 'Resolved');
    const completionPct =
      totalReports > 0 ? Math.round((resolvedReports.length / totalReports) * 100) : 0;
    const reportedKg = reports.reduce((sum, r) => sum + r.estimatedWeightKg, 0);
    const resolvedKg = resolvedReports.reduce((sum, r) => sum + r.estimatedWeightKg, 0);
    const recyclingKg = listings.reduce((sum, l) => sum + l.quantityKg, 0);
    const blockagesCleared = resolvedReports.filter(
      (r) => r.drainageBlockage !== 'None reported',
    ).length;

    return {
      totalReports,
      resolvedCount: resolvedReports.length,
      completionPct,
      reportedKg,
      resolvedKg,
      recyclingKg,
      blockagesCleared,
    };
  }, [reports, listings]);

  const monthlyTrend = useMemo(() => {
    const map = new Map<
      string,
      {sortKey: string; month: string; reports: number; resolved: number; weightKg: number}
    >();
    reports.forEach((r) => {
      const d = new Date(r.createdAt);
      if (Number.isNaN(d.getTime())) return;
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const month = d.toLocaleDateString('en-US', {month: 'short', year: '2-digit'});
      const existing = map.get(sortKey) ?? {sortKey, month, reports: 0, resolved: 0, weightKg: 0};
      existing.reports += 1;
      existing.weightKg += r.estimatedWeightKg;
      if (r.status === 'Resolved') existing.resolved += 1;
      map.set(sortKey, existing);
    });
    return Array.from(map.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [reports]);

  const categoryStats = useMemo(() => {
    return WASTE_CATEGORIES.map((category) => {
      const subset = reports.filter((r) => r.category === category);
      return {
        category,
        count: subset.length,
        weightKg: subset.reduce((sum, r) => sum + r.estimatedWeightKg, 0),
        color: CATEGORY_COLORS[category],
      };
    })
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.weightKg - a.weightKg);
  }, [reports]);

  const statusBreakdown = useMemo(() => {
    const colorMap: Record<string, string> = {
      Pending: '#64748b',
      'Under Review': '#d97706',
      'Cleanup Assigned': '#0d9488',
      Resolved: '#059669',
    };
    return REPORT_STATUSES.map((status) => ({
      status,
      count: reports.filter((r) => r.status === status).length,
      color: colorMap[status],
    }));
  }, [reports]);

  const recyclingBreakdown = useMemo(() => {
    return MARKETPLACE_CATEGORIES.map((category) => ({
      category,
      quantityKg: listings
        .filter((l) => l.category === category)
        .reduce((sum, l) => sum + l.quantityKg, 0),
    }));
  }, [listings]);

  return (
    <div className="space-y-6">
      <PageHeaderBox
        accent="emerald"
        icon={BarChart3}
        eyebrow="Live Performance Metrics"
        title="Impact Analytics"
        subtitle="Every figure and chart below is computed live from your current waste reports and recycling marketplace records."
        right={
          <div className="px-4 py-2 rounded-lg bg-white/14 border border-white/22 text-right whitespace-nowrap">
            <p className="text-[11px] font-medium text-[#a7f3d0]">Completion</p>
            <p className="font-mono text-lg font-bold text-white tabular-nums leading-tight">
              {metrics.completionPct}%
            </p>
          </div>
        }
      />

      {/* Headline Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ecoshield-glass ecoshield-card-hover border rounded-xl p-5">
          <p className="text-xs font-medium text-[#647a71]">Cleanup Completion</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#047857] tabular-nums">
            {metrics.completionPct}%
          </p>
          <div className="mt-3 h-2 w-full bg-[#e8f0ec]/90 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#059669] rounded-full transition-all"
              style={{width: `${metrics.completionPct}%`}}
            />
          </div>
        </div>

        <div className="ecoshield-glass ecoshield-card-hover border rounded-xl p-5">
          <p className="text-xs font-medium text-[#647a71]">Waste Collected / Resolved</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#10231c] tabular-nums">
            {formatWeight(metrics.resolvedKg, settings.defaultUnit)}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71] tabular-nums">
            of {formatWeight(metrics.reportedKg, settings.defaultUnit)} total logged
          </p>
        </div>

        <div className="ecoshield-glass ecoshield-card-hover border rounded-xl p-5">
          <p className="text-xs font-medium text-[#647a71]">Marketplace Recyclables</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#10231c] tabular-nums">
            {formatWeight(metrics.recyclingKg, settings.defaultUnit)}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71] tabular-nums">
            Across {listings.length} active prototype lots
          </p>
        </div>

        <div className="ecoshield-glass ecoshield-card-hover border rounded-xl p-5">
          <p className="text-xs font-medium text-[#647a71]">Drainage Blockages Cleared</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#155d45] tabular-nums">
            {metrics.blockagesCleared}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71]">
            Resolved sites with reported obstruction
          </p>
        </div>
      </section>

      {/* Row 1: Monthly Trends + Status Distribution */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
          <SectionHeaderBox
            accent="emerald"
            icon={TrendingUp}
            title="Monthly Reporting & Resolution Trend"
            subtitle="Cumulative count per calendar month based on report timestamps"
          />
          <div className="p-5">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrend} margin={{top: 8, right: 16, left: -16, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5ece8" vertical={false} />
                <XAxis dataKey="month" tick={{fill: '#425a51', fontSize: 12}} tickLine={false} />
                <YAxis allowDecimals={false} tick={{fill: '#425a51', fontSize: 12}} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#dce4df',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="reports"
                  name="Reports"
                  stroke="#0f4735"
                  fill="#0f4735"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          </div>
        </div>

        <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
          <SectionHeaderBox
            accent="indigo"
            icon={Activity}
            title="Report Status Breakdown"
            subtitle={`Distribution of all ${metrics.totalReports} records`}
          />
          <div className="p-5">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusBreakdown}
                layout="vertical"
                margin={{top: 4, right: 16, left: 20, bottom: 0}}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5ece8" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{fill: '#425a51', fontSize: 12}} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="status"
                  width={100}
                  tick={{fill: '#425a51', fontSize: 11}}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#dce4df',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Reports" radius={[0, 4, 4, 0]} maxBarSize={28}>
                  {statusBreakdown.map((item) => (
                    <Cell key={item.status} fill={item.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          </div>
        </div>
      </section>

      {/* Row 2: Weight by Waste Category + Marketplace Recyclables */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
          <SectionHeaderBox
            accent="amber"
            icon={Layers}
            title="Estimated Weight by Category (kg)"
            subtitle="Total logged mass across waste classifications"
          />
          <div className="p-5">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryStats} margin={{top: 8, right: 16, left: -12, bottom: 20}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5ece8" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{fill: '#425a51', fontSize: 11}}
                  tickLine={false}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={50}
                />
                <YAxis tick={{fill: '#425a51', fontSize: 12}} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#dce4df',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="weightKg" name="Weight (kg)" radius={[4, 4, 0, 0]} maxBarSize={42}>
                  {categoryStats.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          </div>
        </div>

        <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
          <SectionHeaderBox
            accent="lime"
            icon={Recycle}
            title="Recycling Marketplace Volume (kg)"
            subtitle="Total listed recyclable material by category"
          />
          <div className="p-5">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recyclingBreakdown} margin={{top: 8, right: 16, left: -12, bottom: 12}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5ece8" vertical={false} />
                <XAxis dataKey="category" tick={{fill: '#425a51', fontSize: 11}} tickLine={false} />
                <YAxis tick={{fill: '#425a51', fontSize: 12}} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#dce4df',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="quantityKg" name="Quantity (kg)" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          </div>
        </div>
      </section>
    </div>
  );
}
