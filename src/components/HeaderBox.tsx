import type {ComponentType, ReactNode} from 'react';

export type HeaderAccent =
  | 'forest'
  | 'teal'
  | 'amber'
  | 'sky'
  | 'indigo'
  | 'lime'
  | 'gold'
  | 'emerald'
  | 'sage'
  | 'crimson';

interface AccentTheme {
  box: string;
  glow: string;
  iconTile: string;
  eyebrow: string;
  subtitle: string;
  sectionBar: string;
  sectionIcon: string;
  sectionTitle: string;
  sectionSubtitle: string;
  miniBox: string;
  topChip: string;
}

export const HEADER_THEMES: Record<HeaderAccent, AccentTheme> = {
  forest: {
    box: 'bg-gradient-to-r from-[#072b20] via-[#0b3f2f] to-[#115943] border-[#1b6e55]/60 text-white shadow-[0_14px_34px_-16px_rgba(6,44,32,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]',
    glow: 'from-[#34d399]/22 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#6ee7b7]',
    eyebrow: 'text-[#86efac]',
    subtitle: 'text-[#d4ece2]',
    sectionBar: 'bg-gradient-to-r from-[#e7f6ee] via-[#f1faf5] to-[#f8fcfa] border-b border-[#cde7da]',
    sectionIcon: 'bg-[#d1fae5] text-[#047857]',
    sectionTitle: 'text-[#064e3b]',
    sectionSubtitle: 'text-[#3f6659]',
    miniBox: 'bg-[#ecf8f2] border border-[#cbe8d9] text-[#065f46]',
    topChip: 'bg-[#ecfdf5] text-[#047857] border border-[#bbf0d6]',
  },
  teal: {
    box: 'bg-gradient-to-r from-[#062d30] via-[#0b4649] to-[#0f6466] border-[#1b7a7c]/60 text-white shadow-[0_14px_34px_-16px_rgba(7,52,55,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]',
    glow: 'from-[#2dd4bf]/22 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#5eead4]',
    eyebrow: 'text-[#99f6e4]',
    subtitle: 'text-[#d2eceb]',
    sectionBar: 'bg-gradient-to-r from-[#e4f7f5] via-[#effafa] to-[#f7fcfc] border-b border-[#c5e8e6]',
    sectionIcon: 'bg-[#ccfbf1] text-[#0f766e]',
    sectionTitle: 'text-[#115e59]',
    sectionSubtitle: 'text-[#3d6866]',
    miniBox: 'bg-[#eaf8f7] border border-[#c3e6e4] text-[#0f766e]',
    topChip: 'bg-[#f0fdfa] text-[#0f766e] border border-[#b7ece5]',
  },
  amber: {
    box: 'bg-gradient-to-r from-[#3f2407] via-[#5e360b] to-[#824d10] border-[#a5651c]/55 text-white shadow-[0_14px_34px_-16px_rgba(63,36,7,0.52),inset_0_1px_0_rgba(255,255,255,0.18)]',
    glow: 'from-[#fbbf24]/22 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#fcd34d]',
    eyebrow: 'text-[#fde68a]',
    subtitle: 'text-[#f3e4cd]',
    sectionBar: 'bg-gradient-to-r from-[#fef4df] via-[#fff9eb] to-[#fffdf7] border-b border-[#f0ddb3]',
    sectionIcon: 'bg-[#fef3c7] text-[#b45309]',
    sectionTitle: 'text-[#78350f]',
    sectionSubtitle: 'text-[#755a36]',
    miniBox: 'bg-[#fef6e4] border border-[#efd9aa] text-[#92400e]',
    topChip: 'bg-[#fffbeb] text-[#b45309] border border-[#f8df9b]',
  },
  sky: {
    box: 'bg-gradient-to-r from-[#0a2b3a] via-[#0e4257] to-[#145e78] border-[#257a99]/55 text-white shadow-[0_14px_34px_-16px_rgba(10,43,58,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]',
    glow: 'from-[#38bdf8]/22 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#7dd3fc]',
    eyebrow: 'text-[#bae6fd]',
    subtitle: 'text-[#d3e8f1]',
    sectionBar: 'bg-gradient-to-r from-[#e5f3fb] via-[#f0f8fd] to-[#f8fcff] border-b border-[#c5e0f0]',
    sectionIcon: 'bg-[#e0f2fe] text-[#0369a1]',
    sectionTitle: 'text-[#0c4a6e]',
    sectionSubtitle: 'text-[#3c6278]',
    miniBox: 'bg-[#ebf6fc] border border-[#c6e1f1] text-[#0369a1]',
    topChip: 'bg-[#f0f9ff] text-[#0369a1] border border-[#bde3fa]',
  },
  indigo: {
    box: 'bg-gradient-to-r from-[#1b2436] via-[#263552] to-[#324a70] border-[#486492]/55 text-white shadow-[0_14px_34px_-16px_rgba(27,36,54,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]',
    glow: 'from-[#818cf8]/22 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#a5b4fc]',
    eyebrow: 'text-[#c7d2fe]',
    subtitle: 'text-[#d6dfee]',
    sectionBar: 'bg-gradient-to-r from-[#e9eef8] via-[#f2f5fb] to-[#f9fafd] border-b border-[#cbd6ea]',
    sectionIcon: 'bg-[#e0e7ff] text-[#3730a3]',
    sectionTitle: 'text-[#1e2d4d]',
    sectionSubtitle: 'text-[#4c5b7a]',
    miniBox: 'bg-[#eef2fa] border border-[#ced7e9] text-[#312e81]',
    topChip: 'bg-[#eef2ff] text-[#3730a3] border border-[#cdd5fb]',
  },
  lime: {
    box: 'bg-gradient-to-r from-[#173612] via-[#23501b] to-[#316d25] border-[#468b38]/55 text-white shadow-[0_14px_34px_-16px_rgba(23,54,18,0.52),inset_0_1px_0_rgba(255,255,255,0.16)]',
    glow: 'from-[#a3e635]/20 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#bef264]',
    eyebrow: 'text-[#d9f99d]',
    subtitle: 'text-[#dbeed5]',
    sectionBar: 'bg-gradient-to-r from-[#edf7e2] via-[#f4fbf0] to-[#fafdf7] border-b border-[#d0e6bb]',
    sectionIcon: 'bg-[#ecfccb] text-[#3f6212]',
    sectionTitle: 'text-[#365314]',
    sectionSubtitle: 'text-[#4f6834]',
    miniBox: 'bg-[#f1f9e8] border border-[#d4e8bf] text-[#3f6212]',
    topChip: 'bg-[#f7fee7] text-[#3f6212] border border-[#d2f0a5]',
  },
  gold: {
    box: 'bg-gradient-to-r from-[#3a2a07] via-[#59400c] to-[#7a5812] border-[#a07620]/55 text-white shadow-[0_14px_34px_-16px_rgba(58,42,7,0.52),inset_0_1px_0_rgba(255,255,255,0.18)]',
    glow: 'from-[#facc15]/22 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#fde047]',
    eyebrow: 'text-[#fef08a]',
    subtitle: 'text-[#f2e8cd]',
    sectionBar: 'bg-gradient-to-r from-[#fcf5dc] via-[#fef9e8] to-[#fffdf5] border-b border-[#ece0b0]',
    sectionIcon: 'bg-[#fef9c3] text-[#a16207]',
    sectionTitle: 'text-[#713f12]',
    sectionSubtitle: 'text-[#715f31]',
    miniBox: 'bg-[#fdf6df] border border-[#ebe0b3] text-[#854d0e]',
    topChip: 'bg-[#fefce8] text-[#a16207] border border-[#f5e396]',
  },
  emerald: {
    box: 'bg-gradient-to-r from-[#063029] via-[#094a3f] to-[#0d6756] border-[#1d8571]/55 text-white shadow-[0_14px_34px_-16px_rgba(6,48,41,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]',
    glow: 'from-[#34d399]/24 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#6ee7b7]',
    eyebrow: 'text-[#a7f3d0]',
    subtitle: 'text-[#d2ece6]',
    sectionBar: 'bg-gradient-to-r from-[#e3f6f0] via-[#eefaf6] to-[#f7fcfb] border-b border-[#c3e6db]',
    sectionIcon: 'bg-[#d1fae5] text-[#047857]',
    sectionTitle: 'text-[#065f46]',
    sectionSubtitle: 'text-[#396559]',
    miniBox: 'bg-[#e8f7f2] border border-[#c5e8dc] text-[#047857]',
    topChip: 'bg-[#ecfdf5] text-[#047857] border border-[#b5ebd4]',
  },
  sage: {
    box: 'bg-gradient-to-r from-[#192b26] via-[#243f37] to-[#32574c] border-[#487366]/55 text-white shadow-[0_14px_34px_-16px_rgba(25,43,38,0.52),inset_0_1px_0_rgba(255,255,255,0.15)]',
    glow: 'from-[#6ee7b7]/18 via-transparent to-transparent',
    iconTile: 'bg-white/12 border border-white/20 text-[#99e8c8]',
    eyebrow: 'text-[#bbf0d8]',
    subtitle: 'text-[#d5e6df]',
    sectionBar: 'bg-gradient-to-r from-[#e8f1ed] via-[#f1f6f4] to-[#f8fbfa] border-b border-[#ccdcd5]',
    sectionIcon: 'bg-[#dbeae3] text-[#285042]',
    sectionTitle: 'text-[#1c382f]',
    sectionSubtitle: 'text-[#4d695f]',
    miniBox: 'bg-[#edf4f1] border border-[#cddcd5] text-[#25493d]',
    topChip: 'bg-[#f1f6f4] text-[#285042] border border-[#cbdbd4]',
  },
  crimson: {
    box: 'bg-gradient-to-r from-[#451313] via-[#661c1c] to-[#872626] border-[#ad3b3b]/55 text-white shadow-[0_14px_34px_-16px_rgba(69,19,19,0.52),inset_0_1px_0_rgba(255,255,255,0.16)]',
    glow: 'from-[#f87171]/22 via-transparent to-transparent',
    iconTile: 'bg-white/14 border border-white/22 text-[#fca5a5]',
    eyebrow: 'text-[#fecaca]',
    subtitle: 'text-[#f3d7d7]',
    sectionBar: 'bg-gradient-to-r from-[#feecec] via-[#fef4f4] to-[#fff9f9] border-b border-[#f3cccc]',
    sectionIcon: 'bg-[#fee2e2] text-[#b91c1c]',
    sectionTitle: 'text-[#7f1d1d]',
    sectionSubtitle: 'text-[#7d4949]',
    miniBox: 'bg-[#fef0f0] border border-[#f2cfcf] text-[#991b1b]',
    topChip: 'bg-[#fef2f2] text-[#b91c1c] border border-[#f7c8c8]',
  },
};

