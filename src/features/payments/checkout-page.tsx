import { useState } from 'react';
import { LuArrowLeft, LuCircleCheck, LuCircleX, LuCreditCard, LuLandmark, LuSmartphone, LuWallet, LuShieldCheck, LuCheck, LuLock, LuReceipt, LuZap } from 'react-icons/lu';
import type { Transaction } from '@/types';
import { back, navigate } from '@/app/router';
import { useQuery, useSession } from '@/hooks';
import { lookup, paymentService, type Order } from '@/services';
import { PaymentError } from '@/services/mock-payment-service';
import { cn, formatDateTime, inr } from '@/lib/utils';
import { Badge, Button, ButtonLink, Card, EmptyState, Skeleton, Spinner } from '@/components/ui';
import { CategoryGlyph, Logo } from '@/components/brand';
import { useStartTest } from '@/features/examination/start-test';

/** What Razorpay's window offers (shown so students know before they pay). */
const methods: { id: string; label: string; text: string; icon: typeof LuSmartphone }[] = [
  { id: 'upi', label: 'UPI', text: 'Google Pay, PhonePe, Paytm or any UPI app', icon: LuSmartphone },
  { id: 'card', label: 'Debit or credit card', text: 'Visa, Mastercard, RuPay', icon: LuCreditCard },
  { id: 'netbanking', label: 'Net banking', text: 'All major Indian banks', icon: LuLandmark },
  { id: 'wallet', label: 'Wallet', text: 'Paytm, Amazon Pay, Mobikwik', icon: LuWallet },
];

type Phase = 'review' | 'processing' | 'success' | 'failure';

