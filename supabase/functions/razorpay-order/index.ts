// Medha Mitra — Razorpay step 1: create the order for a paid test.
// Deploy as an Edge Function named "razorpay-order" (Verify JWT: OFF — this code checks the log-in itself).
// Secrets it needs (Edge Functions > Secrets): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k) ?? '';
/** The project's secret key (new style), or the legacy service_role key. Never leaves the server. */
function serverKey() { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); if (k.default) return k.default as string; } catch { /* legacy */ } return env('SUPABASE_SERVICE_ROLE_KEY'); }
function publicKey() { try { const k = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}'); if (k.default) return k.default as string; } catch { /* legacy */ } return env('SUPABASE_ANON_KEY'); }

const WORDS: Record<string, string> = {
  already_owned: 'You already own this test. Start it from the test page.',
  test_is_free: 'This test is free. Start it from the test page.',
  privileged_free: 'Every test is free for your privileged login. Start it from the test page.',
  test_not_found: 'This test is no longer available.',
  not_signed_in: 'Please log in again.',
  trial_active: 'Your 7-day free trial is still active. You can take this test without paying.',
};
const friendly = (m: string) => Object.entries(WORDS).find(([k]) => m.includes(k))?.[1] ?? m;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const keyId = env('RAZORPAY_KEY_ID');
  const keySecret = env('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) return json({ error: 'Online payment isn’t set up yet. Please try again later.' }, 503);

  // Who is paying: the student's own log-in token.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const admin = createClient(env('SUPABASE_URL'), serverKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: 'Please log in again.' }, 401);

  const { test_id } = await req.json().catch(() => ({}));
  if (!test_id) return json({ error: 'Missing test.' }, 400);

  // The database decides the price and checks the student may buy it (create_payment, as the student).
  const asStudent = createClient(env('SUPABASE_URL'), publicKey(), {
    global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: pay, error } = await asStudent.rpc('create_payment', { p_test: test_id });
  if (error || !pay) return json({ error: friendly(error?.message ?? 'Could not start the payment.') }, 400);

  const amountPaise = Math.round(Number(pay.amount_inr) * 100);
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) {
    await admin.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', pay.id);
    return json({ error: 'The payment amount must be at least ₹1.00.' }, 400);
  }

  let r: Response;
  let order: Record<string, unknown> = {};
  try {
    r = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt: pay.id, notes: { payment_id: pay.id, test_id, user_id: user.id } }),
    });
    order = await r.json().catch(() => ({}));
  } catch {
    await admin.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', pay.id);
    return json({ error: 'Could not reach Razorpay. Please try again.' }, 502);
  }
  if (!r.ok || !order.id) {
    await admin.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', pay.id);
    const status = r.status === 401 ? 401 : 502;
    return json({ error: r.status === 401 ? 'Razorpay rejected the server credentials. Check the Key ID and Key Secret.' : `Razorpay couldn’t create the order: ${(order.error as Record<string, unknown> | undefined)?.description ?? r.statusText}` }, status);
  }
  await admin.from('payments').update({ provider_order_id: order.id, updated_at: new Date().toISOString() }).eq('id', pay.id);
  return json({ order_id: order.id, amount: order.amount, currency: order.currency, key_id: keyId, payment_id: pay.id });
});
