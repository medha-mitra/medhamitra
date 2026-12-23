/** A bright beach ball for the Kids quiz: six coloured panels meeting at a centre seam. */
import { cn } from '@/lib/utils';
import { BallText, type BallWords } from './cricket-ball';

const R = 30;
/** One panel between two meridians (rx = how far the meridian bulges), on the right or left. */
function gore(rxIn: number, rxOut: number, right: boolean) {
  const s = right ? 1 : 0;
  const inner = rxIn === 0 ? 'L32 2' : `A${rxIn} ${R} 0 0 ${1 - s} 32 2`;
  return `M32 2 A${rxOut} ${R} 0 0 ${s} 32 62 ${inner} Z`;
}

export function BeachBall({ size = 48, spinning = true, words, className }: { size?: number; spinning?: boolean; words?: BallWords; className?: string }) {
  const panels: [number, number, boolean, string][] = [
    [0, 15, true, '#ff4d5e'], [15, 26, true, '#ffc93c'], [26, 30, true, '#2f80ff'],
    [0, 15, false, '#16b364'], [15, 26, false, '#a855f7'], [26, 30, false, '#ff8a1f'],
  ];
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={cn('shrink-0 drop-shadow-[0_8px_12px_rgb(20_40_120/0.3)]', className)}>
      <defs>
        <radialGradient id="bb-shade" cx="0.35" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#0b1440" stopOpacity="0.35" />
        </radialGradient>
        <clipPath id="bb-clip"><circle cx="32" cy="32" r={R} /></clipPath>
      </defs>
      <g clipPath="url(#bb-clip)" className={spinning && !words ? 'ball-spin' : undefined} style={{ transformOrigin: '32px 32px' }}>
        {panels.map(([a, b, right, fill], i) => <path key={i} d={gore(a, b, right)} fill={fill} />)}
        <path d="M32 2 L32 62" stroke="#fff" strokeWidth="0.9" opacity="0.9" />
        {[15, 26].map((rx) => <g key={rx}><path d={`M32 2 A${rx} ${R} 0 0 1 32 62`} fill="none" stroke="#fff" strokeWidth="0.6" opacity="0.7" /><path d={`M32 2 A${rx} ${R} 0 0 0 32 62`} fill="none" stroke="#fff" strokeWidth="0.6" opacity="0.7" /></g>)}
      </g>
      <circle cx="32" cy="32" r={R} fill="url(#bb-shade)" />
      <ellipse cx="32" cy="4.6" rx="4.2" ry="2.2" fill="#fff" />
      <ellipse cx="32" cy="59.4" rx="4.2" ry="2.2" fill="#fff" opacity="0.9" />
      <ellipse cx="21" cy="16" rx="8" ry="4.5" fill="#fff" opacity="0.3" transform="rotate(-32 21 16)" />
      {words && <BallText words={words} leftX={17.4} rightX={46.6} edge="#1d1550" />}
      <circle cx="32" cy="32" r={R} fill="none" stroke="rgb(0 0 0 / 0.18)" strokeWidth="0.8" />
    </svg>
  );
}
