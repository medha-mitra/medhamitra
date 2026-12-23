/**
 * Payments with Razorpay.
 *
 *  1. The browser asks our Supabase Edge Function `razorpay-order` for an order. The server checks the
 *     price in the database (never the browser's), creates the Razorpay order with the Key Secret and
 *     saves a pending payment.
 *  2. Razorpay Checkout opens (UPI, cards, net banking, wallets). Nothing about the card or UPI ever
 *     touches our code.
 *  3. On success the browser sends Razorpay's signed reply to `razorpay-verify`, which checks the
 *     signature, confirms the amount with Razorpay, and records the purchase.
 *  4. The `razorpay-webhook` function does step 3 again from Razorpay's side, so a purchase is
 *     recorded even if the student closes the page right after paying.
 */
import type { Purchase, Test, Transaction } from '@/types';
import { db, latency } from './mock-db';
import { config } from '@/lib/config';
import { supabase } from '@/lib/supabase';
import { live } from './live/sync';
import { dbId } from './live/ids';

export interface Order {
  id: string;
  userId: string;
  test: Test;
  kind: 'test';
  amount: number;
  taxIncluded: number;
}

/** Why a payment stopped, in words for the student. `cancelled` = they closed the Razorpay window. */
export class PaymentError extends Error {
  constructor(message: string, readonly cancelled = false) { super(message); }
}

interface RazorpayReply { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RazorpayCtor = new (options: Record<string, any>) => { open(): void; on(event: string, cb: (r: any) => void): void };

let scriptLoad: Promise<RazorpayCtor> | null = null;
/** Razorpay's checkout script, loaded only when someone pays. */
function loadRazorpay(): Promise<RazorpayCtor> {
  const w = window as unknown as { Razorpay?: RazorpayCtor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  scriptLoad ??= new Promise<RazorpayCtor>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => (w.Razorpay ? resolve(w.Razorpay) : reject(new PaymentError('The payment window couldn’t load. Check your internet connection and try again.')));
    s.onerror = () => { scriptLoad = null; reject(new PaymentError('The payment window couldn’t load. Check your internet connection and try again.')); };
    document.head.appendChild(s);
  });
  return scriptLoad;
}

/** Calls one of our Edge Functions as the signed-in student; turns its errors into plain words. */
async function callFunction<T>(name: string, body: unknown): Promise<T> {
  const { data, error } = await supabase().functions.invoke(name, { body: body as Record<string, unknown> });
  if (error) {
    let message = error.message;
    try { const ctx = await (error as { context?: Response }).context?.json(); if (ctx?.error) message = ctx.error; } catch { /* no JSON body */ }
    if (/not found|404|failed to send/i.test(message)) message = 'Payments aren’t set up on the server yet. Please try again later.';
    throw new PaymentError(message);
  }
  if ((data as { error?: string })?.error) throw new PaymentError((data as { error: string }).error);
  return data as T;
}

export const paymentService = {
  /** The order summary shown before paying (the real price is checked again on the server). */
  async createOrder(userId: string, testId: string): Promise<Order> {
    await live.ready();
    const s = db.read();
    const test = s.tests.find((t) => t.id === testId);
    if (!test) throw new Error('This test is no longer available.');
    if (test.price === 0) throw new Error('This test is free. Start it from the test page.');
    if (s.users.find((u) => u.id === userId)?.privileged) throw new Error('Every test is free for your privileged login, for life. Start it from the test page.');
    const amount = test.price;
    return { id: '', userId, test, kind: 'test', amount, taxIncluded: Math.round((amount * 18) / 118 * 100) / 100 };
  },

  /** Opens Razorpay and resolves once the server has confirmed the payment and recorded the purchase. */
  async pay(order: Order): Promise<Transaction> {
    const [Razorpay, created] = await Promise.all([
      loadRazorpay(),
      callFunction<{ order_id: string; amount: number; currency: string; key_id: string; payment_id: string }>('razorpay-order', { test_id: dbId('t', order.test.id) }),
    ]);
    const me = db.read().users.find((u) => u.id === order.userId);
    const reply = await new Promise<RazorpayReply>((resolve, reject) => {
      const rzp = new Razorpay({
        key: created.key_id || config.razorpayKeyId,
        order_id: created.order_id,
        amount: created.amount,
        currency: created.currency,
        name: 'Medha Mitra',
        description: order.test.title,
        prefill: { name: me?.name ?? '', email: me?.email ?? '' },
        notes: { test: order.test.title },
        theme: { color: '#5135D9' },
        handler: (r: RazorpayReply) => resolve(r),
        modal: { ondismiss: () => reject(new PaymentError('You closed the payment window, so nothing was charged.', true)) },
      });
      rzp.on('payment.failed', (r: { error?: { description?: string } }) =>
        reject(new PaymentError(r?.error?.description ? `${r.error.description}.` : 'The payment didn’t go through.')));
      rzp.open();
    });
    const done = await callFunction<{ payment: { id: string; amount_inr: number; status: string; method: string | null; created_at: string; provider_payment_id: string } }>(
      'razorpay-verify', reply,
    );
    const p = done.payment;
    const txn: Transaction = {
      id: p.id, userId: order.userId, testId: order.test.id, amount: p.amount_inr, method: (p.method ?? 'upi') as Transaction['method'],
      status: 'success', createdAt: p.created_at, reference: p.provider_payment_id,
    };
    const purchase: Purchase = { id: `${order.userId}:${order.test.id}`, userId: order.userId, testId: order.test.id, kind: 'test', amount: p.amount_inr, createdAt: new Date().toISOString(), transactionId: p.id };
    live.purchased(txn, purchase);
    return txn;
  },

  async listTransactions(): Promise<Transaction[]> {
    await latency();
    return db.read().transactions;
  },

  async listPurchases(userId: string): Promise<(Purchase & { test?: Test })[]> {
    await latency();
    const s = db.read();
    return s.purchases.filter((p) => p.userId === userId).map((p) => ({ ...p, test: s.tests.find((t) => t.id === p.testId) }));
  },
};
