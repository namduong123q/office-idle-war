// geoGuardExpress.ts — Express wiring for geoGuard.ts.
//
// The game server only accepts connections behind the edge proxy
// (Cloudflare). The proxy sets CF-IPCountry; this server must NOT
// accept country headers from anywhere else. Run with
// TRUSTED_PROXY=cloudflare in production, and strip CF-IPCountry at
// the proxy if a request somehow arrives without going through it.
//
// Environment:
//   GEO_BLOCK_DISABLED=1      — local development only, never in prod.
//   DEV_WHITELIST_ACCOUNT_IDS — comma-separated internal account IDs.
//   TRUSTED_PROXY=cloudflare  — enables reading CF-IPCountry.

import type { NextFunction, Request, RequestHandler, Response } from 'express';
import {
  DEFAULT_GEO_GUARD_CONFIG,
  evaluateRegionAccess,
  toAuditRecord,
  type GeoGuardConfig,
  type RegionAuditRecord,
  type RegionSignals,
} from './geoGuard';

export interface GeoGuardExpressOptions {
  config?: GeoGuardConfig;
  /** Called for every decision. Wire this to the real audit log. */
  onAudit?: (record: RegionAuditRecord) => void;
  /** Automatic GeoIP lookup for the connecting IP, used when no
   *  trusted edge header is present. Inject a local MaxMind/GeoIP2
   *  database reader here — the scan runs on OUR server against the
   *  real socket IP; the client cannot influence the result. */
  lookupIpCountry?: (ip: string) => string | null;
  /** Hash an internal account id for the audit log. Inject the same
   *  hasher the account system uses; default is a plain marker so the
   *  raw id is never written by accident in this module. */
  hashAccountId?: (accountId: string) => string;
}

function buildConfig(options: GeoGuardExpressOptions): GeoGuardConfig {
  if (options.config) return options.config;
  const ids = (process.env.DEV_WHITELIST_ACCOUNT_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    ...DEFAULT_GEO_GUARD_CONFIG,
    devWhitelistAccountIds: new Set(ids),
  };
}

function signalsFromRequest(
  req: Request,
  options: GeoGuardExpressOptions,
): RegionSignals {
  const trusted = process.env.TRUSTED_PROXY === 'cloudflare';
  let ipCountry: string | null = trusted
    ? (req.header('cf-ipcountry') ?? null)
    : null;
  // Automatic fallback: no trusted edge header -> the SERVER scans the
  // connecting IP itself against a local GeoIP database. Either way
  // the country comes from the real socket IP on our side; the client
  // never reports or influences it.
  if (!ipCountry && options.lookupIpCountry && req.ip) {
    ipCountry = options.lookupIpCountry(req.ip) ?? null;
  }
  // Store/payment/phone/carrier/timezone/locale arrive with the login
  // payload, validated by the auth layer before this middleware runs.
  // They are attached to the request by that layer as req.regionContext.
  // Carrier countries are read by the app itself from the device
  // (TelephonyManager), not typed in by the player.
  const ctx = (req as unknown as { regionContext?: Partial<RegionSignals> })
    .regionContext ?? {};
  return {
    ipCountry,
    storeCountry: ctx.storeCountry ?? null,
    paymentCountry: ctx.paymentCountry ?? null,
    phoneNumber: ctx.phoneNumber ?? null,
    networkCountry: ctx.networkCountry ?? null,
    simCountry: ctx.simCountry ?? null,
    deviceTimezone: ctx.deviceTimezone ?? null,
    deviceLocale: ctx.deviceLocale ?? null,
    selectedLanguage: ctx.selectedLanguage ?? null,
  };
}

function accountIdFromRequest(req: Request): string | null {
  const auth = (req as unknown as { auth?: { accountId?: string } }).auth;
  return auth?.accountId ?? null;
}

/**
 * Gate for every online (G1) route: auth, matchmaking, chat, payments.
 * - block  -> 451 with a plain-language notice (see regionGate.ts on
 *             the client for the localised message keys).
 * - verify -> 403 'region_auto_verification_pending' for online
 *             features. The SERVER re-verifies on its own (fresh IP
 *             scan, store-country API, carrier country) on the next
 *             requests — the player is never asked to declare or
 *             prove where they are. Until a machine signal settles
 *             the territory, online features stay locked;
 *             offline/single-player content is unaffected because it
 *             never passes through this server.
 * - allow  -> next().
 */
export function requireAllowedRegion(
  options: GeoGuardExpressOptions = {},
): RequestHandler {
  const config = buildConfig(options);
  const hash = options.hashAccountId ?? (() => 'redacted');
  return (req: Request, res: Response, next: NextFunction) => {
    if (process.env.GEO_BLOCK_DISABLED === '1') {
      next();
      return;
    }
    const signals = signalsFromRequest(req, options);
    const accountId = accountIdFromRequest(req);
    const decision = evaluateRegionAccess(signals, accountId, config);
    options.onAudit?.(
      toAuditRecord(signals, accountId ? hash(accountId) : null, decision),
    );
    if (decision.kind === 'block') {
      res.status(451).json({
        error: 'service_not_available_in_region',
        reasons: decision.reasons,
      });
      return;
    }
    if (decision.kind === 'verify') {
      res.status(403).json({
        error: 'region_auto_verification_pending',
        reasons: decision.reasons,
      });
      return;
    }
    next();
  };
}

/** GET /api/region/check — the client calls this before login to show
 *  the right screen early. Same decision logic, no side effects. */
export function regionCheckHandler(
  options: GeoGuardExpressOptions = {},
): RequestHandler {
  const config = buildConfig(options);
  const hash = options.hashAccountId ?? (() => 'redacted');
  return (req: Request, res: Response) => {
    const signals = signalsFromRequest(req, options);
    const accountId = accountIdFromRequest(req);
    const decision = evaluateRegionAccess(signals, accountId, config);
    options.onAudit?.(
      toAuditRecord(signals, accountId ? hash(accountId) : null, decision),
    );
    res.json({ decision: decision.kind, reasons: decision.reasons });
  };
}
