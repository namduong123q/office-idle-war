// geoGuard.ts — Territory-based access control for Office Idle War.
//
// LEGAL DESIGN PRINCIPLE (read docs/legal/GEO_BLOCK_VN.md first):
// Access is decided by the TERRITORY the service is accessed from,
// never by the player's nationality, ethnicity or language.
// Vietnamese language support is a product feature for the Vietnamese
// diaspora living outside Vietnam and is NOT a blocking signal on its
// own. A Vietnamese speaker residing abroad, with a non-VN store
// account, non-VN IP and non-VN payment method, must be allowed.
//
// The service is not offered in Vietnam (no G1 licence under Decree
// 147/2024/ND-CP), so every strong Vietnam-territory signal blocks
// access to the online (G1) parts of the game. Decisions are pure and
// deterministic so they can be unit-tested and audited from logs.
//
// DETECTION IS FULLY AUTOMATIC. Every signal below is collected by
// the software itself (server-side IP scan, store/carrier APIs,
// device readings). The player is NEVER asked to declare where they
// are — a self-declaration proves nothing and is not used anywhere
// in this system.

export const BLOCKED_COUNTRY = 'VN';

/** Signals collected at login / session start. All fields optional:
 *  a missing signal is unknown, never assumed Vietnamese. */
export interface RegionSignals {
  /** ISO 3166-1 alpha-2 country of the connecting IP, taken from a
   *  trusted edge header (Cloudflare CF-IPCountry) or a GeoIP lookup
   *  performed by OUR server. Never trust a client-supplied value. */
  ipCountry?: string | null;
  /** Country of the player's app-store account (Google Play country /
   *  Apple media-services country) as reported by the store API. */
  storeCountry?: string | null;
  /** Country of the payment method / payments profile, if any. */
  paymentCountry?: string | null;
  /** E.164 phone number given at registration, if any. +84 is VN.
   *  Only counts after OTP verification — it is a verified credential
   *  read by the system, not a declaration. */
  phoneNumber?: string | null;
  /** Country of the mobile network the device is CURRENTLY connected
   *  to (Android TelephonyManager getNetworkCountryIso), read by the
   *  app automatically. This is a location signal: a device attached
   *  to a Vietnamese carrier network is in Vietnam. */
  networkCountry?: string | null;
  /** Country of the SIM issuer (getSimCountryIso), read automatically.
   *  WEAK signal only: diaspora users may keep a Vietnamese SIM in a
   *  foreign phone. Never blocks alone. */
  simCountry?: string | null;
  /** Device timezone, e.g. 'Asia/Saigon'. WEAK signal only: travellers
   *  and diaspora users may keep a home timezone. Never blocks alone. */
  deviceTimezone?: string | null;
  /** Device locale, e.g. 'vi-VN'. WEAK signal only, same reason. */
  deviceLocale?: string | null;
  /** Language the player selected in game, e.g. 'vi'. NOT a signal.
   *  Accepted in the struct only so callers can pass the full context
   *  and so tests can prove it never affects the decision. */
  selectedLanguage?: string | null;
}

export type RegionDecisionKind = 'allow' | 'block' | 'verify';

export interface RegionDecision {
  kind: RegionDecisionKind;
  /** Machine-readable reason codes, in the order signals were hit.
   *  These codes are what gets written to the audit log. */
  reasons: string[];
  /** True when the account is on the developer whitelist. Whitelist
   *  entries are individual developer/test accounts only — never IP
   *  ranges, never the public. See the whitelist policy in the doc. */
  whitelisted: boolean;
}

export interface GeoGuardConfig {
  /** Account IDs (our internal IDs, not emails) allowed to bypass the
   *  block for development and QA. Keep this list as short as possible
   *  and review it monthly. */
  devWhitelistAccountIds: ReadonlySet<string>;
  /** Weak-signal score at which the system runs automatic
   *  verification ('verify') before online features unlock. The
   *  verification is machine-to-machine (fresh IP scan, store-country
   *  API, carrier country) — the player is not asked anything. */
  reviewScoreThreshold: number;
}

