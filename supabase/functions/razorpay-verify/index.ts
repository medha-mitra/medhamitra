// Medha Mitra — Razorpay step 2: check the payment the browser reports, then record the purchase.
// Deploy as an Edge Function named "razorpay-verify" (Verify JWT: OFF — this code checks the log-in itself).
// Secrets it needs: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k) ?? '';
function serverKey() { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); if (k.default) return k.default as string; } catch { /* legacy */ } return env('SUPABASE_SERVICE_ROLE_KEY'); }

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const keyId = env('RAZORPAY_KEY_ID');
  const keySecret = env('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) return json({ error: 'Online payment isn’t set up yet.' }, 503);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const admin = createClient(env('SUPABASE_URL'), serverKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: 'Please log in again. If you were charged, the test unlocks within a few minutes.' }, 401);

  const b = await req.json().catch(() => ({}));
  const orderId = String(b.razorpay_order_id ?? '');
  const paymentId = String(b.razorpay_payment_id ?? '');
  const signature = String(b.razorpay_signature ?? '');
  if (!orderId || !paymentId || !signature) return json({ error: 'The payment reply was incomplete.' }, 400);

  // 1. Razorpay signed "<order_id>|<payment_id>" with our Key Secret: only a real payment matches.
  if (!sameText(await hmacHex(keySecret, `${orderId}|${paymentId}`), signature)) return json({ error: 'This payment couldn’t be verified.' }, 400);

  // 2. It must be this student's order.
  const { data: pay } = await admin.from('payments').select('*').eq('provider_order_id', orderId).maybeSingle();
  if (!pay || pay.user_id !== user.id) return json({ error: 'This payment doesn’t belong to your account.' }, 403);
  if (pay.status === 'success') return json({ payment: pay });

  // 3. Ask Razorpay for the payment itself: right order, right amount, money taken (capture if needed).
  const auth = { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`, 'Content-Type': 'application/json' };
  let p = await (await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, { headers: auth })).json();
  if (p.order_id !== orderId || Number(p.amount) !== pay.amount_inr * 100) return json({ error: 'The payment amount doesn’t match this order.' }, 400);
  if (p.status === 'authorized') {
    p = await (await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/capture`, {
      method: 'POST', headers: auth, body: JSON.stringify({ amount: p.amount, currency: p.currency }),
    })).json();
  }
  if (p.status !== 'captured') return json({ error: 'The payment isn’t complete yet. If you were charged, the test unlocks within a few minutes.' }, 409);

  // 4. Record it: marks the payment paid and gives the student the test (safe to run twice).
  const { data: done, error } = await admin.rpc('confirm_payment', { p_order_id: orderId, p_payment_id: paymentId, p_method: p.method ?? null });
  if (error) return json({ error: `Paid, but the purchase couldn’t be saved: ${error.message}. It will be retried automatically.` }, 500);
  return json({ payment: done });
});
