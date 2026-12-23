import type { ComponentType } from 'react';
import {
  LuGlobe, LuNewspaper, LuTrophy, LuMusic, LuLandmark, LuMap, LuAtom, LuScale, LuVote, LuClapperboard, LuPuzzle, LuSigma, LuTarget, LuBookOpen, LuPalette, LuBanknote, LuCpu, LuShuffle,
} from 'react-icons/lu';
import type { CategoryIcon, Level } from '@/types';
import { cn, difficultyLabel } from '@/lib/utils';
import { Link } from '@/app/router';

export const categoryIcons: Record<CategoryIcon, ComponentType<{ className?: string; strokeWidth?: number }>> = {
  globe: LuGlobe, newspaper: LuNewspaper, trophy: LuTrophy, music: LuMusic, landmark: LuLandmark, map: LuMap, atom: LuAtom,
  scale: LuScale, vote: LuVote, clapper: LuClapperboard, puzzle: LuPuzzle, sigma: LuSigma, target: LuTarget, book: LuBookOpen,
  palette: LuPalette, banknote: LuBanknote, cpu: LuCpu, shuffle: LuShuffle,
};

/**
 * Category colours come from a deliberately small palette: primary purple, bright
 * violet and royal blue, rotating through the categories so the site stays colourful
 * without turning into a rainbow.
 */
const tones = {
  blue: { tile: 'bg-pen-50 text-pen', solid: 'var(--color-pen-ink)' },
  gold: { tile: 'bg-violet-50 text-violet', solid: 'var(--color-violet)' },
  teal: { tile: 'bg-teal-50 text-teal', solid: 'var(--color-teal)' },
};
export const iconTone: Record<CategoryIcon, { tile: string; solid: string }> = {
  globe: tones.blue, landmark: tones.gold, trophy: tones.teal, palette: tones.blue, atom: tones.gold, scale: tones.teal,
  newspaper: tones.blue, banknote: tones.gold, cpu: tones.teal, shuffle: tones.blue,
  music: tones.gold, map: tones.teal, vote: tones.blue, clapper: tones.gold, puzzle: tones.teal, sigma: tones.blue, target: tones.gold, book: tones.teal,
};

/**
 * The mark: a lotus opening on an open book (knowledge that blooms), in the brand purples
 * on a lavender disc, with a gold book. Indian in feel, simple enough for a 16-pixel favicon.
 */
export function LotusMark({ size = 34, className, onDark = false }: { size?: number; className?: string; onDark?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={cn('shrink-0', className)}>
      <circle cx="32" cy="32" r="32" fill={onDark ? '#ffffff' : '#EDE9FF'} />
      <g transform="translate(0 2)">
        <path d="M32 11C22.4 22.2 22.4 39.8 32 49.4C41.6 39.8 41.6 22.2 32 11Z" fill="#5135D9" />
        <path d="M14.4 22C9.6 34.8 16 46 30.4 49.2C27.2 38 24 28.4 14.4 22Z" fill="#7A5CF0" />
        <path d="M49.6 22C54.4 34.8 48 46 33.6 49.2C36.8 38 40 28.4 49.6 22Z" fill="#7A5CF0" />
        <path d="M3.2 34.8C4.8 44.4 14.4 50.8 28.8 50.8C20.8 44.4 12.8 39.6 3.2 34.8Z" fill="#A48BFF" />
        <path d="M60.8 34.8C59.2 44.4 49.6 50.8 35.2 50.8C43.2 44.4 51.2 39.6 60.8 34.8Z" fill="#A48BFF" />
        <path d="M9.6 54Q20.8 49.2 32 54Q43.2 49.2 54.4 54L54.4 58.8Q43.2 54 32 58.8Q20.8 54 9.6 58.8Z" fill="#F6C76B" />
        <path d="M32 54L32 58.8" stroke="#C9952F" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

/**
 * Logo: the lotus mark beside the name written on a card (like a shop's name board).
 * Light pages: purple card, gold letters. Dark bands (footer, admin sidebar): gold card, deep purple letters.
 */
export function Logo({ to = '/', dark = false, suffix, stacked = false }: { to?: string; dark?: boolean; suffix?: string; stacked?: boolean }) {
  return (
    <Link to={to} className="group inline-flex shrink-0 items-center gap-2 whitespace-nowrap min-[400px]:gap-2.5 lg:max-xl:gap-1.5" aria-label="Medha Mitra (from GK Khazana by Siddhanthi) home">
      <LotusMark onDark={dark} className="h-8 w-8 transition-transform duration-300 group-hover:-rotate-6 min-[400px]:h-[38px] min-[400px]:w-[38px] lg:max-xl:h-8 lg:max-xl:w-8" />
      <span className="flex flex-col items-start leading-none">
        <span className={cn('name-card rounded-[7px] px-2 pb-[3px] pt-[2px] font-display text-[16px] font-semibold italic tracking-[-0.01em] min-[400px]:px-2.5 min-[400px]:text-[19px] lg:max-xl:px-2 lg:max-xl:text-[16px]',
          dark ? 'name-card-gold' : 'name-card-purple')}>
          Medha Mitra
        </span>
        <span className={cn('mt-[4px] text-[9px] font-semibold leading-[1.2] tracking-[0.01em] min-[400px]:text-[10.5px] xl:text-[11px]', dark ? 'text-white/70' : 'text-ink-3')}>from GK Khazana <span className={stacked ? 'block' : 'block xl:inline'}>by Siddhanthi</span></span>
      </span>
      {suffix && <span className={cn('ml-0.5 rounded-[5px] px-1.5 py-0.5 text-[11px] font-medium', dark ? 'bg-white/10 text-white/80' : 'bg-sunken text-ink-3')}>{suffix}</span>}
    </Link>
  );
}

export function CategoryGlyph({ icon, className, size = 'md' }: { icon: CategoryIcon; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const I = categoryIcons[icon] ?? LuBookOpen;
  const box = { sm: 'h-7 w-7 rounded-lg', md: 'h-10 w-10 rounded-xl', lg: 'h-12 w-12 rounded-2xl' }[size];
  const ic = { sm: 'h-3.5 w-3.5', md: 'h-[19px] w-[19px]', lg: 'h-[22px] w-[22px]' }[size];
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center', iconTone[icon]?.tile ?? iconTone.book.tile, box, className)}>
      <I className={ic} strokeWidth={2} />
    </span>
  );
}

/** Difficulty shown as one to three filled answer bubbles. */
export function DifficultyMeter({ level, showLabel = true }: { level: Level; showLabel?: boolean }) {
  if (level === 'general') return showLabel ? <span className="text-ink-3">General level</span> : null;
  const n = { easy: 1, medium: 2, hard: 3 }[level];
  return (
    <span className="inline-flex items-center gap-1.5" title={`${difficultyLabel[level]} difficulty`}>
      <span className="inline-flex gap-[3px]" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn('h-[9px] w-[9px] rounded-full border-[1.5px]', i < n ? (level === 'easy' ? 'border-ok bg-ok' : level === 'medium' ? 'border-marker bg-marker' : 'border-wrong bg-wrong') : 'border-line-strong')} />
        ))}
      </span>
      {showLabel && <span>{difficultyLabel[level]}</span>}
      {!showLabel && <span className="sr-only">{difficultyLabel[level]}</span>}
    </span>
  );
}
