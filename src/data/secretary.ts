// Secretary tutorial scripts. Dialogue text lives in the text pack
// (src/utils/i18n.ts, sec_* keys, 9 languages) so every language hears
// the same friendly colleague voice. Each script teaches ONE mechanic at
// the moment the player first reaches it — never before. Pose keys map
// to emoji faces in the UI (8-pose sheet: specs/tutorial-secretary.md).
export type SecretaryPose = 'greeting' | 'explaining' | 'teaching' | 'celebrating' | 'warning' | 'thinking';

export interface SecretaryLine {
  pose: SecretaryPose;
  /** i18n key from the text pack, resolved with t(lang, key). */
  key: string;
}

export const SECRETARY_SCRIPTS: Record<string, SecretaryLine[]> = {
  greeting: [
    { pose: 'greeting', key: 'sec_greeting_1' },
    { pose: 'explaining', key: 'sec_greeting_2' },
  ],
  hire: [
    { pose: 'teaching', key: 'sec_hire_1' },
    { pose: 'explaining', key: 'sec_hire_2' },
  ],
  collect: [{ pose: 'teaching', key: 'sec_collect_1' }],
  upgrade: [
    { pose: 'teaching', key: 'sec_upgrade_1' },
    { pose: 'explaining', key: 'sec_upgrade_2' },
  ],
  campaign: [
    { pose: 'warning', key: 'sec_campaign_1' },
    { pose: 'explaining', key: 'sec_campaign_2' },
  ],
  pack: [
    { pose: 'explaining', key: 'sec_pack_1' },
    { pose: 'teaching', key: 'sec_pack_2' },
  ],
  arena: [
    { pose: 'explaining', key: 'sec_arena_1' },
    { pose: 'teaching', key: 'sec_arena_2' },
  ],
  branch: [
    { pose: 'celebrating', key: 'sec_branch_1' },
    { pose: 'explaining', key: 'sec_branch_2' },
    { pose: 'teaching', key: 'sec_branch_3' },
    { pose: 'explaining', key: 'sec_branch_4' },
    { pose: 'teaching', key: 'sec_branch_5' },
  ],
  leaderboard: [
    { pose: 'explaining', key: 'sec_leaderboard_1' },
    { pose: 'celebrating', key: 'sec_leaderboard_2' },
  ],
  victory: [{ pose: 'celebrating', key: 'sec_victory' }],
  defeat: [{ pose: 'thinking', key: 'sec_defeat' }],
  warning_boss: [{ pose: 'warning', key: 'sec_warning_boss' }],
  low_hp: [{ pose: 'warning', key: 'sec_low_hp' }],
  // Home-office audit wave: triggered when the inspectors arrive
  // (audit_warning) and when the wave is repelled (audit_win).
  audit_warning: [
    { pose: 'warning', key: 'sec_audit_warning_1' },
    { pose: 'explaining', key: 'sec_audit_warning_2' },
  ],
  audit_win: [
    { pose: 'celebrating', key: 'sec_audit_win_1' },
    { pose: 'explaining', key: 'sec_audit_win_2' },
  ],
};

/** True only for script ids that actually exist in SECRETARY_SCRIPTS. */
export function isKnownSecretaryScript(scriptId: string): boolean {
  return (SECRETARY_SCRIPTS[scriptId]?.length ?? 0) > 0;
}

/**
 * Drop unknown script ids from a saved `seen` record (renamed/removed
 * scripts, typos in old saves). A strange key left behind can wedge the
 * secretary queue — and everything queued behind it, like the offline
 * earnings popup — so it is deleted rather than marked seen.
 */
export function pruneSecretarySeen(seen: Record<string, boolean>): Record<string, boolean> {
  return Object.fromEntries(Object.entries(seen).filter(([id]) => isKnownSecretaryScript(id)));
}

export const SECRETARY_POSE_EMOJI: Record<SecretaryPose, string> = {
  greeting: '👋',
  explaining: '📋',
  teaching: '👩‍🏫',
  celebrating: '🎉',
  warning: '⚠️',
  thinking: '🤔',
};
