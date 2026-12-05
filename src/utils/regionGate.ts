// regionGate.ts — Client side of the Vietnam territory block.
// Place at src/utils/regionGate.ts (sits next to i18n.ts).
//
// The client NEVER decides access by itself — it asks the game server
// (/api/region/check), because only the server sees the real IP
// country. The client also sends NO territory claims of its own: the
// timezone/locale in the payload are weak signals for the server's
// risk score, and the selected language is context only.
//
// Offline/demo builds (no VITE_GAME_SERVER_URL) are not gated: there
// is no online service being provided to anyone. The gate activates
// exactly when the G1 server connection is configured.

export type RegionGateState =
  | { mode: 'not_configured'; allowed: true }
  | { mode: 'allowed'; allowed: true }
  | { mode: 'blocked'; allowed: false; reasons: string[] }
  | { mode: 'review'; allowed: false; reasons: string[] }
  | { mode: 'unreachable'; allowed: false };

export async function checkRegionAccess(
  fetchFn: typeof fetch = fetch,
): Promise<RegionGateState> {
  const base = (import.meta as unknown as { env?: Record<string, string> })
    .env?.VITE_GAME_SERVER_URL;
  if (!base) return { mode: 'not_configured', allowed: true };

  try {
    const res = await fetchFn(`${base}/api/region/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
        deviceLocale: navigator.language ?? null,
      }),
    });
    if (!res.ok) return { mode: 'unreachable', allowed: false };
    const data = (await res.json()) as { decision: string; reasons?: string[] };
    if (data.decision === 'allow') return { mode: 'allowed', allowed: true };
    if (data.decision === 'block') {
      return { mode: 'blocked', allowed: false, reasons: data.reasons ?? [] };
    }
    return { mode: 'review', allowed: false, reasons: data.reasons ?? [] };
  } catch {
    // Fail closed for online features: if the region cannot be
    // verified, multiplayer stays locked (single-player content that
    // never touches the server is unaffected).
    return { mode: 'unreachable', allowed: false };
  }
}

/** Localised block notices. Shown in the player's SELECTED language —
 *  a Vietnamese speaker living abroad who is wrongly flagged still
 *  deserves to read the notice in Vietnamese; language is not the
 *  blocking criterion, territory is. Add the remaining game languages
 *  here following the same wording. */
export const REGION_BLOCK_MESSAGES: Record<string, { title: string; body: string }> = {
  vi: {
    title: 'Khu vực chưa được hỗ trợ',
    body: 'Office Idle War hiện chưa cung cấp dịch vụ tại Việt Nam. Nếu bạn đang sinh sống ngoài Việt Nam và cho rằng đây là nhầm lẫn, hãy kiểm tra lại quốc gia trên tài khoản cửa hàng ứng dụng và phương thức thanh toán của bạn, hoặc liên hệ hỗ trợ.',
  },
  en: {
    title: 'Region not supported',
    body: 'Office Idle War is not currently offered in Vietnam. If you live outside Vietnam and believe this is a mistake, please check the country of your app-store account and payment method, or contact support.',
  },
};

export function regionBlockMessage(lang: string): { title: string; body: string } {
  return REGION_BLOCK_MESSAGES[lang] ?? REGION_BLOCK_MESSAGES.en;
}
