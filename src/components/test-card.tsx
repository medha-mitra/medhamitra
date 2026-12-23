import { LuClock, LuListChecks, LuStar, LuUsers, LuCircleCheck, LuCrown, LuRotateCcw } from 'react-icons/lu';
import type { Category, Test } from '@/types';
import { Link } from '@/app/router';
import { cn, compact, inr, testMinutes } from '@/lib/utils';
import { sectionLabel } from '@/lib/sections';
import { Badge, Button } from '@/components/ui';
import { CategoryGlyph, DifficultyMeter, iconTone } from '@/components/brand';
import { useStartTest } from '@/features/examination/start-test';
import { lookup, resultService } from '@/services';
import { useSession } from '@/hooks';
import { useT } from '@/lib/i18n';

export function PriceTag({ price, owned }: { price: number; owned?: boolean }) {
  const { user } = useSession();
  // Privileged logins: every test is free for life, so never show a price.
  if (user?.privileged && price > 0) return <Badge tone="right"><LuCircleCheck className="h-3 w-3" />Free for you</Badge>;
  if (owned) return <Badge tone="right"><LuCircleCheck className="h-3 w-3" />Purchased</Badge>;
  return price === 0 ? <Badge tone="right">Free</Badge> : <Badge tone="marker">{inr(price)}</Badge>;
}

const isNew = (t: Test) => Date.now() - new Date(t.createdAt).getTime() < 21 * 86_400_000;

/** "Attempted 2 times · last 72%" with a link to the latest result. */
export function AttemptLine({ testId, className }: { testId: string; className?: string }) {
  const { user } = useSession();
  const sum = resultService.attemptSummary(user?.id, testId);
  if (!user || user.role !== 'student') return null;
  if (!sum.count) return <p className={cn('text-[12.5px] text-ink-3', className)}>Not attempted yet</p>;
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 text-[12.5px] text-ink-2', className)}>
      <span className="inline-flex items-center gap-1 font-semibold"><LuRotateCcw className="h-3.5 w-3.5 text-ink-4" />Attempted {sum.count} {sum.count === 1 ? 'time' : 'times'}</span>
      {sum.last && (
        <Link to={`/results/${sum.last.attemptId}`} className="relative z-10 rounded font-medium text-pen hover:underline">
          Last result {sum.last.percentage}%
        </Link>
      )}
    </p>
  );
}

export function TestCard({ test, category, owned: ownedProp, className, variant = 'default' }: {
  test: Test; category?: Category; owned?: boolean; className?: string; variant?: 'default' | 'compact';
}) {
  const start = useStartTest();
  const { user } = useSession();
  const tone = category ? iconTone[category.icon] : iconTone.book;
  const check = resultService.checkStart(user?.id ?? null, test.id);
  const owned = ownedProp ?? (check.ok && check.via === 'purchased');
  const count = resultService.attemptSummary(user?.id, test.id).count;
  const section = lookup.section(test);
  const label = sectionLabel(section);
  const premium = test.kind === 'premium';
  const lang = lookup.testLanguage(test);
  const t = useT();
  const cta = !check.ok && check.reason === 'needs-purchase' ? `Buy for ${inr(test.price)}` : t(count ? 'Retake' : 'Start test');
  return (
    <article className={cn('light-scope card-glow group relative flex flex-col rounded-2xl border bg-surface',
      premium ? 'card-cream border-marker/60' : 'card-lavender border-line', className)}>
      {premium && <div aria-hidden className="h-1.5 rounded-t-2xl bg-[repeating-linear-gradient(135deg,#e3a008_0_10px,#f0c14b_10px_20px)]" />}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {premium ? <span className="flex h-7 w-7 items-center justify-center rounded-md bg-marker-50 text-marker-ink"><LuCrown className="h-4 w-4" /></span>
              : category && <CategoryGlyph icon={category.icon} size="sm" />}
            <span className="truncate text-[13px] font-semibold" style={{ color: premium ? 'var(--color-marker-ink)' : tone.solid }}>
              {premium ? 'Premium Preparation Mock' : category?.name ?? 'General'}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {lang !== 'en' && <Badge tone="marker">{lang === 'te' ? 'Telugu' : 'English + Telugu'}</Badge>}
            {!premium && test.featured && <Badge tone="outline">Featured</Badge>}
            {!premium && !test.featured && isNew(test) && <Badge tone="pen">New</Badge>}
            <PriceTag price={test.price} owned={owned} />
          </div>
        </div>

        <h3 className="mt-3 font-display text-[20px] font-semibold leading-snug tracking-[-0.01em] text-ink">
          <Link to={`/tests/${test.id}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl group-hover:text-pen focus-visible:underline">{test.title}</Link>
        </h3>
        {label && <p className="mt-1 text-[12.5px] font-medium text-ink-3">{label}</p>}
        {variant === 'default' && <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-ink-3">{test.description}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] text-ink-2">
          <span className="inline-flex items-center gap-1.5"><LuListChecks className="h-4 w-4 text-ink-4" />{test.questionIds.length} {t('questions')}</span>
          <span className="inline-flex items-center gap-1.5"><LuClock className="h-4 w-4 text-ink-4" />{testMinutes(test)} {t('min')}</span>
          {section.difficulty !== 'general' && <DifficultyMeter level={section.difficulty} />}
        </div>
        <AttemptLine testId={test.id} className="mt-3" />

        <div className="min-h-5 flex-1" />
        <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex items-center gap-3 text-[12.5px] font-medium text-ink-3">
            <span className="inline-flex items-center gap-1"><LuUsers className="h-3.5 w-3.5" />{compact(test.attempts)}</span>
            {test.rating > 0 && <span className="inline-flex items-center gap-1"><LuStar className="h-3.5 w-3.5 fill-marker text-marker" />{test.rating.toFixed(1)}</span>}
          </div>
          <Button size="sm" variant={!check.ok && check.reason === 'needs-purchase' ? 'secondary' : 'primary'} className="relative z-10" onClick={() => start(test.id)}>
            {cta}
          </Button>
        </div>
      </div>
    </article>
  );
}