interface PageHeaderBoxProps {
  accent: HeaderAccent;
  icon: ComponentType<{className?: string; strokeWidth?: number}>;
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  right?: ReactNode;
}

export function PageHeaderBox({
  accent,
  icon: Icon,
  eyebrow,
  title,
  subtitle,
  right,
}: PageHeaderBoxProps) {
  const theme = HEADER_THEMES[accent];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border px-5 py-5 sm:px-7 sm:py-6 ${theme.box}`}
    >
      {/* Subtle geometric dot mesh & radial accent glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 ecoshield-header-mesh"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-gradient-radial ${theme.glow} opacity-90 blur-2xl`}
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <span
            className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 backdrop-blur-sm ${theme.iconTile}`}
          >
            <Icon className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.9} />
          </span>

          <div className="min-w-0">
            {eyebrow && (
              <p className={`text-xs font-semibold tracking-wide mb-1 ${theme.eyebrow}`}>
                {eyebrow}
              </p>
            )}
            <h2 className="font-display text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-white leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className={`text-sm mt-1.5 max-w-2xl leading-relaxed ${theme.subtitle}`}>
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {right && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{right}</div>}
      </div>
    </div>
  );
}

interface SectionHeaderBoxProps {
  accent: HeaderAccent;
  icon?: ComponentType<{className?: string; strokeWidth?: number}>;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  standalone?: boolean;
}

export function SectionHeaderBox({
  accent,
  icon: Icon,
  title,
  subtitle,
  right,
  standalone = false,
}: SectionHeaderBoxProps) {
  const theme = HEADER_THEMES[accent];

  return (
    <div
      className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] ${theme.sectionBar} ${
        standalone ? 'rounded-xl border border-b' : ''
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon && (
          <span
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${theme.sectionIcon}`}
          >
            <Icon className="w-4 h-4" strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0">
          <h3 className={`font-display text-sm sm:text-[15px] font-semibold leading-snug ${theme.sectionTitle}`}>
            {title}
          </h3>
          {subtitle && (
            <p className={`text-xs mt-0.5 leading-snug ${theme.sectionSubtitle}`}>{subtitle}</p>
          )}
        </div>
      </div>
      {right && <div className="flex items-center gap-3 shrink-0">{right}</div>}
    </div>
  );
}

interface MiniHeaderBoxProps {
  accent: HeaderAccent;
  title: string;
  className?: string;
}

export function MiniHeaderBox({accent, title, className = ''}: MiniHeaderBoxProps) {
  const theme = HEADER_THEMES[accent];
  return (
    <h4
      className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold leading-none backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] ${theme.miniBox} ${className}`}
    >
      {title}
    </h4>
  );
}
