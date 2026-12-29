import {useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import L from 'leaflet';
import {AlertTriangle, Crosshair, ExternalLink, Loader2, Map as MapIcon, MapPin, Search, X} from 'lucide-react';
import {PageHeaderBox, SectionHeaderBox} from '../components/HeaderBox';
import {MediaImage} from '../components/MediaImage';
import {useEcoShield} from '../context/EcoShieldContext';
import {
  PRIORITY_LEVELS,
  REPORT_STATUSES,
  type NavPage,
  type PriorityLevel,
  type ReportStatus,
  type WasteReport,
} from '../types';
import {
  assessCleanupPriority,
  formatShortDate,
  formatWeight,
  getPriorityMarkerColor,
  getPriorityOrder,
  getPriorityTextClass,
  getStatusTextClass,
} from '../utils/risk';

interface RiskMapPageProps {
  onNavigate: (page: NavPage) => void;
}

interface QuickZone {
  id: string;
  label: string;
  center: [number, number];
  zoom: number;
}

const HYDERABAD_DEFAULT_CENTER: [number, number] = [17.415, 78.445];

const HYDERABAD_ZONES: QuickZone[] = [
  {id: 'hussain-sagar', label: 'Hussain Sagar', center: [17.4239, 78.4738], zoom: 14},
  {id: 'begumpet', label: 'Begumpet', center: [17.4447, 78.4664], zoom: 14},
  {id: 'old-city', label: 'Old City', center: [17.3616, 78.4747], zoom: 14},
  {id: 'hitec-city', label: 'HITEC City', center: [17.442, 78.384], zoom: 14},
  {id: 'kukatpally', label: 'Kukatpally', center: [17.4933, 78.3996], zoom: 14},
  {id: 'lb-nagar', label: 'LB Nagar', center: [17.3457, 78.5522], zoom: 14},
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface GeocodeResult {
  placeId: string;
  displayName: string;
  shortName: string;
  lat: number;
  lon: number;
  type: string;
}

interface SearchPin {
  label: string;
  lat: number;
  lon: number;
}

function parseCoordinates(raw: string): {lat: number; lon: number} | null {
  const match = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number.parseFloat(match[1]);
  const lon = Number.parseFloat(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return {lat, lon};
}

export function RiskMapPage({onNavigate}: RiskMapPageProps) {
  const {reports, settings} = useEcoShield();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const searchLayerRef = useRef<L.LayerGroup | null>(null);
  const reportMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const initialFitDoneRef = useRef(false);

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | ReportStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'LOW_OR_RESOLVED' | PriorityLevel>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeZoneId, setActiveZoneId] = useState<string>('all');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchPin, setSearchPin] = useState<SearchPin | null>(null);

  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => {
        if (statusFilter === 'OPEN' && r.status === 'Resolved') return false;
        if (statusFilter !== 'ALL' && statusFilter !== 'OPEN' && r.status !== statusFilter) {
          return false;
        }
        if (priorityFilter === 'LOW_OR_RESOLVED') {
          if (r.status !== 'Resolved' && r.priority !== 'Low') return false;
        } else if (priorityFilter !== 'ALL') {
          // For open-priority legend clicks, match the same grouping shown by pin color
          if (r.status === 'Resolved' || r.priority !== priorityFilter) return false;
        }
        return true;
      })
      .sort((a, b) => getPriorityOrder(b.priority) - getPriorityOrder(a.priority));
  }, [reports, statusFilter, priorityFilter]);

  const selectedReport: WasteReport | null = useMemo(() => {
    if (!selectedId) return filteredReports[0] ?? null;
    return filteredReports.find((r) => r.id === selectedId) ?? filteredReports[0] ?? null;
  }, [filteredReports, selectedId]);

  const selectedAssessment = useMemo(() => {
    if (!selectedReport) return null;
    return assessCleanupPriority({
      accumulation: selectedReport.accumulation,
      drainageBlockage: selectedReport.drainageBlockage,
      nearWaterway: selectedReport.nearWaterway,
      category: selectedReport.category,
    });
  }, [selectedReport]);

  const statusScopedReports = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter === 'OPEN' && r.status === 'Resolved') return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'OPEN' && r.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [reports, statusFilter]);

  const legendCounts = useMemo(() => {
    let critical = 0;
    let high = 0;
    let medium = 0;
    let lowOrResolved = 0;
    for (const r of statusScopedReports) {
      if (r.status === 'Resolved' || r.priority === 'Low') lowOrResolved += 1;
      else if (r.priority === 'Critical') critical += 1;
      else if (r.priority === 'High') high += 1;
      else if (r.priority === 'Medium') medium += 1;
    }
    const blockageRings = filteredReports.filter(
      (r) => r.status !== 'Resolved' && r.drainageBlockage !== 'None reported',
    ).length;
    return {critical, high, medium, lowOrResolved, blockageRings};
  }, [statusScopedReports, filteredReports]);

  const blockageCount = useMemo(
    () =>
      reports.filter(
        (r) => r.status !== 'Resolved' && r.drainageBlockage !== 'None reported',
      ).length,
    [reports],
  );

  // Initialize Leaflet Map once, centered on Hyderabad
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: HYDERABAD_DEFAULT_CENTER,
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    searchLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      searchLayerRef.current = null;
    };
  }, []);

  // Frame all loaded reports on first render so every Hyderabad pin is visible immediately
  useEffect(() => {
    if (initialFitDoneRef.current || !mapRef.current || reports.length === 0) return;
    initialFitDoneRef.current = true;
    const bounds = L.latLngBounds(reports.map((r) => [r.latitude, r.longitude]));
    mapRef.current.fitBounds(bounds, {padding: [36, 36], maxZoom: 13});
  }, [reports]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matchingReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return reports
      .filter(
        (r) =>
          r.location.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q),
      )
      .slice(0, 4);
  }, [reports, searchQuery]);

  // Debounced OpenStreetMap Nominatim lookup for real-world places
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3 || parseCoordinates(trimmed)) {
      setSearchResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(trimmed)}`;
        const response = await fetch(url, {
          signal: controller.signal,
          headers: {Accept: 'application/json'},
        });
        if (!response.ok) {
          throw new Error('Geocoding lookup failed');
        }
        const data = (await response.json()) as Array<{
          place_id: number;
          display_name: string;
          lat: string;
          lon: string;
          type?: string;
        }>;
        const mapped: GeocodeResult[] = data.map((item) => ({
          placeId: String(item.place_id),
          displayName: item.display_name,
          shortName: item.display_name.split(',').slice(0, 2).join(', ').trim(),
          lat: Number.parseFloat(item.lat),
          lon: Number.parseFloat(item.lon),
          type: (item.type ?? 'place').replace(/_/g, ' '),
        }));
        setSearchResults(mapped);
      } catch (err) {
        if ((err as {name?: string})?.name !== 'AbortError') {
          setSearchResults([]);
          setSearchError('Could not reach OpenStreetMap search right now.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 380);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Render searched location pin when active
  useEffect(() => {
    const layer = searchLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!searchPin) return;

    const pinIcon = L.divIcon({
      className: 'ecoshield-marker',
      html: `<div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
        <div style="width:28px;height:28px;border-radius:9999px;background:rgba(5,150,105,0.22);border:2px solid #059669;"></div>
        <div style="position:absolute;width:12px;height:12px;border-radius:9999px;background:#0a3326;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(6,33,24,0.35);"></div>
      </div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -14],
    });

    const marker = L.marker([searchPin.lat, searchPin.lon], {icon: pinIcon}).addTo(layer);
    marker.bindPopup(
      `<div style="padding:10px 14px;min-width:190px;max-width:250px;font-family:DM Sans,sans-serif;">
        <div style="font-size:11px;font-weight:600;color:#059669;margin-bottom:3px;">Searched location</div>
        <div style="font-size:13px;font-weight:600;color:#10231c;line-height:1.3;">${escapeHtml(searchPin.label)}</div>
        <div style="font-size:11px;color:#647a71;margin-top:4px;font-family:IBM Plex Mono,monospace;">${searchPin.lat.toFixed(5)}, ${searchPin.lon.toFixed(5)}</div>
      </div>`,
    );
    marker.openPopup();
  }, [searchPin]);

  // Update Markers and soft drainage-obstruction rings whenever filteredReports changes
  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    reportMarkersRef.current.clear();

    filteredReports.forEach((report) => {
      const color = getPriorityMarkerColor(report.priority, report.status);
      const isSelected = selectedReport?.id === report.id;
      const size = isSelected ? 24 : 18;

      // Soft dashed ring highlights open reports with active drainage blockage
      if (report.status !== 'Resolved' && report.drainageBlockage !== 'None reported') {
        const isSevere = report.drainageBlockage === 'Severe blockage';
        L.circle([report.latitude, report.longitude], {
          radius: isSevere ? 360 : 250,
          color: isSevere ? '#dc2626' : '#ea580c',
          fillColor: isSevere ? '#dc2626' : '#ea580c',
          fillOpacity: isSevere ? 0.12 : 0.08,
          weight: 1.5,
          dashArray: '5 5',
          interactive: false,
        }).addTo(layer);
      }

      const icon = L.divIcon({
        className: 'ecoshield-marker',
        html: `<div style="
          width:${size}px;
          height:${size}px;
          border-radius:9999px;
          background:${color};
          border:${isSelected ? '3px solid #082b20' : '2.5px solid #ffffff'};
          box-shadow:0 2px 8px rgba(6,33,24,0.32);
          transition:transform 150ms ease;
        "></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2],
      });

      const marker = L.marker([report.latitude, report.longitude], {icon});
      const shortTooltip =
        report.status === 'Resolved'
          ? `${report.category} · Resolved`
          : `${report.category} · ${report.priority}`;
      marker.bindTooltip(
        `<div style="font-family:DM Sans,sans-serif;line-height:1.25;">
          <div style="font-size:12px;font-weight:600;color:#10231c;">${escapeHtml(report.title)}</div>
          <div style="font-size:11px;color:${color};font-weight:500;">${escapeHtml(shortTooltip)}${
            report.status !== 'Resolved' && report.drainageBlockage !== 'None reported'
              ? ` · ${escapeHtml(report.drainageBlockage)}`
              : ''
          }</div>
        </div>`,
        {direction: 'top', offset: [0, -Math.round(size / 2) - 4], opacity: 0.96},
      );

      marker.bindPopup(
        `<div style="padding:12px 14px;min-width:220px;max-width:260px;font-family:DM Sans,sans-serif;">
          <div style="font-size:11px;font-weight:600;color:${color};margin-bottom:4px;">
            ${escapeHtml(report.priority)} priority · ${escapeHtml(report.status)}
          </div>
          <div style="font-size:13px;font-weight:600;color:#10231c;line-height:1.3;">
            ${escapeHtml(report.title)}
          </div>
          <div style="font-size:11px;color:#425a51;margin-top:4px;">
            ${escapeHtml(report.location)}
          </div>
          <div style="font-size:11px;color:#647a71;margin-top:6px;">
            ${escapeHtml(report.id)} · ${escapeHtml(report.category)}
          </div>
          <div style="font-size:11px;color:#425a51;margin-top:3px;">
            Drainage: ${escapeHtml(report.drainageBlockage)}${report.nearWaterway ? ' · Near waterway' : ''}
          </div>
        </div>`,
      );

      marker.on('click', () => {
        setSelectedId(report.id);
      });

      marker.addTo(layer);
      reportMarkersRef.current.set(report.id, marker);
    });
  }, [filteredReports, selectedReport?.id]);

  const handleFocusReport = (report: WasteReport) => {
    setSelectedId(report.id);
    setActiveZoneId('custom');
    if (mapRef.current) {
      mapRef.current.flyTo([report.latitude, report.longitude], 15, {duration: 0.75});
      const marker = reportMarkersRef.current.get(report.id);
      if (marker) {
        window.setTimeout(() => marker.openPopup(), 300);
      }
    }
  };

  const handleJumpZone = (zone: QuickZone) => {
    setActiveZoneId(zone.id);
    setSearchPin(null);
    if (mapRef.current) {
      mapRef.current.flyTo(zone.center, zone.zoom, {duration: 0.75});
    }
  };

  const diveToPlace = (pin: SearchPin, zoom = 15) => {
    setActiveZoneId('custom');
    setSearchPin(pin);
    setSearchQuery(pin.label);
    setShowDropdown(false);
    setSearchError(null);
    if (mapRef.current) {
      mapRef.current.flyTo([pin.lat, pin.lon], zoom, {duration: 0.9});
    }
  };

  const handleSelectReportMatch = (report: WasteReport) => {
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setSearchPin(null);
    setSearchQuery(report.location);
    setShowDropdown(false);
    setSearchError(null);
    handleFocusReport(report);
  };

  const handleSearchSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    // 1. Check direct latitude, longitude input
    const coords = parseCoordinates(trimmed);
    if (coords) {
      diveToPlace({label: `${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`, lat: coords.lat, lon: coords.lon}, 15);
      return;
    }

    // 2. If exact/strong local report match exists and no place results yet, dive if only matching reports
    const lower = trimmed.toLowerCase();
    const exactReport = reports.find(
      (r) =>
        r.id.toLowerCase() === lower ||
        r.location.toLowerCase() === lower,
    );
    if (exactReport) {
      handleSelectReportMatch(exactReport);
      return;
    }

    // 3. Use already-fetched geocoding result if available
    if (searchResults.length > 0) {
      const top = searchResults[0];
      diveToPlace({label: top.shortName, lat: top.lat, lon: top.lon}, 15);
      return;
    }

    // 4. Otherwise fetch immediately from OpenStreetMap Nominatim
    setIsSearching(true);
    setSearchError(null);
    setShowDropdown(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(trimmed)}`;
      const response = await fetch(url, {headers: {Accept: 'application/json'}});
      if (!response.ok) throw new Error('Geocoding unavailable');
      const data = (await response.json()) as Array<{
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
        type?: string;
      }>;
      if (data.length > 0) {
        const mapped: GeocodeResult[] = data.map((item) => ({
          placeId: String(item.place_id),
          displayName: item.display_name,
          shortName: item.display_name.split(',').slice(0, 2).join(', ').trim(),
          lat: Number.parseFloat(item.lat),
          lon: Number.parseFloat(item.lon),
          type: (item.type ?? 'place').replace(/_/g, ' '),
        }));
        setSearchResults(mapped);
        diveToPlace({label: mapped[0].shortName, lat: mapped[0].lat, lon: mapped[0].lon}, 15);
      } else if (matchingReports.length > 0) {
        handleSelectReportMatch(matchingReports[0]);
      } else {
        setSearchError(`No location found for "${trimmed}". Try a street, area, city, or coordinates.`);
      }
    } catch {
      if (matchingReports.length > 0) {
        handleSelectReportMatch(matchingReports[0]);
      } else {
        setSearchError('Unable to reach OpenStreetMap location search right now.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSearchResults([]);
    setSearchError(null);
    setSearchPin(null);
    setShowDropdown(false);
  };

  const handleFitAll = () => {
    setSearchPin(null);
    setActiveZoneId('all');
    if (!mapRef.current) return;
    if (filteredReports.length === 0) {
      mapRef.current.flyTo(HYDERABAD_DEFAULT_CENTER, 12, {duration: 0.7});
      return;
    }
    const bounds = L.latLngBounds(filteredReports.map((r) => [r.latitude, r.longitude]));
    mapRef.current.fitBounds(bounds, {padding: [40, 40], maxZoom: 14});
  };

  const togglePriorityLegend = (level: PriorityLevel) => {
    setPriorityFilter((prev) => (prev === level ? 'ALL' : level));
  };

  return (
    <div className="space-y-5">
      <PageHeaderBox
        accent="sky"
        icon={MapIcon}
        eyebrow={settings.cityLabel}
        title="Risk Monitoring Map"
        subtitle="Interactive OpenStreetMap view showing Hyderabad demo waste sites, drainage obstruction rings, and evidence-based cleanup priorities."
        right={
          <div className="px-3.5 py-2 rounded-lg bg-white/12 border border-white/20 flex flex-wrap items-center gap-2 text-xs text-white whitespace-nowrap">
            <span>
              <strong className="font-mono tabular-nums">{filteredReports.length}</strong> mapped sites
            </span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span>
              <strong className="font-mono tabular-nums text-[#fecaca]">{blockageCount}</strong> open drainage blockages
            </span>
          </div>
        }
      />

      {/* Location Search Bar */}
      <div ref={searchBoxRef} className="relative z-20">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-2 ecoshield-glass border rounded-xl p-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#647a71] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => {
                if (searchQuery.trim().length > 0) setShowDropdown(true);
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowDropdown(true);
                setSearchError(null);
              }}
              placeholder="Search any location, street, city, report ID, or coordinates (lat, lng)..."
              aria-label="Search map location"
              className="w-full pl-10 pr-9 py-2 text-sm text-[#10231c] bg-white/70 border border-white/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669] focus:bg-white/95 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear location search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#647a71] hover:text-[#10231c] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!searchQuery.trim() || isSearching}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isSearching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <MapPin className="w-4 h-4" />
                Jump to Location
              </>
            )}
          </button>
        </form>

        {/* Live Search Suggestions Dropdown */}
        {showDropdown && searchQuery.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-1.5 bg-white/92 backdrop-blur-xl border border-white/85 rounded-xl shadow-xl overflow-hidden max-h-80 overflow-y-auto">
            {matchingReports.length > 0 && (
              <div className="border-b border-[#eef3f0]">
                <p className="px-4 py-2 text-[11px] font-semibold text-[#647a71] bg-[#f8fbf9]">
                  Reported waste sites
                </p>
                {matchingReports.map((report) => (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => handleSelectReportMatch(report)}
                    className="w-full text-left px-4 py-2.5 hover:bg-[#ecfdf5] flex items-start justify-between gap-3 transition-colors border-t border-[#eef3f0] first:border-t-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#10231c] truncate">{report.location}</p>
                      <p className="text-xs text-[#647a71] truncate mt-0.5">
                        {report.id} · {report.title}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 mt-0.5 ${getPriorityTextClass(
                        report.priority,
                      )}`}
                    >
                      {report.priority}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div>
              <p className="px-4 py-2 text-[11px] font-semibold text-[#647a71] bg-[#f8fbf9]">
                OpenStreetMap places
              </p>
              {isSearching && (
                <div className="px-4 py-3 text-xs text-[#647a71] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#059669]" />
                  Looking up matching places...
                </div>
              )}
              {!isSearching && searchError && (
                <div className="px-4 py-3 text-xs text-[#b91c1c]">{searchError}</div>
              )}
              {!isSearching && !searchError && searchResults.length === 0 && (
                <div className="px-4 py-3 text-xs text-[#647a71]">
                  {parseCoordinates(searchQuery)
                    ? 'Press Enter or click Jump to Location to fly to these coordinates.'
                    : searchQuery.trim().length < 3
                      ? 'Type at least 3 characters to search streets, neighborhoods, or cities.'
                      : 'No OpenStreetMap places matched. Try a broader area name.'}
                </div>
              )}
              {!isSearching &&
                searchResults.map((place) => (
                  <button
                    key={place.placeId}
                    type="button"
                    onClick={() =>
                      diveToPlace({label: place.shortName, lat: place.lat, lon: place.lon}, 15)
                    }
                    className="w-full text-left px-4 py-2.5 hover:bg-[#ecfdf5] flex items-start gap-2.5 transition-colors border-t border-[#eef3f0]"
                  >
                    <MapPin className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#10231c] truncate">
                        {place.shortName}
                      </p>
                      <p className="text-xs text-[#647a71] truncate mt-0.5">
                        {place.displayName}
                      </p>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Active Search Pin Strip */}
        {searchPin && (
          <div className="mt-2 px-3.5 py-2 bg-[#ecfdf5] border border-[#a7f3d0] rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-[#065f46]">
            <span className="truncate">
              Focused on <strong className="font-semibold">{searchPin.label}</strong>{' '}
              <span className="font-mono text-[#047857] tabular-nums">
                ({searchPin.lat.toFixed(4)}, {searchPin.lon.toFixed(4)})
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchPin(null);
                handleFitAll();
              }}
              className="font-medium text-[#047857] hover:underline whitespace-nowrap"
            >
              Clear pin &amp; reset view
            </button>
          </div>
        )}
      </div>

      {/* Hyderabad Quick-Jump Area Bar */}
      <div className="flex flex-wrap items-center gap-2 ecoshield-glass-tabs rounded-xl p-2">
        <span className="text-xs font-semibold text-[#425a51] px-2">Quick jump:</span>
        <button
          type="button"
          onClick={handleFitAll}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
            activeZoneId === 'all'
              ? 'bg-[#0a3326] text-white border-[#0a3326] shadow-sm'
              : 'bg-white/65 text-[#10231c] border-white/80 hover:bg-white/90'
          }`}
        >
          All Hyderabad
        </button>
        {HYDERABAD_ZONES.map((zone) => (
          <button
            key={zone.id}
            type="button"
            onClick={() => handleJumpZone(zone)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
              activeZoneId === zone.id
                ? 'bg-[#0a3326] text-white border-[#0a3326] shadow-sm'
                : 'bg-white/65 text-[#10231c] border-white/80 hover:bg-white/90'
            }`}
          >
            {zone.label}
          </button>
        ))}
      </div>

      {/* Filters & Understandable Map Legend */}
      <div className="ecoshield-glass border rounded-xl px-4 py-3 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="sr-only" htmlFor="map-status-filter">
              Filter by status
            </label>
            <select
              id="map-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-1.5 text-xs font-medium bg-[#f8fbf9] border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
            >
              <option value="ALL">All statuses</option>
              <option value="OPEN">Open reports only</option>
              {REPORT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="map-priority-filter">
              Filter by priority
            </label>
            <select
              id="map-priority-filter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
              className="px-3 py-1.5 text-xs font-medium bg-[#f8fbf9] border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30"
            >
              <option value="ALL">All priorities</option>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {p} priority (open)
                </option>
              ))}
              <option value="LOW_OR_RESOLVED">Low / Resolved</option>
            </select>

            <button
              type="button"
              onClick={handleFitAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#10231c] bg-white hover:bg-[#eef3f0] border border-[#dce4df] rounded-lg transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#059669]" />
              Fit all markers
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#425a51]">
            <button
              type="button"
              onClick={() => togglePriorityLegend('Critical')}
              className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 transition-colors ${
                priorityFilter === 'Critical' ? 'bg-[#fef2f2] text-[#991b1b] font-semibold' : 'hover:bg-[#f8fbf9]'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626]" aria-hidden="true" />
              <span>Critical</span>
              <span className="font-mono tabular-nums text-[#647a71]">{legendCounts.critical}</span>
            </button>
            <button
              type="button"
              onClick={() => togglePriorityLegend('High')}
              className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 transition-colors ${
                priorityFilter === 'High' ? 'bg-[#fff7ed] text-[#9a3412] font-semibold' : 'hover:bg-[#f8fbf9]'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#ea580c]" aria-hidden="true" />
              <span>High</span>
              <span className="font-mono tabular-nums text-[#647a71]">{legendCounts.high}</span>
            </button>
            <button
              type="button"
              onClick={() => togglePriorityLegend('Medium')}
              className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 transition-colors ${
                priorityFilter === 'Medium' ? 'bg-[#fefce8] text-[#854d0e] font-semibold' : 'hover:bg-[#f8fbf9]'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#ca8a04]" aria-hidden="true" />
              <span>Medium</span>
              <span className="font-mono tabular-nums text-[#647a71]">{legendCounts.medium}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setPriorityFilter((prev) =>
                  prev === 'LOW_OR_RESOLVED' ? 'ALL' : 'LOW_OR_RESOLVED',
                )
              }
              className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 transition-colors ${
                priorityFilter === 'LOW_OR_RESOLVED'
                  ? 'bg-[#ecfdf5] text-[#065f46] font-semibold'
                  : 'hover:bg-[#f8fbf9]'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" aria-hidden="true" />
              <span>Low / Resolved</span>
              <span className="font-mono tabular-nums text-[#647a71]">{legendCounts.lowOrResolved}</span>
            </button>
            <span className="flex items-center gap-1.5 text-[#425a51]">
              <span
                className="w-3.5 h-3.5 rounded-full border border-dashed border-[#dc2626] bg-[#dc2626]/10"
                aria-hidden="true"
              />
              <span>Drainage blockage ring</span>
              <span className="font-mono tabular-nums text-[#647a71]">{legendCounts.blockageRings}</span>
            </span>
          </div>
        </div>

        <p className="text-xs text-[#647a71] pt-2 border-t border-[#eef3f0]">
          Hover any pin for a quick label, click a pin to read field evidence, or select a
          priority in the legend to filter the map. Soft dashed rings mark open reports with
          reported drainage obstructions.
        </p>
      </div>

      {/* Main Map + Inspector Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 bg-white border border-[#dce4df] rounded-xl overflow-hidden flex flex-col ecoshield-card">
          <div ref={mapContainerRef} className="w-full h-[460px] lg:h-[540px]" />
          <div className="px-4 py-2.5 bg-[#f8fbf9] border-t border-[#eef3f0] flex items-center gap-2 text-xs text-[#647a71]">
            <AlertTriangle className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
            <span>
              Inspection priorities rely on reported waste volume and drainage blockage evidence.
              EcoShield does not claim guaranteed flood prediction.
            </span>
          </div>
        </div>

        {/* Selected Report Detail + Clickable Site List */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
            {selectedReport ? (
              <>
                <div className="aspect-[16/9] bg-[#e8f0ec]">
                  <MediaImage
                    src={selectedReport.imageUrl}
                    alt={selectedReport.title}
                    fallbackLabel={selectedReport.category}
                  />
                </div>
                <SectionHeaderBox
                  accent={
                    selectedReport.status === 'Resolved'
                      ? 'emerald'
                      : selectedReport.priority === 'Critical'
                        ? 'crimson'
                        : selectedReport.priority === 'High'
                          ? 'amber'
                          : selectedReport.priority === 'Medium'
                            ? 'gold'
                            : 'emerald'
                  }
                  icon={MapPin}
                  title={selectedReport.title}
                  subtitle={selectedReport.location}
                />
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-semibold ${getPriorityTextClass(selectedReport.priority)}`}>
                      {selectedReport.priority} priority
                    </span>
                    <span className={`font-medium ${getStatusTextClass(selectedReport.status)}`}>
                      {selectedReport.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#425a51] leading-relaxed">
                    {selectedReport.description}
                  </p>
                  {selectedAssessment && (
                    <div className="rounded-lg bg-[#f8fbf9] border border-[#eef3f0] p-3 space-y-1.5">
                      <p className="text-[11px] font-semibold text-[#10231c]">
                        {selectedReport.status === 'Resolved'
                          ? 'Cleanup completed — recorded field factors'
                          : 'Why this priority?'}
                      </p>
                      <ul className="space-y-1 text-xs text-[#425a51]">
                        {selectedAssessment.factors.map((factor) => (
                          <li key={factor} className="flex items-start gap-1.5">
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-[#059669] mt-1.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{factor}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <dl className="grid grid-cols-2 gap-2 pt-2 border-t border-[#eef3f0] text-xs">
                    <div>
                      <dt className="text-[#647a71]">Report ID</dt>
                      <dd className="font-mono text-[#10231c] tabular-nums">{selectedReport.id}</dd>
                    </div>
                    <div>
                      <dt className="text-[#647a71]">Category</dt>
                      <dd className="text-[#10231c]">{selectedReport.category}</dd>
                    </div>
                    <div>
                      <dt className="text-[#647a71]">Drainage</dt>
                      <dd className="text-[#10231c]">{selectedReport.drainageBlockage}</dd>
                    </div>
                    <div>
                      <dt className="text-[#647a71]">Est. Weight</dt>
                      <dd className="font-mono text-[#10231c] tabular-nums">
                        {formatWeight(selectedReport.estimatedWeightKg, settings.defaultUnit)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#647a71]">Reported</dt>
                      <dd className="text-[#10231c]">{formatShortDate(selectedReport.createdAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-[#647a71]">Accumulation</dt>
                      <dd className="text-[#10231c]">{selectedReport.accumulation}</dd>
                    </div>
                  </dl>
                  <div className="pt-2 flex items-center justify-between">
                    <span className="text-xs text-[#647a71]">
                      {settings.showDemoLabels && selectedReport.isDemo ? 'Hyderabad demo record' : `By ${selectedReport.reporterName}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#059669] hover:text-[#047857]"
                    >
                      Manage
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-6 text-sm text-[#647a71] text-center">
                No reports match the active map filters.
              </div>
            )}
          </div>

          <div className="bg-white border border-[#dce4df] rounded-xl overflow-hidden flex-1 flex flex-col max-h-[280px] ecoshield-card">
            <SectionHeaderBox
              accent="sky"
              icon={MapPin}
              title={`Mapped Locations (${filteredReports.length})`}
            />
            <div className="overflow-y-auto divide-y divide-[#eef3f0]">
              {filteredReports.map((report) => {
                const active = selectedReport?.id === report.id;
                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => handleFocusReport(report)}
                    className={`w-full text-left px-4 py-2.5 transition-colors ${
                      active ? 'bg-[#ecfdf5]' : 'hover:bg-[#f8fbf9]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#10231c] truncate">
                        {report.title}
                      </span>
                      <span
                        className={`text-xs font-medium shrink-0 ${getPriorityTextClass(
                          report.priority,
                        )}`}
                      >
                        {report.priority}
                      </span>
                    </div>
                    <p className="text-xs text-[#647a71] truncate mt-0.5">
                      {report.status} · {report.location}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
