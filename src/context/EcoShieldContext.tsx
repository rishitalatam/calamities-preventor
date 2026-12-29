import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {
  INITIAL_LISTINGS,
  INITIAL_REPORTS,
  INITIAL_REWARDS,
  INITIAL_SETTINGS,
} from '../data/seed';
import {
  REWARD_POINTS,
  type AccumulationLevel,
  type DrainageBlockage,
  type MarketplaceCategory,
  type MarketplaceListing,
  type PrefillReportDraft,
  type PriorityLevel,
  type RecycleBinItem,
  type ReportStatus,
  type RewardEntry,
  type ScanRecord,
  type UserSettings,
  type WasteCategory,
  type WasteReport,
} from '../types';
import {assessCleanupPriority, generateUniqueId} from '../utils/risk';

const STORAGE_KEYS = {
  reports: 'ecoshield_reports_hyd_v2',
  listings: 'ecoshield_listings_hyd_v2',
  rewards: 'ecoshield_rewards_hyd_v2',
  scans: 'ecoshield_scans_v1',
  recycleBin: 'ecoshield_recycle_bin_v1',
  settings: 'ecoshield_settings_hyd_v2',
} as const;

function readFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle storage quota gracefully
  }
}

export interface CreateReportInput {
  title: string;
  category: WasteCategory;
  location: string;
  latitude: number;
  longitude: number;
  description: string;
  imageUrl: string | null;
  accumulation: AccumulationLevel;
  drainageBlockage: DrainageBlockage;
  nearWaterway: boolean;
  estimatedWeightKg: number;
  reporterName: string;
  aiConfidence?: 'High' | 'Moderate' | 'Low';
  aiSummary?: string;
}

export interface CreateListingInput {
  title: string;
  category: MarketplaceCategory;
  quantityKg: number;
  location: string;
  description: string;
  reuseRecommendations: string;
  imageUrl: string | null;
  contactName: string;
  condition: MarketplaceListing['condition'];
}

interface UpdateReportPatch {
  status?: ReportStatus;
  priority?: PriorityLevel;
  assignedTeam?: string;
  adminNotes?: string;
}

interface EcoShieldContextValue {
  reports: WasteReport[];
  listings: MarketplaceListing[];
  rewards: RewardEntry[];
  scans: ScanRecord[];
  recycleBin: RecycleBinItem[];
  settings: UserSettings;
  prefillDraft: PrefillReportDraft | null;
  setPrefillDraft: (draft: PrefillReportDraft | null) => void;
  addReport: (input: CreateReportInput) => WasteReport;
  updateReport: (id: string, patch: UpdateReportPatch) => {rewarded: boolean; duplicateBlocked: boolean};
  deleteReport: (id: string) => void;
  issueRewardForReport: (reportId: string) => {ok: boolean; message: string};
  addListing: (input: CreateListingInput) => MarketplaceListing;
  toggleListingStatus: (id: string) => void;
  deleteListing: (id: string) => void;
  addScanRecord: (record: ScanRecord) => void;
  deleteScanRecord: (id: string) => void;
  clearScanHistory: () => void;
  restoreFromBin: (binId: string) => void;
  restoreAllFromBin: () => void;
  permanentlyDeleteFromBin: (binId: string) => void;
  emptyRecycleBin: () => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  resetDemoData: () => void;
  totalPoints: number;
  toast: {message: string; tone: 'success' | 'info' | 'error'} | null;
  showToast: (message: string, tone?: 'success' | 'info' | 'error') => void;
  clearToast: () => void;
}

const EcoShieldContext = createContext<EcoShieldContextValue | null>(null);

