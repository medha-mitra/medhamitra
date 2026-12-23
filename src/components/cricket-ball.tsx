/** A red leather cricket ball with a stitched seam. Spins while `spinning` is true. */
import { cn } from '@/lib/utils';

/**
 * White words written on the ball, one block on each side of the seam.
 * `left` and `right` are lines of text; `size` is the font size in ball units (the ball is 64 wide).
 */
export interface BallWords { left: string[]; right: string[]; size?: number }

/** Writes the words on either side of a vertical seam, with a dark edge so they read on any colour. */
export function BallText({ words, leftX, rightX, edge }: { words: BallWords; leftX: number; rightX: number; edge: string }) {
  const fs = words.size ?? 5.2;
  const line = fs * 1.18;
  const block = (lines: string[], x: number) => {
    const top = 32 - ((lines.length - 1) * line) / 2;
    return lines.map((l, i) => (
      <text key={i} x={x} y={top + i * line} textAnchor="middle" dominantBaseline="central"
        fontSize={fs} fontWeight={800} fill="#fff" stroke={edge} strokeWidth={fs * 0.22} strokeLinejoin="round"
        style={{ paintOrder: 'stroke', fontFamily: 'var(--font-sans)' }}>{l}</text>
    ));
  };
  return <g aria-hidden>{block(words.left, leftX)}{block(words.right, rightX)}</g>;
}

export function CricketBall({ size = 48, spinning = true, words, className }: { size?: number; spinning?: boolean; words?: BallWords; className?: string }) {
  // With words on it, the ball can't turn (the words would go upside down): the stitches run
  // along the seam instead, so it still looks like a ball spinning towards you.
  const flow = !!words && spinning;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={cn('shrink-0 drop-shadow-[0_6px_10px_rgb(60_0_0/0.35)]', className)}>
      <defs>
        <radialGradient id="cb-leather" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#ff6b5e" />
          <stop offset="0.45" stopColor="#d7261c" />
          <stop offset="1" stopColor="#7d0d0a" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#cb-leather)" />
      <g className={spinning && !words ? 'ball-spin' : undefined} style={{ transformOrigin: '32px 32px' }}>
        <path d="M22 4.5C29 18 29 46 22 59.5" fill="none" stroke="#f6e7c8" strokeWidth="2" />
        <path d="M42 4.5C35 18 35 46 42 59.5" fill="none" stroke="#f6e7c8" strokeWidth="2" />
        <path d="M24.6 6.5C31.2 19.5 31.2 44.5 24.6 57.5" fill="none" stroke="#f6e7c8" strokeWidth="1.4" strokeDasharray="2 2.6" className={flow ? 'stitch-flow-a' : undefined} />
        <path d="M39.4 6.5C32.8 19.5 32.8 44.5 39.4 57.5" fill="none" stroke="#f6e7c8" strokeWidth="1.4" strokeDasharray="2 2.6" className={flow ? 'stitch-flow-a' : undefined} />
        <path d="M19.4 8.5C26 21 26 43 19.4 55.5" fill="none" stroke="#f6e7c8" strokeWidth="1.1" strokeDasharray="1.6 2.4" opacity="0.8" className={flow ? 'stitch-flow-b' : undefined} />
        <path d="M44.6 8.5C38 21 38 43 44.6 55.5" fill="none" stroke="#f6e7c8" strokeWidth="1.1" strokeDasharray="1.6 2.4" opacity="0.8" className={flow ? 'stitch-flow-b' : undefined} />
      </g>
      <ellipse cx="22" cy="18" rx="9" ry="5.5" fill="#fff" opacity="0.22" transform="rotate(-30 22 18)" />
      {words && <BallText words={words} leftX={11.2} rightX={52.8} edge="#5a0806" />}
      <circle cx="32" cy="32" r="30" fill="none" stroke="rgb(0 0 0 / 0.25)" strokeWidth="1" />
    </svg>
  );
}
