import React, { useState } from 'react';
import { CountryId, EnemyDef, EnemyType, HeroDef, HeroRole, Language, OwnedHero, Rarity } from '../types/game';
import { HEROES } from '../data/heroes';
import { ENEMIES } from '../data/enemies';
import { COUNTRIES } from '../data/countries';
import { ROOM_BY_ID } from '../data/rooms';
import { getEnemyStats } from '../utils/balance';
import { enemyDescText, enemySkillText, sheetTagline } from '../data/descriptions';
import { RichText } from './RichText';
import { getHeroSkill, renderPassiveDesc, renderSkillDescSegments } from '../utils/passives';
import { enemyAvatarPath, enemySpritePath } from '../canvas/artManifest';
import {
  RARITY_LABELS,
  getCountryName,
  getEnemyLocalized,
  getHeroLocalized,
  getRarityName,
  getRoleName,
  getRoomName,
  t,
} from '../utils/i18n';
import { GameIcon, HeroPixelPortrait, StatChip, RarityShield, rarityCardClass, RoleTag, RoomRoleTag, TactileButton, WoodModal } from './ChunkyUI';

interface AlmanacModalProps {
  lang: Language;
  ownedHeroes: Record<string, OwnedHero>;
  heroShards: Record<string, number>;
  seenEnemies: EnemyType[];
  playerLevel: number;
  activeCountry: CountryId;
  onClose: () => void;
}

const ROLES: ('all' | HeroRole)[] = ['all', 'brawler', 'marksman', 'mage', 'support', 'tank', 'assassin'];
const RARITIES: ('all' | Rarity)[] = ['all', 'rare', 'epic', 'legendary', 'heroic'];

/** Enemy avatar: close-up face crop when available, procedural tile otherwise. */
const EnemyPortrait: React.FC<{ enemy: EnemyDef; seen: boolean; size?: number }> = ({ enemy, seen, size = 56 }) => {
  const path = enemyAvatarPath(enemy.id) ?? enemySpritePath(enemy.id, 'portrait');
  const [ok, setOk] = useState(Boolean(path));
  React.useEffect(() => { setOk(Boolean(path)); }, [path]);
  return (
    <div
      style={{ width: size, height: size, borderColor: enemy.accentColor, background: `linear-gradient(180deg, ${enemy.suitColor} 0%, #190C2B 100%)` }}
      className="relative border-[2.5px] flex items-center justify-center overflow-hidden shrink-0"
    >
      {path && ok ? (
        <img src={path} alt="" draggable={false} onError={() => setOk(false)} className={`w-full h-full object-cover object-top ${seen ? '' : 'brightness-[0.12] contrast-200'}`} />
      ) : (
        <span className={`text-[26px] ${seen ? '' : 'brightness-[0.15] contrast-200'}`}>{enemy.isBoss ? '👑' : '🧾'}</span>
      )}
      {!seen && <span className="absolute font-display font-extrabold text-[24px] text-[#E9D5FF]">?</span>}
    </div>
  );
};

