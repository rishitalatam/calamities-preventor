import {useMemo, useState} from 'react';
import {Award, CheckCircle2, Droplets, History, Recycle, ShieldCheck} from 'lucide-react';
import {PageHeaderBox, SectionHeaderBox} from '../components/HeaderBox';
import {useEcoShield} from '../context/EcoShieldContext';
import {REWARD_POINTS} from '../types';
import {formatShortDate} from '../utils/risk';

export function RewardsPage() {
  const {reports, rewards, totalPoints, issueRewardForReport, settings} = useEcoShield();
  const [duplicateFeedback, setDuplicateFeedback] = useState<string | null>(null);

  const stats = useMemo(() => {
    const resolvedReports = reports.filter((r) => r.status === 'Resolved');
    const drainageResolved = resolvedReports.filter(
      (r) => r.drainageBlockage !== 'None reported',
    ).length;
    const rewardedIds = new Set(rewards.map((e) => e.reportId));
    const unclaimedResolved = resolvedReports.filter(
      (r) => !rewardedIds.has(r.id) && !r.rewardIssued,
    );
    return {
      resolvedCount: resolvedReports.length,
      drainageResolved,
      unclaimedResolved,
      rewardedIds,
      tier:
        totalPoints >= 400
          ? 'Watershed Guardian'
          : totalPoints >= 200
            ? 'Civic Steward'
            : totalPoints >= 100
              ? 'Neighborhood Scout'
              : 'New Contributor',
    };
  }, [reports, rewards, totalPoints]);

  const badges = useMemo(
    () => [
      {
        id: 'first-verified',
        title: 'First Verified Cleanup',
        requirement: 'At least 1 rewarded report',
        earned: rewards.length >= 1,
        icon: CheckCircle2,
      },
      {
        id: 'drainage-protector',
        title: 'Drainage Defender',
        requirement: '2+ drainage-blockage reports resolved',
        earned: stats.drainageResolved >= 2,
        icon: Droplets,
      },
      {
        id: 'century-points',
        title: '200 Point Civic Steward',
        requirement: 'Earn 200+ cumulative points',
        earned: totalPoints >= 200,
        icon: Award,
      },
      {
        id: 'zero-waste-ally',
        title: 'Recovery Champion',
        requirement: '5+ resolved reports across city zones',
        earned: stats.resolvedCount >= 5,
        icon: Recycle,
      },
    ],
    [rewards.length, stats.drainageResolved, stats.resolvedCount, totalPoints],
  );

  const handleClaim = (reportId: string) => {
    const result = issueRewardForReport(reportId);
    setDuplicateFeedback(result.message);
  };

  return (
    <div className="space-y-6">
      <PageHeaderBox
        accent="gold"
        icon={Award}
        eyebrow={stats.tier}
        title="Citizen Rewards"
        subtitle="Earn points once per verified and resolved waste report. Duplicate reward claims for the same report ID are automatically blocked."
        right={
          <div className="px-4 py-2 rounded-lg bg-white/14 border border-white/22 text-right whitespace-nowrap">
            <p className="text-[11px] font-medium text-[#fef08a]">Balance</p>
            <p className="font-mono text-lg font-bold text-white tabular-nums leading-tight">
              {totalPoints} pts
            </p>
          </div>
        }
      />

      {/* Summary Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-[#0a3326]/92 via-[#0e4a37]/88 to-[#136047]/85 backdrop-blur-md border border-white/20 text-white rounded-xl p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_12px_28px_-14px_rgba(6,44,32,0.55)]">
          <p className="text-xs font-medium text-[#9bd1b9]">Total Balance</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums">{totalPoints} pts</p>
          <p className="mt-1.5 text-xs text-[#b7dfd0]">{stats.tier}</p>
        </div>

        <div className="ecoshield-glass ecoshield-card-hover border rounded-xl p-5">
          <p className="text-xs font-medium text-[#647a71]">Rewarded Reports</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#10231c] tabular-nums">
            {rewards.length}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71]">Unique report IDs credited</p>
        </div>

        <div className="ecoshield-glass ecoshield-card-hover border rounded-xl p-5">
          <p className="text-xs font-medium text-[#647a71]">Drainage Reports Cleared</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#047857] tabular-nums">
            {stats.drainageResolved}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71]">
            +{REWARD_POINTS.DRAINAGE_PREVENTION_BONUS} pts bonus each
          </p>
        </div>

        <div className="ecoshield-glass ecoshield-card-hover border rounded-xl p-5">
          <p className="text-xs font-medium text-[#647a71]">Unclaimed Resolved</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#b45309] tabular-nums">
            {stats.unclaimedResolved.length}
          </p>
          <p className="mt-1.5 text-xs text-[#647a71]">Ready for point issuance</p>
        </div>
      </section>

      {/* Point Schedule */}
      <div className="ecoshield-glass-soft border rounded-xl px-5 py-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#155d45]">
        <span className="font-semibold flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          Point Rules:
        </span>
        <span>+{REWARD_POINTS.REPORT_VERIFIED} pts verified &amp; resolved report</span>
        <span>+{REWARD_POINTS.DRAINAGE_PREVENTION_BONUS} pts drainage blockage bonus</span>
        <span>+{REWARD_POINTS.HIGH_PRIORITY_BONUS} pts high/critical priority bonus</span>
      </div>

      {/* Achievement Badges */}
      <section className="space-y-3">
        <SectionHeaderBox
          accent="gold"
          icon={Award}
          title="Achievement Badges"
          subtitle="Earned automatically from verified cleanup milestones"
          standalone
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {badges.map((badge) => {
            const Icon = badge.icon;
            return (
              <div
                key={badge.id}
                className={`border rounded-xl p-4 flex flex-col gap-2 ${
                  badge.earned
                    ? 'ecoshield-glass ecoshield-card-hover ring-1 ring-[#a7f3d0]/70'
                    : 'bg-white/45 backdrop-blur-md border-white/60 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      badge.earned
                        ? 'bg-[#ecfdf5] text-[#059669]'
                        : 'bg-[#e8eeeb] text-[#647a71]'
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={1.8} />
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      badge.earned ? 'text-[#047857]' : 'text-[#647a71]'
                    }`}
                  >
                    {badge.earned ? 'Earned' : 'Locked'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#10231c] mt-1">{badge.title}</p>
                <p className="text-xs text-[#647a71]">{badge.requirement}</p>
              </div>
            );
          })}
        </div>
      </section>

      {duplicateFeedback && (
        <div className="ecoshield-glass-soft border rounded-xl px-4 py-3 text-sm text-[#155d45]">
          {duplicateFeedback}
        </div>
      )}

      {/* Resolved Reports Eligibility Check (Demonstrates duplicate prevention) */}
      <section className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
        <SectionHeaderBox
          accent="emerald"
          icon={ShieldCheck}
          title="Resolved Reports Verification"
          subtitle="Verify reward eligibility. Attempting to re-issue points for a credited report is automatically blocked."
        />
        <div className="divide-y divide-[#eef3f0]">
          {reports
            .filter((r) => r.status === 'Resolved')
            .map((report) => {
              const alreadyCredited = stats.rewardedIds.has(report.id) || report.rewardIssued;
              return (
                <div
                  key={report.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#10231c] truncate">{report.title}</p>
                    <p className="text-xs text-[#647a71] mt-0.5">
                      <span className="font-mono tabular-nums">{report.id}</span> ·{' '}
                      {report.drainageBlockage} · {report.priority} priority
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {alreadyCredited ? (
                      <>
                        <span className="text-xs font-medium text-[#047857]">Already credited</span>
                        <button
                          type="button"
                          onClick={() => handleClaim(report.id)}
                          className="px-3 py-1.5 text-xs font-medium text-[#425a51] bg-[#f4f7f5] hover:bg-[#e5eee9] border border-[#dce4df] rounded-md"
                        >
                          Test duplicate check
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleClaim(report.id)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-md"
                      >
                        Claim reward
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* Reward Ledger */}
      <section className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
        <SectionHeaderBox
          accent="amber"
          icon={History}
          title="Reward History Ledger"
          subtitle="Chronological log of all points credited"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#f8fbf9] border-b border-[#eef3f0] text-left text-xs font-medium text-[#647a71]">
                <th className="py-2.5 px-5 whitespace-nowrap">Report</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Reason</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                <th className="py-2.5 px-5 text-right whitespace-nowrap">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef3f0]">
              {rewards.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-sm text-[#647a71]">
                    No reward entries yet. Mark a report as Resolved in the Admin Dashboard to earn
                    points.
                  </td>
                </tr>
              ) : (
                rewards.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#f8fbf9]">
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#10231c]">{entry.reportTitle}</p>
                      <p className="font-mono text-xs text-[#647a71] tabular-nums">
                        {entry.reportId}
                        {settings.showDemoLabels && entry.isDemo ? ' · Demo' : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#425a51]">{entry.reason}</td>
                    <td className="py-3 px-3 text-xs text-[#647a71] whitespace-nowrap">
                      {formatShortDate(entry.awardedAt)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono font-semibold text-[#047857] tabular-nums whitespace-nowrap">
                      +{entry.points}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
