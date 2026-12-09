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
  const vi = lang === 'vi';
  const [tab, setTab] = useState<'heroes' | 'enemies'>('heroes');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | HeroRole>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedHero, setSelectedHero] = useState<HeroDef | null>(null);
  const [selectedEnemy, setSelectedEnemy] = useState<EnemyDef | null>(null);

  const unlockedCount = HEROES.filter((h) => Boolean(ownedHeroes[h.id])).length;
  const filteredHeroes = HEROES.filter(
    (h) =>
      (countryFilter === 'all' || h.country === countryFilter) &&
      (roleFilter === 'all' || h.role === roleFilter) &&
      (rarityFilter === 'all' || h.rarity === rarityFilter)
  );
  const seenCount = ENEMIES.filter((e) => seenEnemies.includes(e.id)).length;
  const activeFilterCount =
    (countryFilter !== 'all' ? 1 : 0) + (roleFilter !== 'all' ? 1 : 0) + (rarityFilter !== 'all' ? 1 : 0);

  return (
    <WoodModal title={t(lang, 'libraryTitle')} onClose={onClose} maxWidth="max-w-4xl" lang={lang}>
      <div className="space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex gap-1.5">
            <button
              onClick={() => setTab('heroes')}
              className={`px-3 py-1 border-2 border-[#09040F] font-display font-bold text-[13px] cursor-pointer btn-3d ${
                tab === 'heroes'
                  ? 'bg-[#3A2560] text-[#FFD23F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              {t(lang, 'staffTabLabel')} ({unlockedCount}/{HEROES.length})
            </button>
            <button
              onClick={() => setTab('enemies')}
              className={`px-3 py-1 border-2 border-[#09040F] font-display font-bold text-[13px] cursor-pointer btn-3d ${
                tab === 'enemies'
                  ? 'bg-gradient-to-b from-[#E53935] to-[#A61B1B] text-white'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              {t(lang, 'audits')} ({seenCount}/{ENEMIES.length})
            </button>
          </div>
          {tab === 'heroes' && (
            <div className="flex items-center gap-1.5">
              {activeFilterCount > 0 && (
                <button
                  onClick={() => {
                    setCountryFilter('all');
                    setRoleFilter('all');
                    setRarityFilter('all');
                  }}
                  className="px-2 py-1 border border-[#4C3575] rounded text-[11px] bg-[#1D1132] text-[#B8A6D9] cursor-pointer"
                >
                  {t(lang, 'clearFiltersLabel')} ({filteredHeroes.length})
                </button>
              )}
              <TactileButton variant="blue" onClick={() => setShowFilters(true)} className="!px-2.5 !py-1 !min-h-[30px] text-[12px]">
                {vi ? 'Bộ lọc' : 'Filters'}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </TactileButton>
            </div>
          )}
        </div>

        {tab === 'heroes' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {filteredHeroes.map((h) => {
              const isOwned = Boolean(ownedHeroes[h.id]);
              const rar = RARITY_LABELS[h.rarity];
              const isGold = isOwned && (h.rarity === 'legendary' || h.rarity === 'heroic');
              return (
                <button
                  key={h.id}
                  onClick={() => setSelectedHero(h)}
                  className={`p-2 flex items-center gap-2 text-left cursor-pointer hover:brightness-115 transition ${
                    isOwned ? rarityCardClass(h.rarity) : 'bg-[#140B20] border-2 opacity-75'
                  }`}
                  style={isOwned ? undefined : { borderColor: `${rar.border}66` }}
                >
                  <HeroPixelPortrait hero={h} size={42} goldGlow={isGold} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-display font-bold text-[13px] text-[#F4ECFF] text-stroke-sm truncate leading-tight">
                      {getHeroLocalized(lang, h).name}
                    </div>
                    <div className="flex items-center gap-1 flex-wrap">
                      <RoleTag role={h.role} lang={lang} />
                    </div>
                    <div style={{ color: rar.text }} className="text-[11px] font-semibold flex items-center gap-1 flex-wrap">
                      <span>{getRarityName(lang, h.rarity)}</span>
                      {!isOwned && (
                        <span className="inline-flex items-center gap-1">
                          <StatChip icon="levelUp" value={h.unlockLevel} label={t(lang, 'level')} color="#B8A6D9" iconClass="w-3 h-3" textClass="text-[11px]" />
                          <StatChip icon="shard" value={heroShards[h.id] ?? 0} color="#1CCAD8" iconClass="w-3 h-3" textClass="text-[11px]" />
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ENEMIES.map((e) => {
              const seen = seenEnemies.includes(e.id);
              const eLoc = getEnemyLocalized(lang, e);
              const scaled = getEnemyStats(e.baseHp, e.baseAtk, Math.max(1, playerLevel), activeCountry, false, e.isBoss);
              return (
                <button
                  key={e.id}
                  onClick={() => setSelectedEnemy(e)}
                  className="card-plum p-2 flex items-center gap-2 text-left cursor-pointer hover:brightness-115 transition"
                >
                  <EnemyPortrait enemy={e} seen={seen} size={42} />
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="font-display font-bold text-[13px] text-[#FB7185] text-stroke-sm truncate leading-tight">
                      {seen ? eLoc.name : '???'}
                    </div>
                    <div className="text-[11px] font-semibold text-[#FFD23F] leading-tight truncate">
                      {seen ? `HP ${scaled.hp} · ATK ${scaled.atk}` : t(lang, 'notSeenYet')}
                    </div>
                    {seen && (
                      <div className="text-[11px] text-[#34D399] truncate">{eLoc.counterTip}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {showFilters && (
        <WoodModal title={vi ? 'Lọc nhân viên' : 'Filter Staff'} onClose={() => setShowFilters(false)} maxWidth="max-w-lg" lang={lang}>
          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className="text-[12px] font-bold text-[#FFD23F]">{vi ? 'Chi nhánh' : 'Branch'}</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setCountryFilter('all')}
                  className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-bold text-[12px] cursor-pointer btn-3d ${countryFilter === 'all' ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                >
                  {t(lang, 'allLabel')} ({HEROES.length})
                </button>
                {COUNTRIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCountryFilter(c.id)}
                    className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-bold text-[12px] cursor-pointer btn-3d ${countryFilter === c.id ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                  >
                    {c.flag} {getCountryName(lang, c)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[12px] font-bold text-[#FFD23F]">{vi ? 'Vai trò' : 'Role'}</div>
              <div className="flex flex-wrap gap-1.5">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-bold text-[12px] cursor-pointer btn-3d ${roleFilter === r ? 'bg-[#FFB703] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                  >
                    {r === 'all' ? t(lang, 'allLabel') : getRoleName(lang, r)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[12px] font-bold text-[#FFD23F]">{vi ? 'Phẩm chất' : 'Rarity'}</div>
              <div className="flex flex-wrap gap-1.5">
                {RARITIES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setRarityFilter(r)}
                    className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-bold text-[12px] cursor-pointer btn-3d ${rarityFilter === r ? 'bg-[#1CCAD8] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                  >
                    {r === 'all' ? t(lang, 'allLabel') : getRarityName(lang, r)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <TactileButton
                variant="gray"
                onClick={() => {
                  setCountryFilter('all');
                  setRoleFilter('all');
                  setRarityFilter('all');
                }}
                className="flex-1 text-[12px]"
              >
                {vi ? 'Đặt lại' : 'Reset'}
              </TactileButton>
              <TactileButton variant="green" onClick={() => setShowFilters(false)} className="flex-1 text-[13px]">
                {vi ? `Áp dụng (${filteredHeroes.length})` : `Apply (${filteredHeroes.length})`}
              </TactileButton>
            </div>
          </div>
        </WoodModal>
      )}

      {selectedHero && (() => {
        const hLoc = getHeroLocalized(lang, selectedHero);
        const roomDef = ROOM_BY_ID[selectedHero.specialtyRoom];
        const skill = getHeroSkill(selectedHero);
        return (
          <WoodModal title={hLoc.name} onClose={() => setSelectedHero(null)} maxWidth="max-w-lg" lang={lang}>
            <div className="space-y-2">
              <div className="flex items-start gap-2.5">
                <HeroPixelPortrait hero={selectedHero} size={52} goldGlow />
                <div className="space-y-1 text-[12px] min-w-0 flex-1">
                  {sheetTagline(selectedHero.id, lang) && (
                    <div className="italic text-[#E9D5FF]">“{sheetTagline(selectedHero.id, lang)}”</div>
                  )}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <RoleTag role={selectedHero.role} lang={lang} />
                    <RoomRoleTag roomRole={selectedHero.roomRole} lang={lang} />
                    <RarityShield rarity={selectedHero.rarity} size={18} />
                    <span className="text-[#34D399] font-semibold">
                      #{roomDef.order + 1} {getRoomName(lang, roomDef.id, roomDef.defaultName)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#1CCAD8] font-bold tabular-nums">
                      <GameIcon name="shard" className="w-3.5 h-3.5" />{heroShards[selectedHero.id] ?? 0}
                    </span>
                  </div>
                </div>
              </div>
              <div className="card-plum p-2.5 space-y-1 text-[12px] leading-snug">
                <div className="text-[#E9D5FF]">
                  {t(lang, 'skillLabel')}: <strong>{hLoc.skillName}</strong> —{' '}
                  {renderSkillDescSegments(skill, lang).map((seg, i) =>
                    seg.color ? (
                      <span key={i} style={{ color: seg.color }} className="font-bold">{seg.text}</span>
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
          </WoodModal>
        );
      })()}

      {selectedEnemy && (() => {
        const seen = seenEnemies.includes(selectedEnemy.id);
        const eLoc = getEnemyLocalized(lang, selectedEnemy);
        const scaled = getEnemyStats(selectedEnemy.baseHp, selectedEnemy.baseAtk, Math.max(1, playerLevel), activeCountry, false, selectedEnemy.isBoss);
        return (
          <WoodModal title={seen ? eLoc.name : '???'} onClose={() => setSelectedEnemy(null)} maxWidth="max-w-md" lang={lang}>
            <div className="space-y-2 text-[12px] leading-snug">
              <div className="flex items-center gap-2.5">
                <EnemyPortrait enemy={selectedEnemy} seen={seen} size={48} />
                <div>
                  <div className="font-display font-bold text-[14px] text-[#FB7185]">{seen ? eLoc.name : '???'}</div>
                  <div className="text-[12px] font-semibold text-[#FFD23F]">
                    {seen ? `HP ${scaled.hp} · ATK ${scaled.atk} · Lv.${playerLevel}` : t(lang, 'notSeenYet')}
                  </div>
                </div>
              </div>
              {seen ? (
                <div className="card-plum p-2.5 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#1CCAD8]">
                    <span>{t(lang, 'roleUpper')}: {eLoc.roleLabel}</span>
                    <span>· {t(lang, 'toughnessUpper')}: {eLoc.toughness}</span>
                  </div>
                  {enemyDescText(selectedEnemy.id, lang) ? (
                    <p className="text-[#E9D5FF]"><RichText text={enemyDescText(selectedEnemy.id, lang)!} /></p>
                  ) : (
                    <p className="text-[#E9D5FF]">{eLoc.mechanic}</p>
                  )}
                  {enemySkillText(selectedEnemy.id, lang) && (
                    <p className="text-[#FCA5A5]"><RichText text={enemySkillText(selectedEnemy.id, lang)!} /></p>
                  )}
                  <div className="font-bold text-[#34D399]">{t(lang, 'counterUpper')}: {eLoc.counterTip}</div>
                </div>
              ) : (
                <p className="text-[#94A3B8]">{t(lang, 'notSeenDesc')}</p>
              )}
            </div>
          </WoodModal>
        );
      })()}
    </WoodModal>
  );
};
