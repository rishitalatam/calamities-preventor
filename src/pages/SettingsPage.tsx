import {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2, Database, RotateCcw, ScanLine, Settings as SettingsIcon, UserCog} from 'lucide-react';
import {PageHeaderBox, SectionHeaderBox} from '../components/HeaderBox';
import {useEcoShield} from '../context/EcoShieldContext';

export function SettingsPage() {
  const {settings, updateSettings, resetDemoData, reports, listings, rewards, scans} =
    useEcoShield();

  const [citizenName, setCitizenName] = useState(settings.citizenName);
  const [cityLabel, setCityLabel] = useState(settings.cityLabel);
  const [defaultUnit, setDefaultUnit] = useState(settings.defaultUnit);
  const [showDemoLabels, setShowDemoLabels] = useState(settings.showDemoLabels);
  const [notifyOnStatusChange, setNotifyOnStatusChange] = useState(settings.notifyOnStatusChange);
  const [confirmReset, setConfirmReset] = useState(false);

  const [health, setHealth] = useState<{checked: boolean; aiConfigured: boolean}>({
    checked: false,
    aiConfigured: false,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: {aiConfigured?: boolean}) => {
        if (active) {
          setHealth({checked: true, aiConfigured: Boolean(data?.aiConfigured)});
        }
      })
      .catch(() => {
        if (active) setHealth({checked: true, aiConfigured: false});
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    updateSettings({
      citizenName: citizenName.trim() || 'EcoShield Citizen',
      cityLabel: cityLabel.trim() || 'Pilot District',
      defaultUnit,
      showDemoLabels,
      notifyOnStatusChange,
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeaderBox
        accent="forest"
        icon={SettingsIcon}
        eyebrow="Workspace Preferences"
        title="Settings"
        subtitle="Configure local display preferences and manage your browser-stored EcoShield prototype data."
      />

      {/* Preferences Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card"
      >
        <SectionHeaderBox
          accent="forest"
          icon={UserCog}
          title="Profile & Display"
          subtitle="Adjust names, pilot region label, and measurement units"
        />
        <div className="p-6 space-y-5">

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-name" className="block text-xs font-medium text-[#425a51] mb-1.5">
              Citizen display name
            </label>
            <input
              id="set-name"
              type="text"
              value={citizenName}
              onChange={(e) => setCitizenName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
            />
          </div>

          <div>
            <label htmlFor="set-city" className="block text-xs font-medium text-[#425a51] mb-1.5">
              Pilot region label
            </label>
            <input
              id="set-city"
              type="text"
              value={cityLabel}
              onChange={(e) => setCityLabel(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-unit" className="block text-xs font-medium text-[#425a51] mb-1.5">
            Weight display unit
          </label>
          <select
            id="set-unit"
            value={defaultUnit}
            onChange={(e) => setDefaultUnit(e.target.value as 'kg' | 'lbs')}
            className="w-full sm:w-48 px-3.5 py-2 text-sm bg-white border border-[#dce4df] rounded-lg"
          >
            <option value="kg">Kilograms (kg)</option>
            <option value="lbs">Pounds (lbs)</option>
          </select>
        </div>

        <div className="space-y-3 pt-2 border-t border-[#eef3f0]">
          <label className="flex items-center gap-2.5 text-sm text-[#425a51] cursor-pointer">
            <input
              type="checkbox"
              checked={showDemoLabels}
              onChange={(e) => setShowDemoLabels(e.target.checked)}
              className="w-4 h-4 accent-[#059669] rounded"
            />
            Show demonstration data labels on seeded records
          </label>

          <label className="flex items-center gap-2.5 text-sm text-[#425a51] cursor-pointer">
            <input
              type="checkbox"
              checked={notifyOnStatusChange}
              onChange={(e) => setNotifyOnStatusChange(e.target.checked)}
              className="w-4 h-4 accent-[#059669] rounded"
            />
            Show confirmation alerts when report statuses change
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] rounded-lg transition-colors"
          >
            Save Preferences
          </button>
        </div>
        </div>
      </form>

      {/* Server AI Connection Check */}
      <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
        <SectionHeaderBox
          accent="teal"
          icon={ScanLine}
          title="AI Scanner Service"
          subtitle="Server-side image classification status"
        />
        <div className="p-6">
        {health.checked ? (
          health.aiConfigured ? (
            <div className="flex items-start gap-2.5 text-sm text-[#047857]">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <p>
                Server-side Gemini image classification is active and ready to analyze uploaded
                waste photographs.
              </p>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 text-sm text-[#b45309]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p>
                The server reported no configured AI key. Check your environment secrets in AI
                Studio Settings &gt; Secrets to enable live image scanning.
              </p>
            </div>
          )
        ) : (
          <p className="text-sm text-[#647a71]">Checking server connection...</p>
        )}
        </div>
      </div>

      {/* Local Storage Data Management */}
      <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
        <SectionHeaderBox
          accent="sage"
          icon={Database}
          title="Local Persistence"
          subtitle="All submitted reports, marketplace listings, reward records, and scan history persist in your browser."
        />
        <div className="p-6 space-y-4">

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#f8fbf9] border border-[#eef3f0] rounded-lg p-4">
          <div>
            <dt className="text-[#647a71]">Reports</dt>
            <dd className="font-mono text-base font-semibold text-[#10231c] tabular-nums mt-0.5">
              {reports.length}
            </dd>
          </div>
          <div>
            <dt className="text-[#647a71]">Listings</dt>
            <dd className="font-mono text-base font-semibold text-[#10231c] tabular-nums mt-0.5">
              {listings.length}
            </dd>
          </div>
          <div>
            <dt className="text-[#647a71]">Rewards</dt>
            <dd className="font-mono text-base font-semibold text-[#10231c] tabular-nums mt-0.5">
              {rewards.length}
            </dd>
          </div>
          <div>
            <dt className="text-[#647a71]">AI Scans</dt>
            <dd className="font-mono text-base font-semibold text-[#10231c] tabular-nums mt-0.5">
              {scans.length}
            </dd>
          </div>
        </dl>

        <div className="flex items-center gap-3 pt-1">
          {confirmReset ? (
            <>
              <span className="text-xs font-medium text-[#991b1b]">
                Reset all data back to the default hackathon demo set?
              </span>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#dc2626] hover:bg-[#b91c1c] rounded-lg"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-xs text-[#647a71] hover:underline"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#10231c] bg-white hover:bg-[#eef3f0] border border-[#dce4df] rounded-lg"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#059669]" />
              Restore Demonstration Data
            </button>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