export function EcoShieldProvider({children}: {children: React.ReactNode}) {
  const [reports, setReports] = useState<WasteReport[]>(() =>
    readFromStorage<WasteReport[]>(STORAGE_KEYS.reports, INITIAL_REPORTS),
  );
  const [listings, setListings] = useState<MarketplaceListing[]>(() =>
    readFromStorage<MarketplaceListing[]>(STORAGE_KEYS.listings, INITIAL_LISTINGS),
  );
  const [rewards, setRewards] = useState<RewardEntry[]>(() =>
    readFromStorage<RewardEntry[]>(STORAGE_KEYS.rewards, INITIAL_REWARDS),
  );
  const [scans, setScans] = useState<ScanRecord[]>(() =>
    readFromStorage<ScanRecord[]>(STORAGE_KEYS.scans, []),
  );
  const [recycleBin, setRecycleBin] = useState<RecycleBinItem[]>(() =>
    readFromStorage<RecycleBinItem[]>(STORAGE_KEYS.recycleBin, []),
  );
  const [settings, setSettings] = useState<UserSettings>(() =>
    readFromStorage<UserSettings>(STORAGE_KEYS.settings, INITIAL_SETTINGS),
  );
  const [prefillDraft, setPrefillDraft] = useState<PrefillReportDraft | null>(null);
  const [toast, setToast] = useState<{message: string; tone: 'success' | 'info' | 'error'} | null>(
    null,
  );

  useEffect(() => {
    writeToStorage(STORAGE_KEYS.reports, reports);
  }, [reports]);

  useEffect(() => {
    writeToStorage(STORAGE_KEYS.listings, listings);
  }, [listings]);

  useEffect(() => {
    writeToStorage(STORAGE_KEYS.rewards, rewards);
  }, [rewards]);

  useEffect(() => {
    writeToStorage(STORAGE_KEYS.scans, scans.slice(0, 12));
  }, [scans]);

  useEffect(() => {
    writeToStorage(STORAGE_KEYS.recycleBin, recycleBin.slice(0, 30));
  }, [recycleBin]);

  useEffect(() => {
    writeToStorage(STORAGE_KEYS.settings, settings);
  }, [settings]);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'success') => {
      setToast({message, tone});
    },
    [],
  );

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const computePointsForReport = useCallback((report: WasteReport) => {
    let points = REWARD_POINTS.REPORT_VERIFIED;
    const parts = ['Verified report resolved'];
    if (report.drainageBlockage !== 'None reported') {
      points += REWARD_POINTS.DRAINAGE_PREVENTION_BONUS;
      parts.push('drainage blockage bonus');
    }
    if (report.priority === 'High' || report.priority === 'Critical') {
      points += REWARD_POINTS.HIGH_PRIORITY_BONUS;
      parts.push('high-priority bonus');
    }
    return {points, reason: parts.join(' + ')};
  }, []);

  const addReport = useCallback(
    (input: CreateReportInput): WasteReport => {
      const existingIds = new Set(reports.map((r) => r.id));
      const now = new Date().toISOString();
      const assessment = assessCleanupPriority({
        accumulation: input.accumulation,
        drainageBlockage: input.drainageBlockage,
        nearWaterway: input.nearWaterway,
        category: input.category,
      });

      const created: WasteReport = {
        id: generateUniqueId('ECO', existingIds),
        title: input.title.trim(),
        category: input.category,
        location: input.location.trim(),
        latitude: input.latitude,
        longitude: input.longitude,
        description: input.description.trim(),
        imageUrl: input.imageUrl,
        status: 'Pending',
        priority: assessment.level,
        accumulation: input.accumulation,
        drainageBlockage: input.drainageBlockage,
        nearWaterway: input.nearWaterway,
        estimatedWeightKg: Math.max(1, Number(input.estimatedWeightKg) || 10),
        reporterName: input.reporterName.trim() || settings.citizenName,
        createdAt: now,
        updatedAt: now,
        aiConfidence: input.aiConfidence,
        aiSummary: input.aiSummary,
        rewardIssued: false,
        isDemo: false,
      };

      setReports((prev) => [created, ...prev]);
      showToast(`Report ${created.id} submitted with ${created.priority} cleanup priority.`);
      return created;
    },
    [reports, settings.citizenName, showToast],
  );

  const issueRewardForReport = useCallback(
    (reportId: string): {ok: boolean; message: string} => {
      const report = reports.find((r) => r.id === reportId);
      if (!report) {
        return {ok: false, message: 'Report record not found.'};
      }
      if (report.status !== 'Resolved') {
        return {ok: false, message: 'Points can only be issued after a report is marked Resolved.'};
      }
      const alreadyExists = rewards.some((entry) => entry.reportId === reportId);
      if (alreadyExists || report.rewardIssued) {
        return {
          ok: false,
          message: `Duplicate blocked: reward points were already issued for ${reportId}.`,
        };
      }

      const {points, reason} = computePointsForReport(report);
      const rewardEntry: RewardEntry = {
        id: generateUniqueId('RWD', new Set(rewards.map((r) => r.id))),
        reportId: report.id,
        reportTitle: report.title,
        points,
        reason,
        awardedAt: new Date().toISOString(),
        isDemo: false,
      };

      setRewards((prev) => [rewardEntry, ...prev]);
      setReports((prev) =>
        prev.map((item) => (item.id === reportId ? {...item, rewardIssued: true} : item)),
      );
      showToast(`Awarded ${points} citizen points for ${report.id}.`);
      return {ok: true, message: `Awarded ${points} points for ${report.id}.`};
    },
    [reports, rewards, computePointsForReport, showToast],
  );

  const updateReport = useCallback(
    (id: string, patch: UpdateReportPatch) => {
      let rewarded = false;
      let duplicateBlocked = false;
      const now = new Date().toISOString();

      const target = reports.find((r) => r.id === id);
      if (!target) return {rewarded, duplicateBlocked};

      const nextStatus = patch.status ?? target.status;
      const nextPriority = patch.priority ?? target.priority;
      const transitioningToResolved = target.status !== 'Resolved' && nextStatus === 'Resolved';
      const alreadyRewarded = target.rewardIssued || rewards.some((e) => e.reportId === id);

      if (transitioningToResolved) {
        if (alreadyRewarded) {
          duplicateBlocked = true;
        } else {
          const updatedTarget: WasteReport = {
            ...target,
            status: nextStatus,
            priority: nextPriority,
          };
          const {points, reason} = computePointsForReport(updatedTarget);
          const rewardEntry: RewardEntry = {
            id: generateUniqueId('RWD', new Set(rewards.map((r) => r.id))),
            reportId: target.id,
            reportTitle: target.title,
            points,
            reason,
            awardedAt: now,
            isDemo: false,
          };
          setRewards((prev) => [rewardEntry, ...prev]);
          rewarded = true;
        }
      }

      setReports((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            status: nextStatus,
            priority: nextPriority,
            priorityOverride: patch.priority ? true : item.priorityOverride,
            assignedTeam: patch.assignedTeam !== undefined ? patch.assignedTeam : item.assignedTeam,
            adminNotes: patch.adminNotes !== undefined ? patch.adminNotes : item.adminNotes,
            updatedAt: now,
            resolvedAt:
              nextStatus === 'Resolved' ? item.resolvedAt ?? now : undefined,
            rewardIssued: item.rewardIssued || rewarded,
          };
        }),
      );

      if (rewarded) {
        showToast(`${id} marked Resolved. Citizen reward points issued automatically.`);
      } else if (duplicateBlocked) {
        showToast(`${id} updated. Reward was already issued previously (duplicate prevented).`, 'info');
      } else if (settings.notifyOnStatusChange) {
        showToast(`Updated report ${id}.`);
      }

      return {rewarded, duplicateBlocked};
    },
    [reports, rewards, computePointsForReport, settings.notifyOnStatusChange, showToast],
  );

  const deleteReport = useCallback(
    (id: string) => {
      const target = reports.find((item) => item.id === id);
      if (!target) return;
      const binEntry: RecycleBinItem = {
        binId: generateUniqueId('BIN', new Set(recycleBin.map((b) => b.binId))),
        itemType: 'report',
        label: target.title,
        subtitle: `${target.id} · ${target.category} · ${target.location}`,
        imageUrl: target.imageUrl,
        deletedAt: new Date().toISOString(),
        payload: target,
      };
      setRecycleBin((prev) => [binEntry, ...prev]);
      setReports((prev) => prev.filter((item) => item.id !== id));
      showToast(`Moved ${id} to Recycle Bin. You can restore it anytime.`, 'info');
    },
    [reports, recycleBin, showToast],
  );

  const addListing = useCallback(
    (input: CreateListingInput): MarketplaceListing => {
      const created: MarketplaceListing = {
        id: generateUniqueId('MKT', new Set(listings.map((l) => l.id))),
        title: input.title.trim(),
        category: input.category,
        quantityKg: Math.max(1, Number(input.quantityKg) || 10),
        location: input.location.trim(),
        description: input.description.trim(),
        reuseRecommendations: input.reuseRecommendations.trim(),
        imageUrl: input.imageUrl,
        contactName: input.contactName.trim() || settings.citizenName,
        condition: input.condition,
        status: 'Available',
        createdAt: new Date().toISOString(),
        isDemo: false,
      };
      setListings((prev) => [created, ...prev]);
      showToast(`Prototype listing ${created.id} published to the marketplace.`);
      return created;
    },
    [listings, settings.citizenName, showToast],
  );

  const toggleListingStatus = useCallback((id: string) => {
    setListings((prev) =>
      prev.map((item) =>
        item.id === id
          ? {...item, status: item.status === 'Available' ? 'Reserved' : 'Available'}
          : item,
      ),
    );
  }, []);

  const deleteListing = useCallback(
    (id: string) => {
      const target = listings.find((item) => item.id === id);
      if (!target) return;
      const binEntry: RecycleBinItem = {
        binId: generateUniqueId('BIN', new Set(recycleBin.map((b) => b.binId))),
        itemType: 'listing',
        label: target.title,
        subtitle: `${target.id} · ${target.category} · ${target.quantityKg} kg`,
        imageUrl: target.imageUrl,
        deletedAt: new Date().toISOString(),
        payload: target,
      };
      setRecycleBin((prev) => [binEntry, ...prev]);
      setListings((prev) => prev.filter((item) => item.id !== id));
      showToast(`Moved listing ${id} to Recycle Bin.`, 'info');
    },
    [listings, recycleBin, showToast],
  );

  const addScanRecord = useCallback((record: ScanRecord) => {
    setScans((prev) => [record, ...prev].slice(0, 12));
  }, []);

  const deleteScanRecord = useCallback(
    (id: string) => {
      const target = scans.find((item) => item.id === id);
      if (!target) return;
      const binEntry: RecycleBinItem = {
        binId: generateUniqueId('BIN', new Set(recycleBin.map((b) => b.binId))),
        itemType: 'scan',
        label: target.analysis.title,
        subtitle: `${target.analysis.category} · ${target.analysis.confidence} confidence`,
        imageUrl: target.imageDataUrl,
        deletedAt: new Date().toISOString(),
        payload: target,
      };
      setRecycleBin((prev) => [binEntry, ...prev]);
      setScans((prev) => prev.filter((item) => item.id !== id));
      showToast('Moved scanned photo to Recycle Bin. You can restore it anytime.', 'info');
    },
    [scans, recycleBin, showToast],
  );

  const clearScanHistory = useCallback(() => {
    if (scans.length === 0) return;
    const now = new Date().toISOString();
    const existingBinIds = new Set(recycleBin.map((b) => b.binId));
    const movedItems: RecycleBinItem[] = scans.map((target) => {
      const binId = generateUniqueId('BIN', existingBinIds);
      existingBinIds.add(binId);
      return {
        binId,
        itemType: 'scan',
        label: target.analysis.title,
        subtitle: `${target.analysis.category} · ${target.analysis.confidence} confidence`,
        imageUrl: target.imageDataUrl,
        deletedAt: now,
        payload: target,
      };
    });
    setRecycleBin((prev) => [...movedItems, ...prev]);
    setScans([]);
    showToast(`Moved ${movedItems.length} scanned photos to Recycle Bin.`, 'info');
  }, [scans, recycleBin, showToast]);

  const restoreFromBin = useCallback(
    (binId: string) => {
      const entry = recycleBin.find((item) => item.binId === binId);
      if (!entry) return;

      if (entry.itemType === 'scan') {
        setScans((prev) =>
          prev.some((s) => s.id === entry.payload.id) ? prev : [entry.payload, ...prev],
        );
      } else if (entry.itemType === 'report') {
        setReports((prev) =>
          prev.some((r) => r.id === entry.payload.id) ? prev : [entry.payload, ...prev],
        );
      } else {
        setListings((prev) =>
          prev.some((l) => l.id === entry.payload.id) ? prev : [entry.payload, ...prev],
        );
      }

      setRecycleBin((prev) => prev.filter((item) => item.binId !== binId));
      showToast(`Restored "${entry.label}" successfully.`);
    },
    [recycleBin, showToast],
  );

  const restoreAllFromBin = useCallback(() => {
    if (recycleBin.length === 0) return;
    const scansToAdd = recycleBin.filter((b) => b.itemType === 'scan').map((b) => b.payload);
    const reportsToAdd = recycleBin.filter((b) => b.itemType === 'report').map((b) => b.payload);
    const listingsToAdd = recycleBin.filter((b) => b.itemType === 'listing').map((b) => b.payload);

    if (scansToAdd.length > 0) {
      setScans((prev) => {
        const ids = new Set(prev.map((s) => s.id));
        return [...scansToAdd.filter((s) => !ids.has(s.id)), ...prev];
      });
    }
    if (reportsToAdd.length > 0) {
      setReports((prev) => {
        const ids = new Set(prev.map((r) => r.id));
        return [...reportsToAdd.filter((r) => !ids.has(r.id)), ...prev];
      });
    }
    if (listingsToAdd.length > 0) {
      setListings((prev) => {
        const ids = new Set(prev.map((l) => l.id));
        return [...listingsToAdd.filter((l) => !ids.has(l.id)), ...prev];
      });
    }

    const count = recycleBin.length;
    setRecycleBin([]);
    showToast(`Restored ${count} item${count === 1 ? '' : 's'} from Recycle Bin.`);
  }, [recycleBin, showToast]);

  const permanentlyDeleteFromBin = useCallback(
    (binId: string) => {
      setRecycleBin((prev) => prev.filter((item) => item.binId !== binId));
      showToast('Item permanently removed from Recycle Bin.', 'info');
    },
    [showToast],
  );

  const emptyRecycleBin = useCallback(() => {
    setRecycleBin([]);
    showToast('Recycle Bin emptied.', 'info');
  }, [showToast]);

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      setSettings((prev) => ({...prev, ...patch}));
      showToast('Preferences saved locally.');
    },
    [showToast],
  );

  const resetDemoData = useCallback(() => {
    setReports(INITIAL_REPORTS);
    setListings(INITIAL_LISTINGS);
    setRewards(INITIAL_REWARDS);
    setScans([]);
    setRecycleBin([]);
    setSettings(INITIAL_SETTINGS);
    showToast('Demonstration dataset restored to defaults.', 'info');
  }, [showToast]);

  const totalPoints = useMemo(
    () => rewards.reduce((sum, entry) => sum + entry.points, 0),
    [rewards],
  );

  const value = useMemo<EcoShieldContextValue>(
    () => ({
      reports,
      listings,
      rewards,
      scans,
      recycleBin,
      settings,
      prefillDraft,
      setPrefillDraft,
      addReport,
      updateReport,
      deleteReport,
      issueRewardForReport,
      addListing,
      toggleListingStatus,
      deleteListing,
      addScanRecord,
      deleteScanRecord,
      clearScanHistory,
      restoreFromBin,
      restoreAllFromBin,
      permanentlyDeleteFromBin,
      emptyRecycleBin,
      updateSettings,
      resetDemoData,
      totalPoints,
      toast,
      showToast,
      clearToast,
    }),
    [
      reports,
      listings,
      rewards,
      scans,
      recycleBin,
      settings,
      prefillDraft,
      addReport,
      updateReport,
      deleteReport,
      issueRewardForReport,
      addListing,
      toggleListingStatus,
      deleteListing,
      addScanRecord,
      deleteScanRecord,
      clearScanHistory,
      restoreFromBin,
      restoreAllFromBin,
      permanentlyDeleteFromBin,
      emptyRecycleBin,
      updateSettings,
      resetDemoData,
      totalPoints,
      toast,
      showToast,
      clearToast,
    ],
  );

  return <EcoShieldContext.Provider value={value}>{children}</EcoShieldContext.Provider>;
}

export function useEcoShield() {
  const ctx = useContext(EcoShieldContext);
  if (!ctx) {
    throw new Error('useEcoShield must be used inside EcoShieldProvider');
  }
  return ctx;
}