export const AlmanacModal: React.FC<AlmanacModalProps> = ({
  lang,
  ownedHeroes,
  heroShards,
  seenEnemies,
  playerLevel,
  activeCountry,
  onClose,
}) => {
  const [tab, setTab] = useState<'heroes' | 'enemies'>('heroes');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | HeroRole>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [selectedHero, setSelectedHero] = useState<HeroDef | null>(null);

  const unlockedCount = HEROES.filter((h) => Boolean(ownedHeroes[h.id])).length;
  const filteredHeroes = HEROES.filter(
    (h) =>
      (countryFilter === 'all' || h.country === countryFilter) &&
      (roleFilter === 'all' || h.role === roleFilter) &&
      (rarityFilter === 'all' || h.rarity === rarityFilter)
  );
  const seenCount = ENEMIES.filter((e) => seenEnemies.includes(e.id)).length;

  return (
    <WoodModal title={t(lang, 'libraryTitle')} onClose={onClose} maxWidth="max-w-4xl" lang={lang}>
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
              {t(lang, 'audits')} ({seenCount}/{ENEMIES.length})
            </button>
          </div>
        </div>

        {tab === 'heroes' ? (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setCountryFilter('all')}
                  className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-extrabold text-[24px] cursor-pointer btn-3d ${countryFilter === 'all' ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                >
                  {t(lang, 'allLabel')} ({HEROES.length})
                </button>
                {COUNTRIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCountryFilter(c.id)}
                    className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-extrabold text-[24px] cursor-pointer btn-3d ${countryFilter === c.id ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                  >
                    {c.flag} {getCountryName(lang, c)}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-extrabold text-[22px] uppercase cursor-pointer btn-3d ${roleFilter === r ? 'bg-[#FFB703] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                  >
                    {r === 'all' ? t(lang, 'allLabel') : getRoleName(lang, r)}
                  </button>
                ))}
                {RARITIES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setRarityFilter(r)}
                    className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-extrabold text-[22px] uppercase cursor-pointer btn-3d ${rarityFilter === r ? 'bg-[#1CCAD8] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                  >
                    {r === 'all' ? t(lang, 'allLabel') : getRarityName(lang, r)}
                  </button>
                ))}
              </div>
            </div>

            {selectedHero && (
              <div className="card-gold-glow p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                {(() => {
                  const hLoc = getHeroLocalized(lang, selectedHero);
                  const roomDef = ROOM_BY_ID[selectedHero.specialtyRoom];
                  const skill = getHeroSkill(selectedHero);
                  return (
                    <div className="flex items-center gap-3">
                      <HeroPixelPortrait hero={selectedHero} size={58} goldGlow />
                      <div className="space-y-0.5 text-[21px]">
                        <div className="font-display font-extrabold text-lg text-[#FFD23F]">
                          {hLoc.name}
                        </div>
                        {sheetTagline(selectedHero.id, lang) && (
                          <div className="italic text-[#E9D5FF]">“{sheetTagline(selectedHero.id, lang)}”</div>
                        )}
                        <div className="flex items-center gap-2 flex-wrap">
                          <RoleTag role={selectedHero.role} lang={lang} />
                          <RoomRoleTag roomRole={selectedHero.roomRole} lang={lang} />
                          <RarityShield rarity={selectedHero.rarity} size={20} />
                          <span className="text-[#34D399] font-bold">
                            {t(lang, 'homeLabel')}: #{roomDef.order + 1} {getRoomName(lang, roomDef.id, roomDef.defaultName)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#1CCAD8] font-bold tabular-nums"><GameIcon name="shard" className="w-5 h-5" />{heroShards[selectedHero.id] ?? 0}</span>
                        </div>
                        <div className="text-[#E9D5FF]">
                          {t(lang, 'skillLabel')}: <strong>{hLoc.skillName}</strong> —{' '}
                          {renderSkillDescSegments(skill, lang).map((seg, i) =>
                            seg.color ? (
                              <span key={i} style={{ color: seg.color }} className="font-extrabold">{seg.text}</span>
                            ) : (
                              <span key={i}>{seg.text}</span>
                            )
                          )}
                        </div>
                        <div className="text-[#FFE89E]">
                          {t(lang, 'passivesLabel')}: {renderPassiveDesc(selectedHero.id, lang)}
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <TactileButton variant="gray" onClick={() => setSelectedHero(null)} className="!px-3 !py-1 text-[21px]">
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
                    <HeroPixelPortrait hero={h} size={56} goldGlow={isGold} />
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-[24px] text-[#F4ECFF] text-stroke-sm break-words leading-tight">
                        {getHeroLocalized(lang, h).name}
                      </div>
                      <RoleTag role={h.role} lang={lang} />
                      <div style={{ color: rar.text }} className="text-[20px] font-display font-extrabold uppercase">
                        {getRarityName(lang, h.rarity)}
                        {!isOwned && (
                          <span className="inline-flex items-center gap-1.5 ml-1 align-middle">
                            <StatChip icon="levelUp" value={h.unlockLevel} label={t(lang, 'level')} color="#B8A6D9" iconClass="w-4 h-4" textClass="text-[14px]" />
                            <StatChip icon="shard" value={heroShards[h.id] ?? 0} color="#1CCAD8" iconClass="w-4 h-4" textClass="text-[14px]" />
                          </span>
                        )}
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
              const seen = seenEnemies.includes(e.id);
              const eLoc = getEnemyLocalized(lang, e);
              const scaled = getEnemyStats(e.baseHp, e.baseAtk, Math.max(1, playerLevel), activeCountry, false, e.isBoss);
              return (
                <div key={e.id} className="card-plum p-3 space-y-1.5">
                  <div className="flex items-center gap-3">
                    <EnemyPortrait enemy={e} seen={seen} size={56} />
                    <div className="flex-1 min-w-0">
                      <div className="font-display font-extrabold text-[28px] text-[#FB7185] text-stroke-sm break-words leading-tight">
                        {seen ? eLoc.name : '???'}
                      </div>
                      <span className="text-[22px] font-display font-extrabold text-[#FFD23F]">
                        {seen ? `HP ${scaled.hp} · ATK ${scaled.atk} · Lv.${playerLevel}` : t(lang, 'notSeenYet')}
                      </span>
                    </div>
                  </div>
                  {seen ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2 text-[20px] leading-tight font-display font-extrabold text-[#1CCAD8]">
                        <span>{t(lang, 'roleUpper')}: {eLoc.roleLabel.toUpperCase()}</span>
                        <span>· {t(lang, 'toughnessUpper')}: {eLoc.toughness.toUpperCase()}</span>
                      </div>
                      {enemyDescText(e.id, lang) ? (
                        <p className="text-[21px] text-[#E9D5FF]">
                          <RichText text={enemyDescText(e.id, lang)!} />
                        </p>
                      ) : (
                        <p className="text-[21px] text-[#E9D5FF]">{eLoc.mechanic}</p>
                      )}
                      {enemySkillText(e.id, lang) && (
                        <p className="text-[21px] text-[#FCA5A5]">
                          <RichText text={enemySkillText(e.id, lang)!} />
                        </p>
                      )}
                      <div className="text-[21px] font-bold text-[#34D399]">
                        {t(lang, 'counterUpper')}: {eLoc.counterTip}
                      </div>
                    </>
                  ) : (
                    <p className="text-[21px] text-[#64748B]">{t(lang, 'notSeenDesc')}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </WoodModal>
  );
};