export function CheckoutPage({ testId }: { testId: string }) {
  const { user } = useSession();
  const { data: order, loading, error } = useQuery(() => paymentService.createOrder(user!.id, testId), [testId]);
  const [phase, setPhase] = useState<Phase>('review');
  const [txn, setTxn] = useState<Transaction | null>(null);
  const [failReason, setFailReason] = useState('');
  const [note, setNote] = useState('');

  const pay = async () => {
    if (!order) return;
    setPhase('processing'); setNote('');
    try { setTxn(await paymentService.pay(order)); setPhase('success'); }
    catch (e) {
      // Closing Razorpay's window isn't a failure: back to the summary with a short note.
      if (e instanceof PaymentError && e.cancelled) { setNote(e.message); setPhase('review'); return; }
      setFailReason((e as Error).message); setPhase('failure');
    }
  };

  const alreadyOwned = !!order && lookup.ownedTestIds(user?.id).has(testId) && phase === 'review';

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-3"><LuShieldCheck className="h-4 w-4" />Checkout</span>
        </div>
      </header>

      {order && !alreadyOwned && <CheckoutSteps phase={phase} />}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {loading ? <Skeleton className="h-96 w-full" /> : error || !order ? (
          <EmptyState title="This order couldn’t be created" description={error?.message ?? 'The test may no longer be available.'} action={<ButtonLink to="/explore">Explore tests</ButtonLink>} />
        ) : alreadyOwned ? (
          <EmptyState icon={<LuCircleCheck className="h-5 w-5 text-ok" />} title="You already own this test" description="There’s nothing to pay. Start whenever you’re ready."
            action={<ButtonLink to={`/tests/${testId}`}>Go to test</ButtonLink>} />
        ) : phase === 'processing' ? <Processing order={order} />
          : phase === 'success' && txn ? <Success order={order} txn={txn} />
          : phase === 'failure' ? <Failure reason={failReason} onRetry={() => setPhase('review')} />
          : (
          <>
            <button onClick={() => back(`/tests/${testId}`)} className="inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"><LuArrowLeft className="h-4 w-4" />Back</button>
            <h1 className="mt-4 font-display text-[30px] font-semibold tracking-[-0.015em] sm:text-[36px]">Complete your purchase</h1>
            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
              <section aria-labelledby="pm-h">
                <h2 id="pm-h" className="font-display text-lg font-semibold">How you can pay</h2>
                <p className="mt-1 text-[14px] text-ink-3">Pressing Pay opens Razorpay’s secure window, where you choose any of these. Medha Mitra never sees your card or UPI details.</p>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {methods.map((m) => {
                    const I = m.icon;
                    return (
                      <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-pen-50 text-pen"><I className="h-5 w-5" /></span>
                        <span className="min-w-0 flex-1"><span className="block font-medium text-ink">{m.label}</span><span className="block text-[13px] text-ink-3">{m.text}</span></span>
                      </li>
                    );
                  })}
                </ul>
                {note && <p role="status" className="mt-5 rounded-lg border border-line bg-sunken px-3 py-2.5 text-[14px] text-ink-2">{note}</p>}
              </section>

              <aside>
                <Card className="p-5 sm:p-6 lg:sticky lg:top-6">
                  <h2 className="font-display text-lg font-semibold">Order summary</h2>
                  <div className="mt-4 flex gap-3">
                    {lookup.category(order.test.categoryId) && <CategoryGlyph icon={lookup.category(order.test.categoryId)!.icon} />}
                    <div className="min-w-0">
                      <p className="font-medium leading-snug text-ink">{order.test.title}</p>
                      <p className="mt-0.5 text-[13px] text-ink-3">{order.test.kind === 'premium' ? 'Premium Preparation Mock, unlimited attempts' : 'Full test access, unlimited attempts'}</p>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-1.5 text-[13px] text-ink-2">
                    {['Retake as often as you like', 'Your answers beside the correct ones', 'English and Telugu, where available'].map((x) => (
                      <li key={x} className="flex items-center gap-2"><LuCircleCheck className="h-4 w-4 text-ok" />{x}</li>
                    ))}
                  </ul>
                  <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
                    <div className="flex justify-between text-ink-3"><dt>Price</dt><dd className="tabular">{inr(order.amount - order.taxIncluded)}</dd></div>
                    <div className="flex justify-between text-ink-3"><dt>GST (18%, included)</dt><dd className="tabular">{inr(order.taxIncluded)}</dd></div>
                    <div className="flex justify-between border-t border-line pt-3 text-base font-semibold text-ink"><dt>Total</dt><dd className="tabular">{inr(order.amount)}</dd></div>
                  </dl>
                  <Button block size="lg" variant="brand" className="mt-5" onClick={pay}>Pay {inr(order.amount)}</Button>
                  <p className="mt-3 text-center text-[12px] leading-relaxed text-ink-4">Paid tests cost ₹{lookup.settings().paidTestPrice} and the Premium Preparation Mock ₹{lookup.settings().premiumMockPrice}. Prices include GST.</p>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center text-[11.5px] font-semibold text-ink-3">
                    <span className="flex flex-col items-center gap-1"><LuLock className="h-4 w-4 text-ok" />Secure checkout</span>
                    <span className="flex flex-col items-center gap-1"><LuReceipt className="h-4 w-4 text-ok" />GST included</span>
                    <span className="flex flex-col items-center gap-1"><LuZap className="h-4 w-4 text-ok" />Instant access</span>
                  </div>
                </Card>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function CheckoutSteps({ phase }: { phase: Phase }) {
  const idx = phase === 'review' ? 0 : phase === 'processing' ? 1 : 2;
  const steps = ['Review order', 'Payment', phase === 'failure' ? 'Not completed' : 'Confirmation'];
  return (
    <div className="border-b border-line bg-surface">
      <ol className="mx-auto flex max-w-5xl items-center gap-2 overflow-x-auto px-4 py-3.5 no-scrollbar sm:px-6" aria-label="Checkout progress">
        {steps.map((st, i) => {
          const done = i < idx; const current = i === idx;
          return (
            <li key={st} className="flex shrink-0 items-center gap-2" aria-current={current ? 'step' : undefined}>
              <span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold',
                done ? 'bg-ok text-white' : current ? (phase === 'failure' && i === 2 ? 'bg-wrong text-white' : 'bg-brand text-white') : 'bg-sunken text-ink-3')}>
                {done ? <LuCheck className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn('text-[13.5px] font-semibold', current ? 'text-ink' : 'text-ink-3')}>{st}</span>
              {i < steps.length - 1 && <span className="mx-2 h-px w-8 bg-line-strong sm:w-16" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Processing({ order }: { order: Order }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center" role="status">
      <Spinner className="mx-auto h-10 w-10 text-pen" />
      <h1 className="mt-6 font-display text-2xl font-semibold">Complete the payment in the Razorpay window</h1>
      <p className="mt-2 text-ink-3">Paying {inr(order.amount)} for {order.test.title}. Don’t close this page until it says the payment is confirmed.</p>
      <div className="mx-auto mt-8 h-1 w-48 overflow-hidden rounded-full bg-sunken"><div className="skeleton h-full w-full bg-pen/30" /></div>
    </div>
  );
}

function Success({ order, txn }: { order: Order; txn: Transaction }) {
  const start = useStartTest();
  return (
    <div className="mx-auto max-w-lg py-10 text-center">
      <span className="mx-auto flex h-16 w-16 animate-fill items-center justify-center rounded-full bg-ok text-white"><LuCircleCheck className="h-8 w-8" /></span>
      <h1 className="mt-6 font-display text-[30px] font-semibold tracking-[-0.01em]">Payment successful</h1>
      <p className="mt-2 text-ink-3">{`${order.test.title} is now yours.`}</p>
      <Card className="mt-8 p-5 text-left text-sm">
        <dl className="space-y-2">
          <div className="flex justify-between gap-4"><dt className="text-ink-3">Amount</dt><dd className="font-medium tabular">{inr(txn.amount)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-ink-3">Reference</dt><dd className="truncate font-mono text-[13px]">{txn.reference}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-ink-3">Date</dt><dd>{formatDateTime(txn.createdAt)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-ink-3">Status</dt><dd><Badge tone="right">Paid</Badge></dd></div>
        </dl>
      </Card>
      <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button size="lg" onClick={() => start(order.test.id)}>Start test now</Button>
        <ButtonLink to="/dashboard" size="lg" variant="secondary">Go to dashboard</ButtonLink>
      </div>
    </div>
  );
}

function Failure({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-10 text-center">
      <span className="mx-auto flex h-16 w-16 animate-fill items-center justify-center rounded-full bg-wrong text-white"><LuCircleX className="h-8 w-8" /></span>
      <h1 className="mt-6 font-display text-[30px] font-semibold tracking-[-0.01em]">Payment didn’t go through</h1>
      <p className="mt-2 text-ink-3">{reason} If money left your account, it is refunded automatically by your bank, or the test unlocks within a few minutes once Razorpay confirms it.</p>
      <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button size="lg" onClick={onRetry}>Try again</Button>
        <ButtonLink to="/explore" size="lg" variant="secondary">Back to tests</ButtonLink>
      </div>
    </div>
  );
}
