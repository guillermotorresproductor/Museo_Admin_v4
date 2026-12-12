import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, json } from "../_shared/security.ts";

const SIGNATURE_WINDOW_SECONDS = 300;

function timingSafeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

async function stripeSignatureValid(payload: string, header: string, secret: string) {
  const pieces = header.split(",").map((part) => part.trim());
  const timestamp = pieces.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = pieces.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || signatures.length === 0 || !/^\d+$/.test(timestamp)) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > SIGNATURE_WINDOW_SECONDS) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${payload}`));
  const expected = [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return signatures.some((signature) => timingSafeEqual(signature, expected));
}

async function sha256(payload: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);

  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SECRET_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!secret || !supabaseUrl || !serviceKey) return json({ error: "El webhook no está configurado." }, 503);

  const payload = await req.text();
  const signature = req.headers.get("stripe-signature") || "";
  if (!await stripeSignatureValid(payload, signature, secret)) {
    return json({ error: "La firma del evento no es válida." }, 400);
  }

  let event: { id?: string; type?: string; created?: number; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(payload);
  } catch {
    return json({ error: "El evento no es válido." }, 400);
  }
  if (!event.id || !/^evt_[A-Za-z0-9]+$/.test(event.id)) {
    return json({ error: "El identificador del evento no es válido." }, 400);
  }

  const object = event.data?.object || {};
  const metadata = object.metadata && typeof object.metadata === "object"
    ? object.metadata as Record<string, unknown>
    : {};
  const museumId = typeof metadata.museum_id === "string" ? metadata.museum_id : null;
  const periodStart = typeof object.current_period_start === "number"
    ? new Date(object.current_period_start * 1000).toISOString()
    : null;
  const periodEnd = typeof object.current_period_end === "number"
    ? new Date(object.current_period_end * 1000).toISOString()
    : null;
  const eventCreated = typeof event.created === "number"
    ? new Date(event.created * 1000).toISOString()
    : null;

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  if (event.type === "invoice.finalized" || event.type === "invoice.paid" || event.type === "invoice.voided") {
    const amount = event.type === "invoice.paid" ? object.amount_paid : object.amount_due;
    const utcDate = (seconds: unknown) => typeof seconds === "number"
      ? new Date(seconds * 1000).toISOString().slice(0, 10)
      : null;
    const transitions = object.status_transitions && typeof object.status_transitions === "object"
      ? object.status_transitions as Record<string, unknown>
      : {};
    const lines = object.lines && typeof object.lines === "object"
      ? object.lines as { data?: Array<{ period?: { start?: unknown } }> }
      : {};
    const periodStart = typeof object.period_start === "number"
      ? object.period_start
      : lines.data?.[0]?.period?.start;
    const periodDay = utcDate(periodStart);
    const issued = utcDate(transitions.finalized_at) || utcDate(object.created);
    const { data, error } = await admin.rpc("subscription_record_stripe_invoice", {
      p_event_id: event.id,
      p_event_type: event.type,
      p_invoice_id: typeof object.id === "string" ? object.id : null,
      p_subscription_id: typeof object.subscription === "string" ? object.subscription : null,
      p_customer_id: typeof object.customer === "string" ? object.customer : null,
      p_status: typeof object.status === "string" ? object.status : null,
      p_amount_cents: Number.isInteger(amount) ? amount : null,
      p_currency: typeof object.currency === "string" ? object.currency : null,
      p_museum_id: museumId,
      p_issued_on: issued,
      p_period_month: periodDay ? `${periodDay.slice(0, 8)}01` : null,
      p_payload_sha256: await sha256(payload),
    });
    if (error) return json({ error: "No se pudo registrar el evento." }, 400);
    return json(data);
  }
  const { data, error } = await admin.rpc("subscription_apply_stripe_event", {
    p_event_id: event.id,
    p_event_type: event.type || "",
    p_museum_id: museumId,
    p_subscription_id: typeof object.id === "string" ? object.id : null,
    p_customer_id: typeof object.customer === "string" ? object.customer : null,
    p_status: typeof object.status === "string" ? object.status : null,
    p_period_start: periodStart,
    p_period_end: periodEnd,
    p_payload_sha256: await sha256(payload),
    p_event_created: eventCreated,
  });
  if (error) return json({ error: "No se pudo registrar el evento." }, 400);
  return json(data);
});
