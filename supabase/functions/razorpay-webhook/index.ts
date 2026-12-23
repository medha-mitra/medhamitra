// Medha Mitra — Razorpay step 3 (safety net): Razorpay tells us about payments directly, so a purchase
// is recorded even if the student closed the page right after paying.
// Deploy as an Edge Function named "razorpay-webhook" with Verify JWT: OFF (Razorpay has no Supabase log-in;
// the webhook signature below is the check). Secrets: RAZORPAY_WEBHOOK_SECRET.
// In Razorpay Dashboard > Webhooks, add  https://<your-project>.supabase.co/functions/v1/razorpay-webhook
// with the same secret and the events: payment.captured, payment.failed.
import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';
function serverKey() { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); if (k.default) return k.default as string; } catch { /* legacy */ } return env('SUPABASE_SERVICE_ROLE_KEY'); }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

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
  if (req.method !== 'POST') return reply({ error: 'POST only' }, 405);
  const secret = env('RAZORPAY_WEBHOOK_SECRET');
  if (!secret) return reply({ error: 'RAZORPAY_WEBHOOK_SECRET is not set' }, 503);
  const raw = await req.text();   // the signature covers the exact bytes Razorpay sent
  if (!sameText(await hmacHex(secret, raw), req.headers.get('x-razorpay-signature') ?? '')) return reply({ error: 'bad signature' }, 401);

  const event = JSON.parse(raw);
  const p = event?.payload?.payment?.entity;
  if (!p?.order_id) return reply({ ok: true, ignored: event?.event });
  const admin = createClient(env('SUPABASE_URL'), serverKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: pay } = await admin.from('payments').select('*').eq('provider_order_id', p.order_id).maybeSingle();
  if (!pay) return reply({ ok: true, ignored: 'unknown order' });   // not one of ours

  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    if (Number(p.amount) !== pay.amount_inr * 100) return reply({ error: 'amount mismatch' }, 400);
    const { error } = await admin.rpc('confirm_payment', { p_order_id: p.order_id, p_payment_id: p.id, p_method: p.method ?? null });
    if (error) return reply({ error: error.message }, 500);   // Razorpay retries on errors
    return reply({ ok: true, recorded: pay.id });
  }
  if (event.event === 'payment.failed' && pay.status === 'pending') {
    await admin.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', pay.id);
  }
  return reply({ ok: true });
});
