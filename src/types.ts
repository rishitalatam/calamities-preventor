export const WASTE_CATEGORIES = [
  'Plastic',
  'Paper',
  'Metal',
  'Glass',
  'Organic waste',
  'Electronic waste',
  'Mixed waste',
] as const;

export type WasteCategory = (typeof WASTE_CATEGORIES)[number];

export const REPORT_STATUSES = [
  'Pending',
  'Under Review',
  'Cleanup Assigned',
  'Resolved',
] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const PRIORITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];

export type AccumulationLevel = 'Light' | 'Moderate' | 'Heavy';
export type DrainageBlockage = 'None reported' | 'Partial blockage' | 'Severe blockage';

export type NavPage =
  | 'overview'
  | 'scanner'
  | 'report'
  | 'risk-map'
  | 'admin'
  | 'marketplace'
  | 'rewards'
  | 'analytics'
  | 'recycle-bin'
  | 'settings';

export type AuthRole = 'citizen' | 'admin';

export interface AuthUser {
  id: string;
  role: AuthRole;
  name: string;
  email: string;
}

export type RecycleBinItem =
  | {
      binId: string;
      itemType: 'scan';
      label: string;
      subtitle: string;
      imageUrl: string | null;
      deletedAt: string;
      payload: ScanRecord;
    }
  | {
      binId: string;
      itemType: 'report';
      label: string;
      subtitle: string;
      imageUrl: string | null;
      deletedAt: string;
      payload: WasteReport;
    }
  | {
      binId: string;
      itemType: 'listing';
      label: string;
      subtitle: string;
      imageUrl: string | null;
      deletedAt: string;
      payload: MarketplaceListing;
    };

export interface WasteAnalysisResult {
  isWasteClear: boolean;
  unclearReason: string;
  category: WasteCategory;
  secondaryCategories: string[];
  title: string;
  description: string;
  observations: string[];
  recyclability: 'High' | 'Moderate' | 'Low' | 'Requires Special Handling' | 'Not Recyclable';
  recyclabilityNotes: string;
  disposalRecommendations: string[];
  reuseIdeas: string[];
  drainageRiskNote: string;
  confidence: 'High' | 'Moderate' | 'Low';
  confidenceRationale: string;
}

export interface ScanRecord {
  id: string;
  imageDataUrl: string;
  analysis: WasteAnalysisResult;
  analyzedAt: string;
  model: string;
}

export interface WasteReport {
  id: string;
  title: string;
  category: WasteCategory;
  location: string;
  latitude: number;
  longitude: number;
  description: string;
  imageUrl: string | null;
  status: ReportStatus;
  priority: PriorityLevel;
  priorityOverride?: boolean;
  accumulation: AccumulationLevel;
  drainageBlockage: DrainageBlockage;
  nearWaterway: boolean;
  estimatedWeightKg: number;
  reporterName: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  assignedTeam?: string;
  adminNotes?: string;
  aiConfidence?: 'High' | 'Moderate' | 'Low';
  aiSummary?: string;
  rewardIssued: boolean;
  isDemo: boolean;
}

export const MARKETPLACE_CATEGORIES = [
  'Plastic',
  'Paper',
  'Metal',
  'Glass',
  'Electronic waste',
] as const;

export type MarketplaceCategory = (typeof MARKETPLACE_CATEGORIES)[number];

export interface MarketplaceListing {
  id: string;
  title: string;
  category: MarketplaceCategory;
  quantityKg: number;
  location: string;
  description: string;
  reuseRecommendations: string;
  imageUrl: string | null;
  contactName: string;
  condition: 'Clean & sorted' | 'Rinsed, unsorted' | 'Mixed batch' | 'Components intact';
  status: 'Available' | 'Reserved';
  createdAt: string;
  isDemo: boolean;
}

export interface RewardEntry {
  id: string;
  reportId: string;
  reportTitle: string;
  points: number;
  reason: string;
  awardedAt: string;
  isDemo: boolean;
}

export interface UserSettings {
  citizenName: string;
  cityLabel: string;
  defaultUnit: 'kg' | 'lbs';
  showDemoLabels: boolean;
  autoPrioritizeDrainage: boolean;
  notifyOnStatusChange: boolean;
}

export interface PrefillReportDraft {
  title?: string;
  category?: WasteCategory;
  description?: string;
  imageUrl?: string | null;
  drainageBlockage?: DrainageBlockage;
  aiConfidence?: 'High' | 'Moderate' | 'Low';
  aiSummary?: string;
}

export const CATEGORY_COLORS: Record<WasteCategory, string> = {
  Plastic: '#059669',
  Paper: '#1d7a5e',
  Metal: '#475569',
  Glass: '#0d9488',
  'Organic waste': '#65a30d',
  'Electronic waste': '#d97706',
  'Mixed waste': '#64748b',
};

export const REWARD_POINTS = {
  REPORT_VERIFIED: 50,
  DRAINAGE_PREVENTION_BONUS: 25,
  HIGH_PRIORITY_BONUS: 20,
} as const;
