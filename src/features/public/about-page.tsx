import { LuBookOpenCheck, LuScale, LuIndianRupee, LuSmartphone, LuFlaskConical } from 'react-icons/lu';
import { lookup } from '@/services';
import { num } from '@/lib/utils';
import { ButtonLink, PageHeader } from '@/components/ui';
import { PageContainer } from '@/components/layout/site-layout';

const principles = () => [
  { icon: LuBookOpenCheck, title: 'Your language', text: 'Take a test in English or Telugu, and glance at a question in the other language whenever a word trips you up.', tone: 'bg-pen-50 text-pen' },
  { icon: LuScale, title: 'Respect the real exam', text: 'Question formats follow the papers students actually sit, from SSC to UPSC, with a fair one-minute-per-question timer.', tone: 'bg-ok-50 text-ok' },
  { icon: LuIndianRupee, title: 'Fair pricing', text: `Every test is open for your first ${lookup.settings().trialDays} days, and free tests stay unlimited after that. Paid tests cost ₹${lookup.settings().paidTestPrice}, once, with no subscriptions to cancel.`, tone: 'bg-marker-50 text-marker-ink' },
  { icon: LuSmartphone, title: 'Phone first', text: 'Most students prepare on a phone, between college, work and coaching. Every screen is designed for that first.', tone: 'bg-pen-50 text-pen' },
];

export function AboutPage() {
  const a = lookup.analytics();
  return (
    <>
      <PageHeader tone="dark" crumbs={[{ label: 'Home', to: '/' }, { label: 'About' }]} title="A practice hall that fits in your pocket"
        description="Medha Mitra, from GK Khazana by Siddhanthi. Khazana (खज़ाना) means treasure: a treasure chest of general knowledge. We built it for the millions of students across India who prepare for competitive exams in short bursts, wherever they are.">
        <dl className="mt-8 grid max-w-2xl grid-cols-3 gap-4">
          {[[num(a.userGrowth.at(-1)!.value), 'students'], ['10', 'categories'], ['7', 'question formats']].map(([v, l]) => (
            <div key={l} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <dd className="font-display text-[26px] font-semibold tracking-[-0.01em]">{v}</dd>
              <dt className="text-[13px] font-medium text-white/60">{l}</dt>
            </div>
          ))}
        </dl>
      </PageHeader>
      <PageContainer className="py-14 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="font-display text-[28px] font-semibold tracking-[-0.015em] sm:text-[34px]">What we believe</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-ink-3">
              Each test is short enough for a bus ride and strict enough to feel like exam day. Four principles shape every screen.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {principles().map(({ icon: I, title, text, tone }) => (
              <div key={title} className="rounded-3xl border border-line/80 bg-surface p-6 shadow-card">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}><I className="h-5 w-5" /></span>
                <h3 className="mt-4 font-display text-lg font-semibold tracking-[-0.01em]">{title}</h3>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-3">{text}</p>
              </div>
            ))}
          </div>
        </div>

      </PageContainer>
    </>
  );
}
