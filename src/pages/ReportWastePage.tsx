import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Camera, CheckCircle2, ClipboardPlus, LocateFixed, ShieldAlert, Upload, X} from 'lucide-react';
import {PageHeaderBox, SectionHeaderBox} from '../components/HeaderBox';
import {useEcoShield} from '../context/EcoShieldContext';
import {
  WASTE_CATEGORIES,
  type AccumulationLevel,
  type DrainageBlockage,
  type NavPage,
  type WasteCategory,
  type WasteReport,
} from '../types';
import {prepareImageFile} from '../utils/image';
import {assessCleanupPriority, getPriorityTextClass} from '../utils/risk';

interface ReportWastePageProps {
  onNavigate: (page: NavPage) => void;
}

const PRESET_LOCATIONS = [
  {name: 'Tank Bund / Hussain Sagar Drain', lat: 17.4239, lng: 78.4738},
  {name: 'Begumpet Nala Footbridge', lat: 17.4447, lng: 78.4664},
  {name: 'Charminar / Laad Bazaar Lane', lat: 17.3616, lng: 78.4747},
  {name: 'HITEC City / Cyber Towers', lat: 17.4504, lng: 78.3808},
  {name: 'Banjara Hills Road No. 12', lat: 17.4126, lng: 78.4426},
  {name: 'KPHB Rythu Bazaar, Kukatpally', lat: 17.4933, lng: 78.3996},
];

