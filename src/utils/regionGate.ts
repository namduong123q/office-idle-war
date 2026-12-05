// regionGate.ts — Client side of the Vietnam territory block.
// Place at src/utils/regionGate.ts (sits next to i18n.ts).
//
// The client NEVER decides access by itself — it asks the game server
// (/api/region/check), because only the server sees the real IP
// country and scans it automatically. The client also sends NO
// territory claims of its own: the timezone/locale in the payload are
// values the app READS from the device (never typed in by the player),
// used as weak signals for the server's risk score, and the selected
// language is context only. Detection is 100% automatic — the player
// is never asked where they are. startRegionMonitor re-runs the check
// periodically so a player who moves into Vietnam (or switches to a
// VN network/VPN exit) mid-session is caught by the software itself.
//
// Offline/demo builds (no VITE_GAME_SERVER_URL) are not gated: there
// is no online service being provided to anyone. The gate activates
// exactly when the G1 server connection is configured.

export type RegionGateState =
  | { mode: 'not_configured'; allowed: true }
  | { mode: 'allowed'; allowed: true }
  | { mode: 'blocked'; allowed: false; reasons: string[] }
  | { mode: 'verify'; allowed: false; reasons: string[] }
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
    return { mode: 'verify', allowed: false, reasons: data.reasons ?? [] };
  } catch {
    // Fail closed for online features: if the region cannot be
    // verified, multiplayer stays locked (single-player content that
    // never touches the server is unaffected).
    return { mode: 'unreachable', allowed: false };
  }
}

/**
 * Periodic automatic re-scan. Re-runs the region check every
 * `intervalMs` (default 5 minutes) and whenever the device comes back
 * online, and invokes `onBlocked` as soon as a check comes back
 * blocked — e.g. the player travelled into Vietnam or their network
 * changed mid-session. Returns a stop function. No user interaction
 * is involved at any point.
 */
export function startRegionMonitor(
  onBlocked: (state: RegionGateState) => void,
  intervalMs: number = 5 * 60 * 1000,
  fetchFn: typeof fetch = fetch,
): () => void {
  let stopped = false;
  const run = async (): Promise<void> => {
    const state = await checkRegionAccess(fetchFn);
    if (!stopped && state.mode === 'blocked') onBlocked(state);
  };
  const timer = setInterval(() => {
    void run();
  }, intervalMs);
  const onOnline = (): void => {
    void run();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
  }
  return () => {
    stopped = true;
    clearInterval(timer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onOnline);
    }
  };
}

/** Localised block notices. Shown in the player's SELECTED language —
 *  a Vietnamese speaker living abroad who is wrongly flagged still
 *  deserves to read the notice in Vietnamese; language is not the
 *  blocking criterion, territory is. The wording states plainly that
 *  the SYSTEM detected the territory automatically — it never asks
 *  the player to confirm or declare where they are. Add the remaining
 *  game languages here following the same wording. */
export const REGION_BLOCK_MESSAGES: Record<string, { title: string; body: string }> = {
  vi: {
    title: 'Khu vực chưa được hỗ trợ',
    body: 'Hệ thống đã tự động phát hiện lần truy cập này đến từ Việt Nam qua địa chỉ IP và các tín hiệu kỹ thuật của thiết bị. Office Idle War hiện chưa cung cấp dịch vụ tại Việt Nam nên kết nối trực tuyến đã bị dừng. Nếu cho rằng hệ thống nhận diện nhầm, bạn có thể liên hệ bộ phận hỗ trợ.',
  },
  en: {
    title: 'Region not supported',
    body: 'Our system automatically detected this connection as coming from Vietnam, based on its IP address and the device\u2019s technical signals. Office Idle War is not currently offered in Vietnam, so online access has been stopped. If you believe the system misidentified your connection, you can contact support.',
  },
};

export function regionBlockMessage(lang: string): { title: string; body: string } {
  return REGION_BLOCK_MESSAGES[lang] ?? REGION_BLOCK_MESSAGES.en;
}
