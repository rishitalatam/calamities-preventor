import type {
  AccumulationLevel,
  DrainageBlockage,
  PriorityLevel,
  WasteCategory,
  WasteReport,
} from '../types';

export interface PriorityAssessment {
  level: PriorityLevel;
  score: number;
  factors: string[];
}

/**
 * Computes an evidence-based cleanup priority from reported field observations.
 * This ranks inspection order only — it does not predict floods or weather events.
 */
export function assessCleanupPriority(input: {
  accumulation: AccumulationLevel;
  drainageBlockage: DrainageBlockage;
  nearWaterway: boolean;
  category: WasteCategory;
}): PriorityAssessment {
  let score = 0;
  const factors: string[] = [];

  if (input.drainageBlockage === 'Severe blockage') {
    score += 4;
    factors.push('Severe drainage blockage reported');
  } else if (input.drainageBlockage === 'Partial blockage') {
    score += 2;
    factors.push('Partial drainage obstruction reported');
  }

  if (input.accumulation === 'Heavy') {
    score += 3;
    factors.push('Heavy waste accumulation');
  } else if (input.accumulation === 'Moderate') {
    score += 2;
    factors.push('Moderate waste volume');
  } else {
    score += 1;
    factors.push('Light scattered waste');
  }

  if (input.nearWaterway) {
    score += 2;
    factors.push('Adjacent to drain channel or waterway');
  }

  if (input.category === 'Electronic waste') {
    score += 2;
    factors.push('Electronic waste requires hazardous handling');
  } else if (input.category === 'Plastic') {
    score += 1;
    factors.push('Lightweight plastic can migrate into storm grates');
  }

  let level: PriorityLevel = 'Low';
  if (score >= 8) level = 'Critical';
  else if (score >= 6) level = 'High';
  else if (score >= 4) level = 'Medium';

  return {level, score, factors};
}

export function getPriorityOrder(priority: PriorityLevel): number {
  switch (priority) {
    case 'Critical':
      return 4;
    case 'High':
      return 3;
    case 'Medium':
      return 2;
    default:
      return 1;
  }
}

export function getPriorityTextClass(priority: PriorityLevel): string {
  switch (priority) {
    case 'Critical':
      return 'text-[#b91c1c]';
    case 'High':
      return 'text-[#c2410c]';
    case 'Medium':
      return 'text-[#a16207]';
    default:
      return 'text-[#15803d]';
  }
}

export function getPriorityMarkerColor(priority: PriorityLevel, status: WasteReport['status']): string {
  if (status === 'Resolved') return '#059669';
  switch (priority) {
    case 'Critical':
      return '#dc2626';
    case 'High':
      return '#ea580c';
    case 'Medium':
      return '#ca8a04';
    default:
      return '#16a34a';
  }
}

export function getStatusTextClass(status: WasteReport['status']): string {
  switch (status) {
    case 'Resolved':
      return 'text-[#047857]';
    case 'Cleanup Assigned':
      return 'text-[#0f766e]';
    case 'Under Review':
      return 'text-[#b45309]';
    default:
      return 'text-[#475569]';
  }
}

export function formatWeight(kg: number, unit: 'kg' | 'lbs'): string {
  if (unit === 'lbs') {
    return `${(kg * 2.20462).toFixed(kg < 10 ? 1 : 0)} lbs`;
  }
  return `${kg.toFixed(kg % 1 === 0 ? 0 : 1)} kg`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function generateUniqueId(prefix: string, existingIds: Set<string>): string {
  const year = new Date().getFullYear();
  let candidate = '';
  let attempts = 0;
  do {
    const num = Math.floor(1000 + Math.random() * 9000);
    candidate = `${prefix}-${year}-${num}`;
    attempts += 1;
  } while (existingIds.has(candidate) && attempts < 100);
  return candidate;
}