export function ReportWastePage({onNavigate}: ReportWastePageProps) {
  const {addReport, prefillDraft, setPrefillDraft, settings} = useEcoShield();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<WasteCategory>('Plastic');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('17.4239');
  const [longitude, setLongitude] = useState('78.4738');
  const [description, setDescription] = useState('');
  const [accumulation, setAccumulation] = useState<AccumulationLevel>('Moderate');
  const [drainageBlockage, setDrainageBlockage] = useState<DrainageBlockage>('None reported');
  const [nearWaterway, setNearWaterway] = useState(false);
  const [estimatedWeightKg, setEstimatedWeightKg] = useState('25');
  const [reporterName, setReporterName] = useState(settings.citizenName);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [aiConfidence, setAiConfidence] = useState<'High' | 'Moderate' | 'Low' | undefined>();
  const [aiSummary, setAiSummary] = useState<string | undefined>();
  const [fromScan, setFromScan] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [submittedReport, setSubmittedReport] = useState<WasteReport | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  useEffect(() => {
    if (prefillDraft) {
      if (prefillDraft.title) setTitle(prefillDraft.title);
      if (prefillDraft.category) setCategory(prefillDraft.category);
      if (prefillDraft.description) setDescription(prefillDraft.description);
      if (prefillDraft.imageUrl) setImageUrl(prefillDraft.imageUrl);
      if (prefillDraft.drainageBlockage) setDrainageBlockage(prefillDraft.drainageBlockage);
      setAiConfidence(prefillDraft.aiConfidence);
      setAiSummary(prefillDraft.aiSummary);
      setFromScan(true);
      setPrefillDraft(null);
    }
  }, [prefillDraft, setPrefillDraft]);

  const priorityPreview = useMemo(
    () =>
      assessCleanupPriority({
        accumulation,
        drainageBlockage,
        nearWaterway,
        category,
      }),
    [accumulation, drainageBlockage, nearWaterway, category],
  );

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const prepared = await prepareImageFile(file, 1000, 0.78);
      setImageUrl(prepared.dataUrl);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to attach image.');
    }
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is unavailable in this browser. Pick a preset or enter coordinates.');
      return;
    }
    setGeoStatus('Requesting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
        if (!location.trim()) {
          setLocation('Current GPS location');
        }
        setGeoStatus('Coordinates updated from device.');
      },
      () => {
        setGeoStatus('Location access blocked. Choose a quick district preset below.');
      },
      {timeout: 5000},
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (title.trim().length < 5) {
      setFormError('Enter a concise report title (at least 5 characters).');
      return;
    }
    if (location.trim().length < 3) {
      setFormError('Provide a street, landmark, or area description.');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Add a brief description of what waste and conditions are visible.');
      return;
    }

    const latNum = Number.parseFloat(latitude);
    const lngNum = Number.parseFloat(longitude);
    if (Number.isNaN(latNum) || latNum < -90 || latNum > 90) {
      setFormError('Latitude must be a valid number between -90 and 90.');
      return;
    }
    if (Number.isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
      setFormError('Longitude must be a valid number between -180 and 180.');
      return;
    }

    const created = addReport({
      title,
      category,
      location,
      latitude: latNum,
      longitude: lngNum,
      description,
      imageUrl,
      accumulation,
      drainageBlockage,
      nearWaterway,
      estimatedWeightKg: Math.max(1, Number(estimatedWeightKg) || 10),
      reporterName,
      aiConfidence,
      aiSummary,
    });

    setSubmittedReport(created);
    setTitle('');
    setLocation('');
    setDescription('');
    setImageUrl(null);
    setFromScan(false);
    setAiConfidence(undefined);
    setAiSummary(undefined);
    setAccumulation('Moderate');
    setDrainageBlockage('None reported');
    setNearWaterway(false);
    setEstimatedWeightKg('25');
  };

  if (submittedReport) {
    return (
      <div className="max-w-2xl mx-auto ecoshield-glass border rounded-2xl p-8 text-center space-y-5">
        <span className="w-12 h-12 rounded-full bg-[#ecfdf5] text-[#059669] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </span>
        <div>
          <p className="text-xs font-medium text-[#059669]">Submission saved</p>
          <h2 className="font-display text-2xl font-bold text-[#10231c] mt-1">
            Report {submittedReport.id} logged
          </h2>
          <p className="text-sm text-[#425a51] mt-2 leading-relaxed">
            Your report is marked <span className="font-semibold">Pending</span> with{' '}
            <span className={`font-semibold ${getPriorityTextClass(submittedReport.priority)}`}>
              {submittedReport.priority}
            </span>{' '}
            cleanup priority based on the reported field evidence.
          </p>
        </div>

        <div className="text-left bg-[#f8fbf9] border border-[#eef3f0] rounded-lg p-4 text-sm space-y-1.5">
          <p className="font-semibold text-[#10231c]">{submittedReport.title}</p>
          <p className="text-xs text-[#647a71]">
            {submittedReport.category} · {submittedReport.location}
          </p>
          <p className="text-xs text-[#425a51]">
            Drainage status: {submittedReport.drainageBlockage} · Accumulation:{' '}
            {submittedReport.accumulation}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('risk-map')}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] rounded-lg transition-colors"
          >
            View on Risk Map
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="px-4 py-2 text-sm font-medium text-[#10231c] bg-white hover:bg-[#eef3f0] border border-[#dce4df] rounded-lg transition-colors"
          >
            Open Admin Queue
          </button>
          <button
            type="button"
            onClick={() => setSubmittedReport(null)}
            className="px-4 py-2 text-sm font-medium text-[#059669] hover:underline"
          >
            Submit another report
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeaderBox
        accent="amber"
        icon={ClipboardPlus}
        eyebrow="Civic Reporting"
        title="Report Waste"
        subtitle="Log an accumulation site or blocked storm drain. Every submission receives a unique report ID and is automatically plotted on the Risk Monitoring map."
      />

      {fromScan && (
        <div className="p-4 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] text-sm text-[#065f46] flex items-center justify-between gap-3">
          <span>
            Fields pre-filled from your latest AI Waste Scanner result. Add the site location and
            submit.
          </span>
          <button
            type="button"
            onClick={() => setFromScan(false)}
            className="text-[#047857] hover:text-[#064e3b]"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Inputs */}
        <div className="lg:col-span-8 bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
          <SectionHeaderBox
            accent="amber"
            icon={ClipboardPlus}
            title="Report Details & Coordinates"
            subtitle="Choose a Hyderabad landmark preset or enter exact GPS coordinates"
          />
          <div className="p-6 space-y-5">
          {formError && (
            <div className="p-3.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-sm text-[#991b1b]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="report-title" className="block text-xs font-medium text-[#425a51] mb-1.5">
                Report title
              </label>
              <input
                id="report-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Plastic bottles blocking east corner curb drain"
                className="w-full px-3.5 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
                required
              />
            </div>

            <div>
              <label htmlFor="report-category" className="block text-xs font-medium text-[#425a51] mb-1.5">
                Waste category
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as WasteCategory)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
              >
                {WASTE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-weight" className="block text-xs font-medium text-[#425a51] mb-1.5">
                Estimated weight (kg)
              </label>
              <input
                id="report-weight"
                type="number"
                min={1}
                max={10000}
                value={estimatedWeightKg}
                onChange={(e) => setEstimatedWeightKg(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#eef3f0]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label htmlFor="report-location" className="text-xs font-medium text-[#425a51]">
                Location / landmark
              </label>
              <button
                type="button"
                onClick={handleUseLocation}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] hover:text-[#047857]"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Use device coordinates
              </button>
            </div>
            <input
              id="report-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Street, intersection, or nearby drain landmark"
              className="w-full px-3.5 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
              required
            />
            {geoStatus && <p className="text-xs text-[#647a71]">{geoStatus}</p>}

            <div className="flex flex-wrap gap-1.5">
              {PRESET_LOCATIONS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setLocation(preset.name);
                    setLatitude(preset.lat.toFixed(4));
                    setLongitude(preset.lng.toFixed(4));
                  }}
                  className="px-2.5 py-1 text-xs text-[#425a51] bg-[#f4f7f5] hover:bg-[#e5f1eb] border border-[#dce4df] rounded-md transition-colors"
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="report-lat" className="block text-xs font-medium text-[#647a71] mb-1">
                  Latitude
                </label>
                <input
                  id="report-lat"
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
                />
              </div>
              <div>
                <label htmlFor="report-lng" className="block text-xs font-medium text-[#647a71] mb-1">
                  Longitude
                </label>
                <input
                  id="report-lng"
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#eef3f0]">
            <div>
              <label htmlFor="report-accumulation" className="block text-xs font-medium text-[#425a51] mb-1.5">
                Waste accumulation
              </label>
              <select
                id="report-accumulation"
                value={accumulation}
                onChange={(e) => setAccumulation(e.target.value as AccumulationLevel)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
              >
                <option value="Light">Light (scattered litter)</option>
                <option value="Moderate">Moderate (single pile / bin overflow)</option>
                <option value="Heavy">Heavy (multi-bag or curb-wide mound)</option>
              </select>
            </div>

            <div>
              <label htmlFor="report-drainage" className="block text-xs font-medium text-[#425a51] mb-1.5">
                Reported drainage blockage
              </label>
              <select
                id="report-drainage"
                value={drainageBlockage}
                onChange={(e) => setDrainageBlockage(e.target.value as DrainageBlockage)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
              >
                <option value="None reported">None reported</option>
                <option value="Partial blockage">Partial blockage</option>
                <option value="Severe blockage">Severe blockage</option>
              </select>
            </div>

            <label className="sm:col-span-2 flex items-center gap-2.5 text-sm text-[#425a51] cursor-pointer">
              <input
                type="checkbox"
                checked={nearWaterway}
                onChange={(e) => setNearWaterway(e.target.checked)}
                className="w-4 h-4 accent-[#059669] rounded"
              />
              Located adjacent to an open drain channel, culvert, or lake shoreline
            </label>
          </div>

          <div>
            <label htmlFor="report-description" className="block text-xs font-medium text-[#425a51] mb-1.5">
              Description
            </label>
            <textarea
              id="report-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the materials, approximate size, safety issues, or curb inlet conditions..."
              className="w-full px-3.5 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
              required
            />
          </div>

          <div>
            <label htmlFor="report-reporter" className="block text-xs font-medium text-[#425a51] mb-1.5">
              Reporter name
            </label>
            <input
              id="report-reporter"
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] rounded-lg transition-colors shadow-sm"
            >
              Submit Waste Report
            </button>
          </div>
          </div>
        </div>

        {/* Right Side: Photo + Evidence Priority Preview */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
            <SectionHeaderBox
              accent="teal"
              icon={Camera}
              title="Site Photograph"
              right={
                imageUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl(null);
                      if (fileRef.current) fileRef.current.value = '';
                    }}
                    className="text-xs font-medium text-[#b91c1c] hover:underline"
                  >
                    Remove
                  </button>
                ) : undefined
              }
            />
            <div className="p-5">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleImageUpload}
              className="hidden"
            />
            {imageUrl ? (
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#eef3f0]">
                <img
                  src={imageUrl}
                  alt="Attached waste report preview"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full py-10 px-4 border-2 border-dashed border-[#c5d6cd] hover:border-[#059669] rounded-lg bg-[#f8fbf9] flex flex-col items-center gap-2 text-center transition-colors"
              >
                <Upload className="w-5 h-5 text-[#059669]" />
                <span className="text-xs font-medium text-[#10231c]">Attach photo (optional)</span>
                <span className="text-xs text-[#647a71]">JPEG, PNG, or WebP</span>
              </button>
            )}
            </div>
          </div>

          <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
            <SectionHeaderBox
              accent={
                priorityPreview.level === 'Critical'
                  ? 'crimson'
                  : priorityPreview.level === 'High'
                    ? 'amber'
                    : priorityPreview.level === 'Medium'
                      ? 'gold'
                      : 'emerald'
              }
              icon={ShieldAlert}
              title="Calculated Cleanup Priority"
            />
            <div className="p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <span
                className={`font-display text-2xl font-bold ${getPriorityTextClass(
                  priorityPreview.level,
                )}`}
              >
                {priorityPreview.level}
              </span>
              <span className="text-xs text-[#647a71] font-mono tabular-nums">
                Score {priorityPreview.score}/11
              </span>
            </div>
            <ul className="space-y-1.5 text-xs text-[#425a51] pt-2 border-t border-[#eef3f0]">
              {priorityPreview.factors.map((factor, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[#059669]">•</span>
                  <span>{factor}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#647a71] pt-2 border-t border-[#eef3f0] leading-relaxed">
              This score orders field inspections from reported observations and does not claim
              guaranteed flood prediction.
            </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
