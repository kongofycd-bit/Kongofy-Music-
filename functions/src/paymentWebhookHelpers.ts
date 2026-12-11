import { createHmac, timingSafeEqual } from 'node:crypto';

export type PaidPremiumPlan = 'solo' | 'duo' | 'family' | 'studio';
export type PaymentProvider = 'stripe' | 'mpesa' | 'orange_money' | 'airtel_money';
export type PaymentCurrency = 'USD' | 'CDF' | 'EUR';
export type PaymentWebhookStatus = 'succeeded' | 'refunded' | 'canceled';

export const PREMIUM_PLAN_PRICES_CENTS_USD: Record<PaidPremiumPlan, number> = {
  solo: 499,
  duo: 699,
  family: 899,
  studio: 999,
};

export interface ValidatedPaymentWebhookEvent {
  eventId: string;
  uid: string;
  plan: PaidPremiumPlan;
  provider: PaymentProvider;
  amountCents: number;
  currency: PaymentCurrency;
  status: PaymentWebhookStatus;
}

const ALLOWED_PLANS = new Set<string>(['solo', 'duo', 'family', 'studio']);
const ALLOWED_PROVIDERS = new Set<string>(['stripe', 'mpesa', 'orange_money', 'airtel_money']);
const ALLOWED_CURRENCIES = new Set<string>(['USD', 'CDF', 'EUR']);
const ALLOWED_STATUSES = new Set<string>(['succeeded', 'refunded', 'canceled']);

export function isWebhookTimestampFresh(
  timestampHeader: unknown,
  nowMs = Date.now(),
  toleranceSeconds = 300,
): boolean {
  const raw =
    typeof timestampHeader === 'number'
      ? timestampHeader
      : typeof timestampHeader === 'string'
        ? Number(timestampHeader.trim())
        : NaN;
  if (!Number.isFinite(raw) || raw <= 0) return false;
  const nowSeconds = Math.floor(nowMs / 1000);
  return Math.abs(nowSeconds - Math.floor(raw)) <= toleranceSeconds;
}

export function computeWebhookSignature(
  rawBody: string | Buffer,
  timestamp: string | number,
  secret: string,
): string {
  const payload = `${String(timestamp)}.${typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8')}`;
  return `sha256=${createHmac('sha256', secret).update(payload, 'utf8').digest('hex')}`;
}

export function verifyHmacSha256Signature(
  rawBody: string | Buffer,
  timestampHeader: unknown,
  signatureHeader: unknown,
  secret: string | undefined,
): boolean {
  const cleanSecret = typeof secret === 'string' ? secret.trim() : '';
  if (!cleanSecret || cleanSecret.length < 16) return false;
  if (typeof signatureHeader !== 'string' || !signatureHeader.trim()) return false;
  const ts =
    typeof timestampHeader === 'string'
      ? timestampHeader.trim()
      : typeof timestampHeader === 'number'
        ? String(timestampHeader)
        : '';
  if (!ts) return false;

  const expected = computeWebhookSignature(rawBody, ts, cleanSecret);
  const provided = signatureHeader.trim().startsWith('sha256=')
    ? signatureHeader.trim()
    : `sha256=${signatureHeader.trim()}`;

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}

export function validatePaymentWebhookPayload(
  input: unknown,
): { ok: true; event: ValidatedPaymentWebhookEvent } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'INVALID_PAYLOAD_OBJECT' };
  }
  const obj = input as Record<string, unknown>;

  const eventId = typeof obj.eventId === 'string' ? obj.eventId.trim() : '';
  if (!/^[a-zA-Z0-9_-]{6,128}$/.test(eventId)) {
    return { ok: false, error: 'INVALID_EVENT_ID' };
  }

  const uid = typeof obj.uid === 'string' ? obj.uid.trim() : '';
  if (!/^[a-zA-Z0-9_-]{6,128}$/.test(uid)) {
    return { ok: false, error: 'INVALID_UID' };
  }

  const plan = typeof obj.plan === 'string' ? obj.plan.trim() : '';
  if (!ALLOWED_PLANS.has(plan)) {
    return { ok: false, error: 'INVALID_PLAN' };
  }

  const provider = typeof obj.provider === 'string' ? obj.provider.trim() : '';
  if (!ALLOWED_PROVIDERS.has(provider)) {
    return { ok: false, error: 'INVALID_PROVIDER' };
  }

  const currency = typeof obj.currency === 'string' ? obj.currency.trim().toUpperCase() : '';
  if (!ALLOWED_CURRENCIES.has(currency)) {
    return { ok: false, error: 'INVALID_CURRENCY' };
  }

  const status = typeof obj.status === 'string' ? obj.status.trim() : '';
  if (!ALLOWED_STATUSES.has(status)) {
    return { ok: false, error: 'INVALID_STATUS' };
  }

  const amountCents =
    typeof obj.amountCents === 'number' && Number.isInteger(obj.amountCents)
      ? obj.amountCents
      : -1;
  if (amountCents <= 0 || amountCents > 10_000_000) {
    return { ok: false, error: 'INVALID_AMOUNT_CENTS' };
  }

  return {
    ok: true,
    event: {
      eventId,
      uid,
      plan: plan as PaidPremiumPlan,
      provider: provider as PaymentProvider,
      amountCents,
      currency: currency as PaymentCurrency,
      status: status as PaymentWebhookStatus,
    },
  };
}
