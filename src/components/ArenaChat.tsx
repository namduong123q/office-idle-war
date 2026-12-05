import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../types/game';
import { ARENA_CHAT_EMOTES, ARENA_CHAT_QUICK_KEYS, filterChatText } from '../data/arena';
import { t } from '../utils/i18n';
import { sfx } from '../utils/sound';

export interface ArenaChatMessage {
  from: 'me' | 'opp';
  text: string;
  ts: number;
}

// Taunt chat hidden behind a button (Chu, 3/12): collapsed by default with an
// unread badge; tap to expand emotes + quick phrases + free input. Only
// mounted once an opponent is matched.
export const ArenaChat: React.FC<{
  lang: Language;
  messages: ArenaChatMessage[];
  onSend: (text: string) => void;
  chatEnabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
}> = ({ lang, messages, onSend, chatEnabled, onToggleEnabled }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [seenCount, setSeenCount] = useState(0);
  const lastSentRef = useRef(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  const unread = open ? 0 : Math.max(0, messages.filter((m) => m.from === 'opp').length - seenCount);

  useEffect(() => {
    if (open) {
      setSeenCount(messages.filter((m) => m.from === 'opp').length);
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
    }
  }, [open, messages]);

  const send = (raw: string) => {
    const now = Date.now();
    if (now - lastSentRef.current < 2000) return; // anti-spam 1 msg / 2s
    const text = filterChatText(raw);
    if (!text) return;
    lastSentRef.current = now;
    sfx.click();
    onSend(text);
    setInput('');
  };

  if (!open) {
    return (
      <button
        onClick={() => {
          sfx.click();
          setOpen(true);
        }}
        className="relative w-11 h-11 rounded-full bg-gradient-to-b from-[#4C2673] to-[#32194F] border-2 border-[#09040F] shadow-[0_3px_0_#09040F] text-[19px] cursor-pointer btn-3d shrink-0"
        aria-label={t(lang, 'arenaChatBtn')}
        title={t(lang, 'arenaChatBtn')}
      >
        💬
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#D92B2B] border-2 border-[#09040F] text-white text-[11px] font-extrabold flex items-center justify-center">
            {unread}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="absolute bottom-12 right-2 z-30 w-[260px] max-w-[84vw] panel-angular border-2 border-[#09040F] shadow-[0_6px_0_#09040F] flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-2 py-1 bg-gradient-to-r from-[#3A1E5B] to-[#32194F] border-b-2 border-[#09040F]">
        <span className="font-display font-extrabold text-[14px] text-[#FFD23F]">💬 {t(lang, 'arenaChatBtn')}</span>
        <span className="flex items-center gap-1.5">
          <button
            onClick={() => onToggleEnabled(!chatEnabled)}
            className="text-[11px] font-bold text-[#B8A6D9] underline cursor-pointer"
          >
            {chatEnabled ? t(lang, 'arenaChatMute') : t(lang, 'arenaChatUnmute')}
          </button>
          <button
            onClick={() => setOpen(false)}
            className="w-6 h-6 bg-[#D92B2B] border-2 border-[#09040F] text-white text-[12px] font-extrabold cursor-pointer btn-3d"
            aria-label={t(lang, 'closeBtn')}
          >
            ✕
          </button>
        </span>
      </div>
      <div ref={listRef} className="h-[96px] overflow-y-auto parchment-scroll p-1.5 space-y-1 bg-[#160C26]">
        {messages.length === 0 && <div className="text-[12px] text-[#8B7BB5]">{t(lang, 'arenaChatEmpty')}</div>}
        {messages.slice(-30).map((m, i) => (
          <div key={i} className={`flex ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}>
            <span
              className={`max-w-[85%] px-1.5 py-0.5 text-[12px] font-bold break-words border border-[#09040F] ${
                m.from === 'me' ? 'bg-[#B45309] text-white' : 'bg-[#2E1B4E] text-[#E9D5FF]'
              }`}
            >
              {m.text}
            </span>
          </div>
        ))}
      </div>
      <div className="p-1.5 space-y-1 bg-[#1E1233]">
        <div className="flex gap-1">
          {ARENA_CHAT_EMOTES.map((e) => (
            <button
              key={e}
              onClick={() => send(e)}
              className="flex-1 h-7 bg-[#2E1B4E] border border-[#09040F] text-[14px] cursor-pointer btn-3d"
            >
              {e}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {ARENA_CHAT_QUICK_KEYS.map((k) => (
            <button
              key={k}
              onClick={() => send(t(lang, k))}
              className="px-1.5 py-0.5 bg-[#2E1B4E] border border-[#09040F] text-[11px] font-bold text-[#E9D5FF] cursor-pointer btn-3d"
            >
              {t(lang, k)}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') send(input);
            }}
            placeholder={t(lang, 'arenaChatPlaceholder')}
            className="flex-1 min-w-0 bg-[#12081F] border-2 border-[#09040F] px-2 py-0.5 text-[12px] text-white outline-none"
            maxLength={80}
          />
          <button
            onClick={() => send(input)}
            className="px-2.5 py-0.5 bg-gradient-to-b from-[#FFD23F] to-[#D97706] border-2 border-[#09040F] shadow-[0_2px_0_#09040F] text-[#241533] font-display font-extrabold text-[12px] cursor-pointer btn-3d"
          >
            {t(lang, 'arenaChatSend')}
          </button>
        </div>
      </div>
    </div>
  );
};
