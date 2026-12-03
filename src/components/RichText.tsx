import React from 'react';

// Renders description markup {kind:value} as colored numbers.
// Color convention (owner): heal=green, physical dmg=red, magic=purple,
// shield=silver-white, buff=gold, debuff=cyan, hp=bright red, mana=blue,
// armor=gray, mr=light purple, crit=orange.
export const NUM_COLORS: Record<string, string> = {
  heal: '#4ADE80',
  dmg: '#F87171',
  magic: '#C084FC',
  shield: '#E5E7EB',
  buff: '#FACC15',
  debuff: '#22D3EE',
  hp: '#EF4444',
  mana: '#60A5FA',
  armor: '#9CA3AF',
  mr: '#D8B4FE',
  crit: '#FB923C',
};

const TOKEN_RE = /\{(heal|dmg|magic|shield|buff|debuff|hp|mana|armor|mr|crit):([^}]+)\}/g;

export const RichText: React.FC<{ text: string; className?: string }> = ({ text, className }) => {
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  let i = 0;
  while ((m = TOKEN_RE.exec(text)) !== null) {
    if (m.index > last) parts.push(<span key={i++}>{text.slice(last, m.index)}</span>);
    const kind = m[1];
    parts.push(
      <span
        key={i++}
        style={{
          color: NUM_COLORS[kind],
          fontWeight: 800,
          textShadow: kind === 'shield' ? '0 0 3px rgba(0,0,0,0.85), 0 1px 0 rgba(0,0,0,0.6)' : '0 1px 0 rgba(0,0,0,0.55)',
        }}
      >
        {m[2]}
      </span>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(<span key={i++}>{text.slice(last)}</span>);
  return <span className={className}>{parts}</span>;
};

/** Plain-text version for toasts/canvas where markup cannot render. */
export function stripRichText(text: string): string {
  return text.replace(/\{(heal|dmg|magic|shield|buff|debuff|hp|mana|armor|mr|crit):([^}]+)\}/g, '$2');
}
