import React, { useState } from 'react';
import {
  CountryBranchState,
  CountryId,
  HeroRole,
  Language,
  OwnedHero,
  PetId,
  Rarity,
  RoomId,
  RoomRole,
} from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import { COUNTRIES, PETS, COUNTRY_BY_ID } from '../data/countries';
import { ROOM_BY_ID } from '../data/rooms';
import {
  UNLOCK_GEMS,
  formatExactMoney,
  formatMoney,
  gemsForCash,
  getAssignedStaffForRoom,
  getHeroCombatStats,
  heroLevelUpShards,
  heroRecruitCost,
  heroStarUpCash,
  heroStarUpShards,
  heroUnlockCash,
  heroUnlockShardsNeeded,
  heroUpgradeCost,
  roomStaffCap,
} from '../utils/balance';
import { getHeroSkill, renderPassiveDesc, renderSkillDescSegments } from '../utils/passives';
import { sheetBasicText, sheetTagline } from '../data/descriptions';
import { RichText } from './RichText';
import { getCountryName, getHeroLocalized, getRoleName, getRoomName, getRoomRoleName, t } from '../utils/i18n';
import { heroIntroStripPath } from '../canvas/artManifest';
import { GameIcon, HeroPixelPortrait, RarityShield, RoleTag, StatChip, TactileButton, WoodModal, rarityCardClass } from './ChunkyUI';
import { sfx } from '../utils/sound';

interface RosterModalProps {
  lang: Language;
  cash: number;
  gems: number;
  activeCountry: CountryId;
  heroShards: Record<string, number>;
  universalShards: Record<Rarity, number>;
  playerLevel: number;
  activeRoomId: RoomId;
  activeRoomLevel: number;
  branch: CountryBranchState;
  ownedHeroes: Record<string, OwnedHero>;
  unlockedPets: PetId[];
  vipLevel: number;
  onClose: () => void;
  onLevelUpHero: (heroId: string, payWith: 'cash' | 'gems') => void;
  onStarUpHero: (heroId: string, payWith: 'cash' | 'gems') => void;
  onUnlockHero: (heroId: string, payWith: 'cash' | 'gems', assignRoom?: RoomId) => void;
  onRecruitHero: (heroId: string, cost: number, autoAssignRoom?: RoomId) => void;
  onAssignRoom: (heroId: string, roomId: RoomId | null) => void;
  onTogglePet: (petId: PetId) => void;
  onBuyPet: (petId: PetId) => void;
}

const ROLES: ('all' | HeroRole)[] = ['all', 'brawler', 'marksman', 'mage', 'support', 'tank', 'assassin'];
const ROOM_ROLES: ('all' | RoomRole)[] = ['all', 'producer', 'fighter', 'sacrifice'];
const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'heroic'];
const SHARD_COLORS: Record<Rarity, string> = {
  common: '#94A3B8',
  rare: '#3B82F6',
  epic: '#F97316',
  legendary: '#FFD23F',
  heroic: '#EF4444',
};

/** Shard chip: hero portrait on a rarity-colored shard. */
export const ShardChip: React.FC<{ heroId: string; count: number; size?: number }> = ({ heroId, count, size = 28 }) => {
  const hero = HERO_BY_ID[heroId];
  if (!hero) return null;
  return (
    <span className="inline-flex items-center gap-1" title={`${hero.name} ×${count}`}>
      <span
        style={{
          background: `linear-gradient(160deg, ${SHARD_COLORS[hero.rarity]} 0%, #190C2B 130%)`,
          border: `2px solid ${SHARD_COLORS[hero.rarity]}`,
          borderRadius: 8,
          padding: 2,
        }}
        className="inline-flex"
      >
        <HeroPixelPortrait hero={hero} size={size} />
      </span>
      <span className="font-display font-bold text-[12px] text-[#E9D5FF] tabular-nums">×{count}</span>
    </span>
  );
};