export const DEFAULT_GEO_GUARD_CONFIG: GeoGuardConfig = {
  devWhitelistAccountIds: new Set<string>(),
  reviewScoreThreshold: 2,
};

function isVN(country: string | null | undefined): boolean {
  return typeof country === 'string' && country.toUpperCase() === BLOCKED_COUNTRY;
}

function phoneIsVN(phone: string | null | undefined): boolean {
  if (!phone) return false;
  const digits = phone.replace(/[\s().-]/g, '');
  return digits.startsWith('+84') || digits.startsWith('84');
}

/**
 * Evaluate access for one login/session.
 *
 * Strong signals (any one blocks): IP country, current carrier
 * network country, store country, payment country, verified phone
 * country — each independently ties the access to the territory of
 * Vietnam, and each is read automatically by the software.
 *
 * Weak signals (score only): SIM issuer country VN (+1), device
 * timezone Asia/Saigon (+1), device locale vi-VN (+1). Reaching the
 * threshold does not block; it triggers AUTOMATIC verification
 * (fresh IP scan + store-country API + carrier country) before
 * multiplayer and payments unlock. The player declares nothing.
 *
 * No signals at all: 'verify' — an unknown territory is never waved
 * through to online features; the system keeps verifying on its own
 * and online features stay locked until a machine signal establishes
 * a non-VN territory.
 */
export function evaluateRegionAccess(
  signals: RegionSignals,
  accountId: string | null,
  config: GeoGuardConfig = DEFAULT_GEO_GUARD_CONFIG,
): RegionDecision {
  if (accountId && config.devWhitelistAccountIds.has(accountId)) {
    return { kind: 'allow', reasons: ['dev_whitelist'], whitelisted: true };
  }

  const strong: string[] = [];
  if (isVN(signals.ipCountry)) strong.push('ip_country_vn');
  if (isVN(signals.networkCountry)) strong.push('network_country_vn');
  if (isVN(signals.storeCountry)) strong.push('store_country_vn');
  if (isVN(signals.paymentCountry)) strong.push('payment_country_vn');
  if (phoneIsVN(signals.phoneNumber)) strong.push('phone_country_vn');
  if (strong.length > 0) {
    return { kind: 'block', reasons: strong, whitelisted: false };
  }

  let score = 0;
  const weak: string[] = [];
  if (isVN(signals.simCountry)) {
    score += 1;
    weak.push('sim_country_vn');
  }
  if (signals.deviceTimezone === 'Asia/Saigon') {
    score += 1;
    weak.push('tz_asia_saigon');
  }
  if (signals.deviceLocale && signals.deviceLocale.toLowerCase().startsWith('vi')) {
    score += 1;
    weak.push('locale_vi');
  }

  const hasAnyTerritorySignal =
    signals.ipCountry != null || signals.storeCountry != null;
  if (!hasAnyTerritorySignal) {
    return { kind: 'verify', reasons: ['territory_unknown_auto_verify', ...weak], whitelisted: false };
  }
  if (score >= config.reviewScoreThreshold) {
    return { kind: 'verify', reasons: ['weak_signal_auto_verify', ...weak], whitelisted: false };
  }
  return { kind: 'allow', reasons: ['territory_not_vn'], whitelisted: false };
}

/** One audit-log record. Log EVERY decision (allow, block and verify),
 *  with the account id hashed — the log is the evidence that the
 *  block is applied consistently and in good faith. Retain 12 months. */
export interface RegionAuditRecord {
  ts: string;
  accountIdHash: string | null;
  decision: RegionDecisionKind;
  reasons: string[];
  ipCountry: string | null;
  storeCountry: string | null;
  whitelisted: boolean;
}

export function toAuditRecord(
  signals: RegionSignals,
  accountIdHash: string | null,
  decision: RegionDecision,
  now: Date = new Date(),
): RegionAuditRecord {
  return {
    ts: now.toISOString(),
    accountIdHash,
    decision: decision.kind,
    reasons: decision.reasons,
    ipCountry: signals.ipCountry ?? null,
    storeCountry: signals.storeCountry ?? null,
    whitelisted: decision.whitelisted,
  };
}
