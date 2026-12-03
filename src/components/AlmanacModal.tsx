import React, { useState } from 'react';
import { RichText } from './RichText';
import { HeroDef, Language, OwnedHero } from '../types/game';
import { HEROES } from '../data/heroes';
import { ENEMIES } from '../data/enemies';
import { COUNTRIES } from '../data/countries';
import { ROOM_BY_ID } from '../data/rooms';
import {
  RARITY_LABELS,
  getCountryName,
  getEnemyLocalized,
  getHeroLocalized,
  getRarityName,
  getRoomName,
  t,
} from '../utils/i18n';
import { HeroPixelPortrait, rarityCardClass, RoleTag, RoomRoleTag, TactileButton, WoodModal } from './ChunkyUI';

interface AlmanacModalProps {
  lang: Language;
  ownedHeroes: Record<string, OwnedHero>;
  onClose: () => void;
}

export const AlmanacModal: React.FC<AlmanacModalProps> = ({
  lang,
  ownedHeroes,
  onClose,
}) => {
  const [tab, setTab] = useState<'heroes' | 'enemies'>('heroes');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [selectedHero, setSelectedHero] = useState<HeroDef | null>(null);

  const unlockedCount = HEROES.filter((h) => Boolean(ownedHeroes[h.id])).length;
  const filteredHeroes = HEROES.filter(
    (h) => countryFilter === 'all' || h.country === countryFilter
  );

  return (
    <WoodModal title={t(lang, 'libraryTitle')} onClose={onClose} maxWidth="max-w-4xl">
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('heroes')}
              className={`px-4 py-1.5 border-[2.5px] border-[#09040F] font-display font-extrabold text-[28px] cursor-pointer btn-3d ${
                tab === 'heroes'
                  ? 'bg-gradient-to-b from-[#FFB703] to-[#D97706] text-[#09040F]'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              {t(lang, 'staffTabLabel')} ({unlockedCount}/{HEROES.length})
            </button>
            <button
              onClick={() => setTab('enemies')}
              className={`px-4 py-1.5 border-[2.5px] border-[#09040F] font-display font-extrabold text-[28px] cursor-pointer btn-3d ${
                tab === 'enemies'
                  ? 'bg-gradient-to-b from-[#E53935] to-[#A61B1B] text-white'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              {t(lang, 'audits')} ({ENEMIES.length})
            </button>
          </div>
        </div>

        {tab === 'heroes' ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setCountryFilter('all')}
                className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-extrabold text-[24px] cursor-pointer btn-3d ${
                  countryFilter === 'all'
                    ? 'bg-[#34C759] text-[#09040F]'
                    : 'bg-[#28173F] text-[#E9D5FF]'
                }`}
              >
                {t(lang, 'allLabel')} ({HEROES.length})
              </button>
              {COUNTRIES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCountryFilter(c.id)}
                  className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-extrabold text-[24px] cursor-pointer btn-3d ${
                    countryFilter === c.id
                      ? 'bg-[#34C759] text-[#09040F]'
                      : 'bg-[#28173F] text-[#E9D5FF]'
                  }`}
                >
                  {c.flag} {getCountryName(lang, c)}
                </button>
              ))}
            </div>

            {selectedHero && (
              <div className="card-gold-glow p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                {(() => {
                  const hLoc = getHeroLocalized(lang, selectedHero);
                  const roomDef = ROOM_BY_ID[selectedHero.specialtyRoom];
                  return (
                    <div className="flex items-center gap-3">
                      <HeroPixelPortrait
                        hero={selectedHero}
                        size={58}
                        locked={!ownedHeroes[selectedHero.id]}
                        goldGlow
                      />
                      <div className="space-y-0.5 text-[24px]">
                        <div className="font-display font-extrabold text-lg text-[#FFD23F]">
                          {selectedHero.name} ({selectedHero.realName})
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <RoleTag role={selectedHero.role} lang={lang} />
                          <RoomRoleTag roomRole={selectedHero.roomRole} lang={lang} />
                          <span className="text-[#34D399] font-bold">
                            {t(lang, 'homeLabel')}: #{roomDef.order + 1}{' '}
                            {getRoomName(lang, roomDef.id, roomDef.defaultName)}
                          </span>
                        </div>
                        <div className="text-[#E9D5FF]">
                          {t(lang, 'skillLabel')}: <strong>{hLoc.skillName}</strong> — <RichText text={hLoc.skillDesc} />
                        </div>
                        <div className="text-[#FFE89E]">
                          {t(lang, 'passivesLabel')}: {hLoc.econPassive} | <RichText text={hLoc.combatPassive} />
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <TactileButton
                  variant="gray"
                  onClick={() => setSelectedHero(null)}
                  className="!px-3 !py-1 text-[24px]"
                >
                  {t(lang, 'closeBtn')}
                </TactileButton>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredHeroes.map((h) => {
                const isOwned = Boolean(ownedHeroes[h.id]);
                const rar = RARITY_LABELS[h.rarity];
                const isGold = isOwned && (h.rarity === 'legendary' || h.rarity === 'heroic');
                return (
                  <button
                    key={h.id}
                    onClick={() => setSelectedHero(h)}
                    className={`p-3 flex items-center gap-3 text-left cursor-pointer hover:brightness-115 transition ${
                      isOwned ? rarityCardClass(h.rarity) : 'bg-[#140B20] border-2 opacity-70'
                    }`}
                    style={isOwned ? undefined : { borderColor: `${rar.border}66` }}
                  >
                    <HeroPixelPortrait hero={h} size={56} locked={!isOwned} goldGlow={isGold} />
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-[24px] text-[#F4ECFF] text-stroke-sm break-words leading-tight">
                        {h.name}
                      </div>
                      <RoleTag role={h.role} lang={lang} />
                      <div
                        style={{ color: rar.text }}
                        className="text-[20px] font-display font-extrabold uppercase"
                      >
                        {getRarityName(lang, h.rarity)} {!isOwned ? `· ${t(lang, 'level')}${h.unlockLevel}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ENEMIES.map((e) => {
              const eLoc = getEnemyLocalized(lang, e);
              return (
                <div key={e.id} className="card-plum p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display font-extrabold text-[32px] text-[#FB7185] text-stroke-sm break-words leading-tight min-w-0">
                      {eLoc.name}
                    </div>
                    <span className="text-[24px] font-display font-extrabold text-[#FFD23F]">
                      HP {e.baseHp} · ATK {e.baseAtk}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[20px] leading-tight font-display font-extrabold text-[#1CCAD8]">
                    <span>
                      {t(lang, 'roleUpper')}: {eLoc.roleLabel.toUpperCase()}
                    </span>
                    <span>
                      · {t(lang, 'toughnessUpper')}: {eLoc.toughness.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-[24px] text-[#E9D5FF]">{eLoc.mechanic}</p>
                  <div className="text-[24px] font-bold text-[#34D399]">
                    {t(lang, 'counterUpper')}: {eLoc.counterTip}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </WoodModal>
  );
};