export const RosterModal: React.FC<RosterModalProps> = ({
  lang,
  cash,
  gems,
  activeCountry,
  heroShards,
  universalShards,
  playerLevel,
  activeRoomId,
  activeRoomLevel,
  branch,
  ownedHeroes,
  unlockedPets,
  vipLevel,
  onClose,
  onLevelUpHero,
  onStarUpHero,
  onUnlockHero,
  onRecruitHero,
  onAssignRoom,
  onTogglePet,
  onBuyPet,
}) => {
  const vi = lang === 'vi';
  const [subTab, setSubTab] = useState<'staff' | 'pets'>('staff');
  const [roleFilter, setRoleFilter] = useState<'all' | HeroRole>('all');
  const [roomRoleFilter, setRoomRoleFilter] = useState<'all' | RoomRole>('all');
  const [countryFilter, setCountryFilter] = useState<string>('company');
  const [showFilters, setShowFilters] = useState(false);
  const [inspectedHeroId, setInspectedHeroId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'actions' | 'stats'>('actions');

  const activeRoomDef = ROOM_BY_ID[activeRoomId];
  const activeAssigned = getAssignedStaffForRoom(activeRoomId, ownedHeroes);
  const activeCap = roomStaffCap(activeRoomDef, activeRoomLevel);
  const activeRoomOccupied = activeAssigned.length >= activeCap && activeCap > 0;
  // Heroes wiped 07/12/2026: the first-hire card only exists while the
  // 'iron_gate' hero definition does — it returns with the roster rebuild.
  const needFirstGuard = Boolean(HERO_BY_ID['iron_gate']) && !ownedHeroes['iron_gate'];
  const ownedCount = Object.keys(ownedHeroes).length;
  const ownedInCompany = HEROES.filter((h) => h.country === activeCountry && ownedHeroes[h.id]).length;
  const maxPets = vipLevel >= 5 ? 3 : 2;
  const ctf = COUNTRY_BY_ID[activeCountry]?.costMultiplier ?? 1;

  const shardsAvailable = (heroId: string, rarity: Rarity): number => {
    const startIdx = RARITY_ORDER.indexOf(rarity);
    let total = heroShards[heroId] ?? 0;
    for (let i = startIdx; i < RARITY_ORDER.length; i++) total += universalShards[RARITY_ORDER[i]] ?? 0;
    return total;
  };

  const visibleHeroes = HEROES.filter(
    (h) =>
      (roleFilter === 'all' || h.role === roleFilter) &&
      (roomRoleFilter === 'all' || h.roomRole === roomRoleFilter) &&
      (countryFilter === 'all' ||
        (countryFilter === 'company' ? h.country === activeCountry || Boolean(ownedHeroes[h.id]) : h.country === countryFilter)) &&
      (Boolean(ownedHeroes[h.id]) || h.country === activeCountry || h.unlockLevel <= playerLevel + 2)
  );

  const visiblePets = PETS.filter((p) => p.countryId === 'global' || p.countryId === activeCountry || unlockedPets.includes(p.id));
  const activeFilterCount =
    (countryFilter !== 'company' ? 1 : 0) + (roleFilter !== 'all' ? 1 : 0) + (roomRoleFilter !== 'all' ? 1 : 0);

  const inspectedHero = inspectedHeroId ? HERO_BY_ID[inspectedHeroId] : null;

  return (
    <WoodModal title={`${t(lang, 'heroes')} (${ownedCount}/${HEROES.length})`} onClose={onClose} maxWidth="max-w-4xl" lang={lang}>
      <div className="space-y-2">
        {needFirstGuard && (
          <div className="card-gold-glow px-2.5 py-1.5 flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <span className="font-display font-bold text-[13px] text-[#FFD23F] mr-2">{t(lang, 'firstHireTitle')}</span>
              <span className="text-[11px] text-[#E9D5FF]"><RichText text={t(lang, 'firstHireDesc')} /></span>
            </div>
            <TactileButton
              variant={cash >= 50 ? 'green' : 'gray'}
              disabled={cash < 50}
              onClick={() => onRecruitHero('iron_gate', 50, 'security')}
              className="!px-2.5 !py-1 !min-h-[28px] text-[12px]"
            >
              {t(lang, 'hireGuardBtn')}
            </TactileButton>
          </div>
        )}

        {/* Top bar: Sub-tabs + Universal shards + Filter button */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => { sfx.click(); setSubTab('staff'); }}
              className={`px-3 py-1 border-2 border-[#09040F] font-display font-bold text-[13px] cursor-pointer btn-3d ${
                subTab === 'staff'
                  ? 'bg-[#3A2560] text-[#FFD23F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              {t(lang, 'staffTabLabel')} ({visibleHeroes.length})
            </button>
            <button
              onClick={() => { sfx.click(); setSubTab('pets'); }}
              className={`px-3 py-1 border-2 border-[#09040F] font-display font-bold text-[13px] cursor-pointer btn-3d ${
                subTab === 'pets'
                  ? 'bg-gradient-to-b from-[#34C759] to-[#1E8E3E] text-white'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              {t(lang, 'guildMascots')} ({branch.equippedPets.length}/{maxPets})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="card-plum px-2 py-1 flex items-center gap-2 text-[11px]">
              <span className="font-bold text-[#FFD23F] hidden sm:inline">{t(lang, 'universalShards')}:</span>
              {RARITY_ORDER.map((r) => (
                <span key={r} className="inline-flex items-center gap-0.5 font-bold text-[#E9D5FF] tabular-nums">
                  <RarityShield rarity={r} size={14} />×{universalShards[r] ?? 0}
                </span>
              ))}
            </div>
            {subTab === 'staff' && (
              <TactileButton variant="blue" onClick={() => setShowFilters(true)} className="!px-2.5 !py-1 !min-h-[30px] text-[12px]">
                {vi ? 'Bộ lọc' : 'Filters'}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </TactileButton>
            )}
          </div>
        </div>

        {subTab === 'pets' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {visiblePets.map((p) => {
              const unlocked = unlockedPets.includes(p.id);
              const equipped = branch.equippedPets.includes(p.id);
              const price = Math.round(p.priceCash * ctf);
              const levelOk = playerLevel >= p.unlockLevel;
              return (
                <div key={p.id} className={`flex items-center justify-between gap-2 p-2.5 ${equipped ? 'card-gold-glow' : 'card-plum'}`}>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-bold text-[14px] text-[#F4ECFF] text-stroke-sm truncate">{p.name}</span>
                      <RarityShield rarity={p.rarity} size={15} />
                    </div>
                    <div className="text-[11px] text-[#B8A6D9] leading-snug">
                      {lang === 'vi' ? p.bonusDescVi : p.bonusDesc}
                    </div>
                    {!unlocked && (
                      <div className="text-[11px] font-bold text-[#FFD23F]">
                        {levelOk ? formatMoney(price) : `${t(lang, 'level')} ${p.unlockLevel}`}
                      </div>
                    )}
                  </div>
                  {unlocked ? (
                    <TactileButton
                      variant={equipped ? 'red' : 'green'}
                      onClick={() => onTogglePet(p.id)}
                      className="!px-2.5 !py-1 !min-h-[28px] text-[11px] shrink-0"
                    >
                      {equipped ? t(lang, 'removeBtn') : t(lang, 'equipBtn')}
                    </TactileButton>
                  ) : (
                    <TactileButton
                      variant={levelOk && cash >= price ? 'gold' : 'gray'}
                      disabled={!levelOk || cash < price}
                      onClick={() => onBuyPet(p.id)}
                      className="!px-2.5 !py-1 !min-h-[28px] text-[11px] shrink-0"
                    >
                      {t(lang, 'buyBtn')}
                    </TactileButton>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {visibleHeroes.map((hero) => {
              const owned = ownedHeroes[hero.id];
              const stats = owned ? getHeroCombatStats(hero, owned) : null;
              const shardsOwned = heroShards[hero.id] ?? 0;
              const shardsAvail = shardsAvailable(hero.id, hero.rarity);
              const unlockShardsNeeded = heroUnlockShardsNeeded(hero.rarity);
              const isHighTier = hero.rarity === 'legendary' || hero.rarity === 'heroic';
              const inActiveRoom = owned?.assignedRoomId === activeRoomId;
              const isSignature = hero.id === activeRoomDef.signatureHeroId;
              const hLoc = getHeroLocalized(lang, hero);
              const recruitCost = heroRecruitCost(hero, ownedInCompany);

              return (
                <div
                  key={hero.id}
                  onClick={() => {
                    sfx.click();
                    setDetailTab('actions');
                    setInspectedHeroId(hero.id);
                  }}
                  className={`p-2 flex flex-col justify-between gap-1.5 cursor-pointer hover:brightness-110 transition ${rarityCardClass(hero.rarity)} ${owned ? '' : 'opacity-90'}`}
                >
                  <div className="flex flex-col items-center gap-1 text-center">
                    <HeroPixelPortrait hero={hero} size={56} locked={!owned} isNew={Boolean(owned && owned.level === 1)} goldGlow={Boolean(owned && isHighTier)} />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center justify-center gap-1">
                        <span className="font-display font-bold text-[13px] text-[#F4ECFF] text-stroke-sm truncate leading-tight">
                          {hLoc.name}
                        </span>
                        {isSignature && <span className="text-[11px] text-[#FFD23F] shrink-0">★</span>}
                      </div>
                      <div className="flex items-center justify-center gap-1 flex-wrap">
                        <RoleTag role={hero.role} lang={lang} />
                        {owned && (
                          <span className="text-[11px] font-bold text-[#E9D5FF] tabular-nums">
                            Lv.{owned.level} · {'★'.repeat(owned.stars)}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#B8A6D9] truncate leading-tight">
                        {stats ? (
                          <span className="inline-flex items-center justify-center gap-2">
                            <span>⚡{stats.power}</span>
                            <span>{owned?.assignedRoomId ? getRoomName(lang, owned.assignedRoomId, ROOM_BY_ID[owned.assignedRoomId]?.defaultName ?? '') : t(lang, 'available')}</span>
                          </span>
                        ) : (
                          <span>
                            {getRoomName(lang, hero.specialtyRoom, ROOM_BY_ID[hero.specialtyRoom]?.defaultName ?? '')}{unlockShardsNeeded > 0 ? ` · ${shardsAvail}/${unlockShardsNeeded} Mảnh` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-0.5" onClick={(e) => e.stopPropagation()}>
                    <ShardChip heroId={hero.id} count={shardsOwned} size={20} />
                    {owned ? (
                      <TactileButton
                        variant={inActiveRoom ? 'red' : activeRoomOccupied ? 'gray' : 'green'}
                        disabled={activeCap === 0}
                        onClick={() => onAssignRoom(hero.id, inActiveRoom ? null : activeRoomId)}
                        className="!px-2 !py-0.5 !min-h-[26px] text-[11px] shrink-0"
                      >
                        {inActiveRoom ? t(lang, 'removeBtn') : t(lang, 'assignBtn')}
                      </TactileButton>
                    ) : hero.country === activeCountry ? (
                      <TactileButton
                        variant={cash >= recruitCost ? 'blue' : 'gray'}
                        disabled={cash < recruitCost}
                        onClick={() => onRecruitHero(hero.id, recruitCost, activeRoomId)}
                        className="!px-2 !py-0.5 !min-h-[26px] text-[11px] shrink-0"
                      >
                        {t(lang, 'hireBtn')} {formatMoney(recruitCost)}
                      </TactileButton>
                    ) : (
                      <TactileButton
                        variant="gold"
                        onClick={() => {
                          setDetailTab('actions');
                          setInspectedHeroId(hero.id);
                        }}
                        className="!px-2 !py-0.5 !min-h-[26px] text-[11px] shrink-0"
                      >
                        {vi ? 'Chi tiết' : 'Details'}
                      </TactileButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sub-panel: Filters */}
      {showFilters && (
        <WoodModal title={vi ? 'Lọc nhân viên' : 'Filter Roster'} onClose={() => setShowFilters(false)} maxWidth="max-w-lg" lang={lang}>
          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className="text-[12px] font-bold text-[#FFD23F]">{vi ? 'Chi nhánh' : 'Company'}</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setCountryFilter('company')}
                  className={`px-2.5 py-1 border-2 font-display font-bold text-[12px] cursor-pointer btn-3d ${countryFilter === 'company' ? 'bg-[#34C759] text-[#09040F] border-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'}`}
                >
                  {t(lang, 'thisCompany')}
                </button>
                <button
                  onClick={() => setCountryFilter('all')}
                  className={`px-2.5 py-1 border-2 font-display font-bold text-[12px] cursor-pointer btn-3d ${countryFilter === 'all' ? 'bg-[#34C759] text-[#09040F] border-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'}`}
                >
                  {t(lang, 'allLabel')}
                </button>
                {COUNTRIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCountryFilter(c.id)}
                    className={`px-2.5 py-1 border-2 font-display font-bold text-[12px] cursor-pointer btn-3d ${countryFilter === c.id ? 'bg-[#34C759] text-[#09040F] border-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'}`}
                  >
                    {c.flag} {getCountryName(lang, c)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[12px] font-bold text-[#FFD23F]">{vi ? 'Vai trò chiến đấu' : 'Combat Role'}</div>
              <div className="flex flex-wrap gap-1.5">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1 border-2 font-display font-bold text-[12px] cursor-pointer btn-3d ${roleFilter === r ? 'bg-[#FFB703] text-[#09040F] border-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'}`}
                  >
                    {r === 'all' ? t(lang, 'allLabel') : getRoleName(lang, r)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[12px] font-bold text-[#FFD23F]">{vi ? 'Vai trò phòng' : 'Room Role'}</div>
              <div className="flex flex-wrap gap-1.5">
                {ROOM_ROLES.map((rr) => (
                  <button
                    key={rr}
                    onClick={() => setRoomRoleFilter(rr)}
                    className={`px-2.5 py-1 border-2 font-display font-bold text-[12px] cursor-pointer btn-3d ${roomRoleFilter === rr ? 'bg-[#1CCAD8] text-[#09040F] border-[#09040F]' : 'bg-[#190D2B] text-[#B8A6D9] border-[#09040F]'}`}
                  >
                    {rr === 'all' ? t(lang, 'allLabel') : getRoomRoleName(lang, rr)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <TactileButton
                variant="gray"
                onClick={() => {
                  setCountryFilter('company');
                  setRoleFilter('all');
                  setRoomRoleFilter('all');
                }}
                className="flex-1 text-[12px]"
              >
                {vi ? 'Đặt lại' : 'Reset'}
              </TactileButton>
              <TactileButton variant="green" onClick={() => setShowFilters(false)} className="flex-1 text-[13px]">
                {vi ? `Áp dụng (${visibleHeroes.length})` : `Apply (${visibleHeroes.length})`}
              </TactileButton>
            </div>
          </div>
        </WoodModal>
      )}

      {/* Sub-panel: Hero Upgrade & Skill Detail */}
      {inspectedHero && (() => {
        const hero = inspectedHero;
        const owned = ownedHeroes[hero.id];
        const stats = owned ? getHeroCombatStats(hero, owned) : null;
        const shardsAvail = shardsAvailable(hero.id, hero.rarity);
        const unlockShardsNeeded = heroUnlockShardsNeeded(hero.rarity);
        const unlockCashCost = heroUnlockCash(hero.rarity, hero.country);
        const unlockGemCost = UNLOCK_GEMS[hero.rarity];
        const canUnlock = !owned && shardsAvail >= unlockShardsNeeded;
        const recruitCost = heroRecruitCost(hero, ownedInCompany);
        const levelShardsNeeded = owned ? heroLevelUpShards(owned.level, hero.rarity) : 0;
        const levelCashCost = owned ? heroUpgradeCost(hero, owned.level) : 0;
        const levelGemCost = gemsForCash(levelCashCost, hero.country);
        const canLevelUp = Boolean(owned && owned.level < 20 && shardsAvail >= levelShardsNeeded);
        const levelTargetText = owned && owned.level < 20
          ? t(lang, 'upgradeToLevel').replace('{from}', String(owned.level)).replace('{to}', String(owned.level + 1))
          : t(lang, 'maxLevelLabel');
        const levelBlockedReason = !owned
          ? ''
          : owned.level >= 20
            ? t(lang, 'maxLevelLabel')
            : shardsAvail < levelShardsNeeded
              ? t(lang, 'err_insufficient_shards')
              : cash < levelCashCost
                ? t(lang, 'needMoreCash').replace('{amount}', formatExactMoney(levelCashCost - cash, lang))
                : '';
        const starShardsNeeded = owned ? heroStarUpShards(owned.stars, hero.rarity) : 0;
        const starCashCost = owned ? heroStarUpCash(hero.rarity, owned.stars, hero.country) : 0;
        const canStarUp = Boolean(owned && owned.stars < 5 && shardsAvail >= starShardsNeeded);
        const isHighTier = hero.rarity === 'legendary' || hero.rarity === 'heroic';
        const inActiveRoom = owned?.assignedRoomId === activeRoomId;
        const isSignature = hero.id === activeRoomDef.signatureHeroId;
        const hLoc = getHeroLocalized(lang, hero);
        const introStrip = heroIntroStripPath(hero.id);
        const skill = getHeroSkill(hero);
        const skillSegments = renderSkillDescSegments(skill, lang);

        return (
          <WoodModal title={hLoc.name} onClose={() => setInspectedHeroId(null)} maxWidth="max-w-md" lang={lang}>
            <div className="space-y-2.5">
              <div className="flex flex-col items-center gap-2 text-center">
                {introStrip ? (
                  <div className="w-[260px] h-[260px] overflow-hidden rounded-[10px] border-2 border-[#09040F] bg-[#160D24]">
                    <img
                      src={introStrip}
                      alt=""
                      draggable={false}
                      style={{ width: '600%', height: '100%', maxWidth: 'none', imageRendering: 'pixelated' }}
                      className="hero-intro-img"
                    />
                  </div>
                ) : (
                  <HeroPixelPortrait hero={hero} size={64} locked={!owned} isNew={Boolean(owned && owned.level === 1)} goldGlow={Boolean(owned && isHighTier)} />
                )}
                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    <span className="font-display font-bold text-[15px] text-[#F4ECFF] text-stroke-sm leading-tight">
                      {hLoc.name}
                    </span>
                    <RarityShield rarity={hero.rarity} size={16} />
                    {isSignature && <span className="text-[11px] font-bold text-[#FFD23F]">★ {t(lang, 'signatureWord')}</span>}
                  </div>
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    <RoleTag role={hero.role} lang={lang} />
                  </div>
                  <div className="text-[12px] text-[#B8A6D9]">
                    {getRoomName(lang, hero.specialtyRoom, ROOM_BY_ID[hero.specialtyRoom]?.defaultName ?? '')}
                    {owned && ` · Lv.${owned.level}/20 · ${'★'.repeat(owned.stars)}`}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <ShardChip heroId={hero.id} count={heroShards[hero.id] ?? 0} size={22} />
                    {!owned && unlockShardsNeeded > 0 && <span className="text-[12px] font-bold text-[#1CCAD8]">{shardsAvail}/{unlockShardsNeeded}</span>}
                  </div>
                </div>
              </div>

              <div className="flex gap-1.5">
                <button
                  onClick={() => setDetailTab('actions')}
                  className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${detailTab === 'actions' ? 'bg-[#FFD23F] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
                >
                  {vi ? 'Nâng cấp & Bố trí' : 'Upgrade & Assign'}
                </button>
                <button
                  onClick={() => setDetailTab('stats')}
                  className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${detailTab === 'stats' ? 'bg-[#1CCAD8] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
                >
                  {vi ? 'Kỹ năng & Chỉ số' : 'Skills & Stats'}
                </button>
              </div>

              {detailTab === 'actions' ? (
                <div className="card-plum p-2.5 space-y-2">
                  {!owned ? (
                    <div className="flex flex-wrap gap-1.5">
                      <TactileButton
                        variant={canUnlock && cash >= unlockCashCost ? 'green' : 'gray'}
                        disabled={!canUnlock || cash < unlockCashCost}
                        onClick={() => onUnlockHero(hero.id, 'cash', activeRoomId)}
                        className="!px-2.5 !py-1 text-[12px]"
                      >
                        {t(lang, 'unlockBtn')} {formatMoney(unlockCashCost)}
                      </TactileButton>
                      <TactileButton
                        variant={canUnlock && gems >= unlockGemCost ? 'gold' : 'gray'}
                        disabled={!canUnlock || gems < unlockGemCost}
                        onClick={() => onUnlockHero(hero.id, 'gems', activeRoomId)}
                        className="!px-2.5 !py-1 text-[12px]"
                      >
                        <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="lock" className="w-3.5 h-3.5" /><GameIcon name="gem" className="w-3.5 h-3.5" />{unlockGemCost}</span>
                      </TactileButton>
                      {hero.country === activeCountry && (
                        <TactileButton
                          variant={cash >= recruitCost ? 'blue' : 'gray'}
                          disabled={cash < recruitCost}
                          onClick={() => onRecruitHero(hero.id, recruitCost, activeRoomId)}
                          className="!px-2.5 !py-1 text-[12px]"
                        >
                          {t(lang, 'hireBtn')} {formatMoney(recruitCost)}
                        </TactileButton>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        <TactileButton
                          variant={inActiveRoom ? 'red' : activeRoomOccupied ? 'gray' : 'green'}
                          disabled={activeCap === 0}
                          onClick={() => onAssignRoom(hero.id, inActiveRoom ? null : activeRoomId)}
                          className="!px-2.5 !py-1 text-[12px]"
                        >
                          {inActiveRoom ? t(lang, 'removeBtn') : `${t(lang, 'assignBtn')} ${getRoomName(lang, activeRoomId, activeRoomDef.defaultName)}`}
                        </TactileButton>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <TactileButton
                          variant={canLevelUp && cash >= levelCashCost ? 'blue' : 'gray'}
                          disabled={!canLevelUp || cash < levelCashCost}
                          onClick={() => onLevelUpHero(hero.id, 'cash')}
                          className="!px-2.5 !py-1 text-[12px]"
                        >
                          <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap"><GameIcon name="levelUp" className="w-3.5 h-3.5" />{levelTargetText} · {formatMoney(levelCashCost)}{levelShardsNeeded > 0 ? ` · ${levelShardsNeeded} Mảnh` : ''}</span>
                        </TactileButton>
                        <TactileButton
                          variant={canLevelUp && gems >= levelGemCost ? 'gold' : 'gray'}
                          disabled={!canLevelUp || gems < levelGemCost}
                          onClick={() => onLevelUpHero(hero.id, 'gems')}
                          className="!px-2.5 !py-1 text-[12px]"
                        >
                          <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap"><GameIcon name="levelUp" className="w-3.5 h-3.5" />{levelTargetText} · <GameIcon name="gem" className="w-3.5 h-3.5" />{levelGemCost}</span>
                        </TactileButton>
                      </div>
                      {levelBlockedReason && (
                        <div className="text-[11px] font-semibold text-[#FB7185]">{levelBlockedReason}</div>
                      )}
                      {owned.stars < 5 && (
                        <TactileButton
                          variant={canStarUp && cash >= starCashCost ? 'gold' : 'gray'}
                          disabled={!canStarUp || cash < starCashCost}
                          onClick={() => onStarUpHero(hero.id, 'cash')}
                          className="!px-2.5 !py-1 text-[12px]"
                        >
                          <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="star" className="w-3.5 h-3.5" />{t(lang, 'upgradeBtn')} ★ · {formatMoney(starCashCost)}{starShardsNeeded > 0 ? ` · ${starShardsNeeded} Mảnh` : ''}</span>
                        </TactileButton>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="card-plum p-2.5 space-y-1.5 text-[12px] leading-snug">
                  <div className="font-display font-bold text-[13px] text-[#FFD23F]">
                    ⚡ {lang === 'vi' ? hero.skillNameVi : hero.skillName}
                  </div>
                  <div className="text-[#E9D5FF]">
                    {skillSegments.map((seg, i) =>
                      seg.color ? <span key={i} style={{ color: seg.color }} className="font-bold">{seg.text}</span> : <span key={i}>{seg.text}</span>
                    )}
                  </div>
                  {sheetTagline(hero.id, lang) && (
                    <div className="text-[11px] italic text-[#E9D5FF]">“{sheetTagline(hero.id, lang)}”</div>
                  )}
                  {sheetBasicText(hero.id, lang) && (
                    <div className="text-[11px] text-[#B8A6D9]">
                      <span className="font-bold text-[#E9D5FF]">{t(lang, 'basicLabel')}: </span>
                      <RichText text={sheetBasicText(hero.id, lang)!} />
                    </div>
                  )}
                  <div className="text-[11px] text-[#FFE89E]">{renderPassiveDesc(hero.id, lang)}</div>
                  {stats && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 border-t border-[#3B2161]">
                      <StatChip icon="heart" value={stats.hp} label="HP" color="#FF6B5E" iconClass="w-3.5 h-3.5" textClass="text-[12px]" />
                      <StatChip icon="sword" value={stats.atk} label="ATK" color="#FB7185" iconClass="w-3.5 h-3.5" textClass="text-[12px]" />
                      <StatChip icon="income" value={`${formatMoney(stats.income)}/s`} label={t(lang, 'incomeWord')} color="#FFD23F" iconClass="w-3.5 h-3.5" textClass="text-[12px]" />
                      <StatChip icon="crit" value={`${Math.round(stats.crit * 100)}%`} label={t(lang, 'critWord')} color="#FF7A00" iconClass="w-3.5 h-3.5" textClass="text-[12px]" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </WoodModal>
        );
      })()}
    </WoodModal>
  );
};
