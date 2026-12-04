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
  UNLOCK_SHARDS,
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
  heroUpgradeCost,
  roomStaffCap,
} from '../utils/balance';
import { getHeroSkill, renderPassiveDesc, renderSkillDescSegments } from '../utils/passives';
import { sheetBasicText, sheetTagline } from '../data/descriptions';
import { RichText } from './RichText';
import { getCountryName, getHeroLocalized, getRoleName, getRoomName, getRoomRoleName, t } from '../utils/i18n';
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
const RARITY_ORDER: Rarity[] = ['rare', 'epic', 'legendary', 'heroic'];
const SHARD_COLORS: Record<Rarity, string> = {
  rare: '#3B82F6',
  epic: '#F97316',
  legendary: '#FFD23F',
  heroic: '#EF4444',
};

/** Shard chip: hero portrait on a rarity-colored shard. */
export const ShardChip: React.FC<{ heroId: string; count: number; size?: number }> = ({ heroId, count, size = 40 }) => {
  const hero = HERO_BY_ID[heroId];
  if (!hero) return null;
  return (
    <span className="inline-flex items-center gap-1" title={`${hero.name} ×${count}`}>
      <span
        style={{
          background: `linear-gradient(160deg, ${SHARD_COLORS[hero.rarity]} 0%, #190C2B 130%)`,
          border: `2.5px solid ${SHARD_COLORS[hero.rarity]}`,
          borderRadius: 12,
          padding: 3,
        }}
        className="inline-flex"
      >
        <HeroPixelPortrait hero={hero} size={size} />
      </span>
      <span className="font-display font-extrabold text-[22px] text-[#E9D5FF] tabular-nums">×{count}</span>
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
  const [roleFilter, setRoleFilter] = useState<'all' | HeroRole>('all');
  const [roomRoleFilter, setRoomRoleFilter] = useState<'all' | RoomRole>('all');
  const [countryFilter, setCountryFilter] = useState<string>('company');
  const [expandedHero, setExpandedHero] = useState<string | null>(null);

  const activeRoomDef = ROOM_BY_ID[activeRoomId];
  const activeAssigned = getAssignedStaffForRoom(activeRoomId, ownedHeroes);
  const activeCap = roomStaffCap(activeRoomDef, activeRoomLevel);
  const needFirstGuard = !ownedHeroes['iron_gate'];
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

  return (
    <WoodModal title={`${t(lang, 'heroes')} (${ownedCount}/${HEROES.length})`} onClose={onClose} maxWidth="max-w-4xl" lang={lang}>
      <div className="space-y-4">
        {needFirstGuard && (
          <div className="card-gold-glow p-3 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="font-display font-extrabold text-[32px] text-[#FFD23F] text-stroke-sm">
                {t(lang, 'firstHireTitle')}
              </div>
              <div className="text-[21px] text-[#E9D5FF]"><RichText text={t(lang, 'firstHireDesc')} /></div>
            </div>
            <TactileButton
              variant={cash >= 50 ? 'green' : 'gray'}
              disabled={cash < 50}
              onClick={() => onRecruitHero('iron_gate', 50, 'security')}
            >
              {t(lang, 'hireGuardBtn')}
            </TactileButton>
          </div>
        )}

        {/* Universal shards wallet */}
        <div className="card-plum p-3 flex flex-wrap items-center gap-3">
          <span className="font-display font-extrabold text-[24px] text-[#FFD23F]">{t(lang, 'universalShards')}</span>
          {RARITY_ORDER.map((r) => (
            <span key={r} className="flex items-center gap-1 text-[19px] font-bold text-[#E9D5FF]">
              <RarityShield rarity={r} size={20} /> ×{universalShards[r] ?? 0}
            </span>
          ))}
        </div>

        {/* Pets */}
        <div className="card-plum p-3">
          <div className="font-display font-extrabold text-[28px] text-[#FFD23F] text-stroke-sm mb-2">
            {t(lang, 'guildMascots')} {branch.equippedPets.length}/{maxPets}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {visiblePets.map((p) => {
              const unlocked = unlockedPets.includes(p.id);
              const equipped = branch.equippedPets.includes(p.id);
              const price = Math.round(p.priceCash * ctf);
              const levelOk = playerLevel >= p.unlockLevel;
              return (
                <div key={p.id} className={`flex items-center justify-between gap-2 p-2 ${equipped ? 'card-gold-glow' : 'card-plum'}`}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-extrabold text-[26px] text-[#F4ECFF] text-stroke-sm">{p.name}</span>
                      <RarityShield rarity={p.rarity} size={18} />
                    </div>
                    <div className="text-[18px] text-[#B8A6D9] leading-tight">
                      {lang === 'vi' ? p.bonusDescVi : p.bonusDesc}
                    </div>
                    {!unlocked && (
                      <div className="text-[18px] font-bold text-[#FFD23F]">
                        {levelOk ? formatMoney(price) : `${t(lang, 'level')} ${p.unlockLevel}`}
                      </div>
                    )}
                  </div>
                  {unlocked ? (
                    <TactileButton
                      variant={equipped ? 'red' : 'green'}
                      onClick={() => onTogglePet(p.id)}
                      className="!px-2.5 !py-1 text-[19px] shrink-0"
                    >
                      {equipped ? t(lang, 'removeBtn') : t(lang, 'equipBtn')}
                    </TactileButton>
                  ) : (
                    <TactileButton
                      variant={levelOk && cash >= price ? 'gold' : 'gray'}
                      disabled={!levelOk || cash < price}
                      onClick={() => onBuyPet(p.id)}
                      className="!px-2.5 !py-1 text-[19px] shrink-0"
                    >
                      {t(lang, 'buyBtn')}
                    </TactileButton>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Filters */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            <button
              onClick={() => setCountryFilter('company')}
              className={`px-2.5 py-1 border-2 font-display font-extrabold text-[22px] cursor-pointer btn-3d ${countryFilter === 'company' ? 'bg-[#34C759] text-[#09040F] border-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'}`}
            >
              {t(lang, 'thisCompany')}
            </button>
            <button
              onClick={() => setCountryFilter('all')}
              className={`px-2.5 py-1 border-2 font-display font-extrabold text-[22px] cursor-pointer btn-3d ${countryFilter === 'all' ? 'bg-[#34C759] text-[#09040F] border-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'}`}
            >
              {t(lang, 'allLabel')}
            </button>
            {COUNTRIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCountryFilter(c.id)}
                className={`px-2.5 py-1 border-2 font-display font-extrabold text-[22px] cursor-pointer btn-3d ${countryFilter === c.id ? 'bg-[#34C759] text-[#09040F] border-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'}`}
              >
                {c.flag} {getCountryName(lang, c)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {ROLES.map((r) => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1 border-2 font-display font-extrabold text-[24px] uppercase cursor-pointer btn-3d ${roleFilter === r ? 'bg-[#FFB703] text-[#09040F] border-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'}`}
                >
                  {r === 'all' ? t(lang, 'allLabel') : getRoleName(lang, r)}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {ROOM_ROLES.map((rr) => (
                <button
                  key={rr}
                  onClick={() => setRoomRoleFilter(rr)}
                  className={`px-2 py-1 border-2 font-display font-extrabold text-[22px] uppercase cursor-pointer btn-3d ${roomRoleFilter === rr ? 'bg-[#1CCAD8] text-[#09040F] border-[#09040F]' : 'bg-[#190D2B] text-[#B8A6D9] border-[#09040F]'}`}
                >
                  {rr === 'all' ? t(lang, 'allLabel') : getRoomRoleName(lang, rr)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Staff cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {visibleHeroes.map((hero) => {
            const owned = ownedHeroes[hero.id];
            const stats = owned ? getHeroCombatStats(hero, owned) : null;
            const shardsOwned = heroShards[hero.id] ?? 0;
            const shardsAvail = shardsAvailable(hero.id, hero.rarity);
            const unlockShardsNeeded = UNLOCK_SHARDS[hero.rarity];
            const unlockCashCost = heroUnlockCash(hero.rarity, hero.country);
            const unlockGemCost = UNLOCK_GEMS[hero.rarity];
            const canUnlock = !owned && shardsAvail >= unlockShardsNeeded;
            const recruitCost = heroRecruitCost(hero, ownedInCompany);
            const levelShardsNeeded = owned ? heroLevelUpShards(owned.level, hero.rarity) : 0;
            const levelCashCost = owned ? heroUpgradeCost(hero, owned.level) : 0;
            const levelGemCost = gemsForCash(levelCashCost, hero.country);
            const canLevelUp = Boolean(owned && owned.level < 20 && shardsAvail >= levelShardsNeeded);
            // Hero level-up is single-step: show the exact target level and,
            // when blocked, why (max level / missing shards / missing cash).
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
            const starShardsNeeded = owned ? heroStarUpShards(owned.stars) : 0;
            const starCashCost = owned ? heroStarUpCash(hero.rarity, owned.stars, hero.country) : 0;
            const starGemCost = gemsForCash(starCashCost, hero.country);
            const canStarUp = Boolean(owned && owned.stars < 5 && shardsAvail >= starShardsNeeded);
            const isHighTier = hero.rarity === 'legendary' || hero.rarity === 'heroic';
            const inActiveRoom = owned?.assignedRoomId === activeRoomId;
            const isSignature = hero.id === activeRoomDef.signatureHeroId;
            const hLoc = getHeroLocalized(lang, hero);
            const expanded = expandedHero === hero.id;
            const skill = getHeroSkill(hero);
            const skillSegments = renderSkillDescSegments(skill, lang);

            return (
              <div key={hero.id} className={`relative p-3 ${rarityCardClass(hero.rarity)} ${owned ? '' : 'opacity-90'}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <HeroPixelPortrait hero={hero} size={56} locked={!owned} isNew={Boolean(owned && owned.level === 1)} goldGlow={Boolean(owned && isHighTier)} />
                  <div className="flex-1 min-w-[180px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display font-extrabold text-[26px] text-[#F4ECFF] text-stroke-sm leading-tight">{hLoc.name}</span>
                      <RoleTag role={hero.role} lang={lang} />
                      {isSignature && <span className="text-[18px] font-display font-extrabold text-[#FFD23F]">★ {t(lang, 'signatureWord')}</span>}
                    </div>
                    <div className="text-[18px] text-[#B8A6D9] leading-tight">
                      {getRoomName(lang, hero.specialtyRoom, ROOM_BY_ID[hero.specialtyRoom]?.defaultName ?? '')}
                      {stats && (
                        <StatChip icon="power" value={stats.power} label={t(lang, 'powerWord')} color="#C084FC" iconClass="w-6 h-6" textClass="text-[18px]" className="ml-2 align-middle" />
                      )}
                      {owned && (
                        <span className="ml-2 inline-flex items-center gap-1 align-middle">
                          <StatChip icon="levelUp" value={owned.level} label={lang === 'vi' ? 'Cấp' : 'Level'} color="#E9D5FF" iconClass="w-6 h-6" textClass="text-[18px]" />
                          <span className="inline-flex items-center" aria-label={`${owned.stars}★`}>
                            {Array.from({ length: owned.stars }).map((_, i) => (
                              <GameIcon key={i} name="star" className="w-4 h-4" />
                            ))}
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <ShardChip heroId={hero.id} count={shardsOwned} size={26} />
                      {!owned && (
                        <span className="text-[18px] font-bold text-[#B8A6D9]">
                          {shardsAvail}/{unlockShardsNeeded}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => { sfx.click(); setExpandedHero(expanded ? null : hero.id); }}
                    className="px-2 py-1 border-2 border-[#09040F] bg-[#28173F] text-[#E9D5FF] font-display font-extrabold text-[20px] cursor-pointer btn-3d shrink-0"
                  >
                    {expanded ? '▲' : '▼'} {t(lang, 'skillWord')}
                  </button>
                </div>

                {expanded && (
                  <div className="mt-2 bg-[#12081F] border border-[#09040F] p-2 space-y-1">
                    <div className="font-display font-extrabold text-[22px] text-[#FFD23F]">
                      ⚡ {lang === 'vi' ? hero.skillNameVi : hero.skillName}
                    </div>
                    <div className="text-[18px] text-[#E9D5FF] leading-tight">
                      {skillSegments.map((seg, i) =>
                        seg.color ? (
                          <span key={i} style={{ color: seg.color }} className="font-extrabold">{seg.text}</span>
                        ) : (
                          <span key={i}>{seg.text}</span>
                        )
                      )}
                    </div>
                    {sheetTagline(hero.id, lang) && (
                      <div className="text-[18px] italic text-[#E9D5FF] leading-tight">“{sheetTagline(hero.id, lang)}”</div>
                    )}
                    {sheetBasicText(hero.id, lang) && (
                      <div className="text-[18px] text-[#B8A6D9] leading-tight">
                        <span className="font-display font-extrabold text-[#E9D5FF]">{t(lang, 'basicLabel')}: </span>
                        <RichText text={sheetBasicText(hero.id, lang)!} />
                      </div>
                    )}
                    <div className="text-[18px] text-[#B8A6D9] leading-tight">
                      {renderPassiveDesc(hero.id, lang)}
                    </div>
                    {stats && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <StatChip icon="heart" value={stats.hp} label="HP" color="#FF6B5E" iconClass="w-6 h-6" textClass="text-[18px]" />
                        <StatChip icon="sword" value={stats.atk} label="ATK" color="#FB7185" iconClass="w-6 h-6" textClass="text-[18px]" />
                        <StatChip icon="income" value={`${formatMoney(stats.income)}/s`} label={t(lang, 'incomeWord')} color="#FFD23F" iconClass="w-6 h-6" textClass="text-[18px]" />
                        <StatChip icon="crit" value={`${Math.round(stats.crit * 100)}%`} label={t(lang, 'critWord')} color="#FF7A00" iconClass="w-6 h-6" textClass="text-[18px]" />
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {!owned && (
                    <>
                      <TactileButton
                        variant={canUnlock && cash >= unlockCashCost ? 'green' : 'gray'}
                        disabled={!canUnlock || cash < unlockCashCost}
                        onClick={() => onUnlockHero(hero.id, 'cash', activeRoomId)}
                        className="!px-2.5 !py-1 text-[18px]"
                      >
                        {t(lang, 'unlockBtn')} {formatMoney(unlockCashCost)}
                      </TactileButton>
                      <TactileButton
                        variant={canUnlock && gems >= unlockGemCost ? 'gold' : 'gray'}
                        disabled={!canUnlock || gems < unlockGemCost}
                        onClick={() => onUnlockHero(hero.id, 'gems', activeRoomId)}
                        className="!px-2.5 !py-1 text-[18px]"
                      >
                        <span className="inline-flex items-center gap-1.5 tabular-nums"><GameIcon name="lock" className="w-5 h-5" /><GameIcon name="gem" className="w-5 h-5" />{unlockGemCost}</span>
                      </TactileButton>
                      {hero.country === activeCountry && (
                        <TactileButton
                          variant={cash >= recruitCost ? 'blue' : 'gray'}
                          disabled={cash < recruitCost}
                          onClick={() => onRecruitHero(hero.id, recruitCost, activeRoomId)}
                          className="!px-2.5 !py-1 text-[18px]"
                        >
                          {t(lang, 'hireBtn')} {formatMoney(recruitCost)}
                        </TactileButton>
                      )}
                    </>
                  )}
                  {owned && (
                    <>
                      <TactileButton
                        variant={inActiveRoom ? 'red' : 'green'}
                        disabled={!inActiveRoom && activeAssigned.length >= activeCap && activeCap > 0}
                        onClick={() => onAssignRoom(hero.id, inActiveRoom ? null : activeRoomId)}
                        className="!px-2.5 !py-1 text-[18px]"
                      >
                        {inActiveRoom ? t(lang, 'removeBtn') : `${t(lang, 'assignBtn')} ${getRoomName(lang, activeRoomId, activeRoomDef.defaultName)}`}
                      </TactileButton>
                      <span className="inline-flex flex-col items-center gap-0.5">
                        <span className="inline-flex items-center gap-1.5">
                          <TactileButton
                            variant={canLevelUp && cash >= levelCashCost ? 'blue' : 'gray'}
                            disabled={!canLevelUp || cash < levelCashCost}
                            onClick={() => onLevelUpHero(hero.id, 'cash')}
                            className="!px-2.5 !py-1 text-[18px]"
                          >
                            <span className="inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap"><GameIcon name="levelUp" className="w-5 h-5" />{levelTargetText}<GameIcon name="banknote" className="w-5 h-5" />{formatMoney(levelCashCost)}<GameIcon name="shard" className="w-5 h-5" />{levelShardsNeeded}</span>
                          </TactileButton>
                          <TactileButton
                            variant={canLevelUp && gems >= levelGemCost ? 'gold' : 'gray'}
                            disabled={!canLevelUp || gems < levelGemCost}
                            onClick={() => onLevelUpHero(hero.id, 'gems')}
                            className="!px-2.5 !py-1 text-[18px]"
                          >
                            <span className="inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap"><GameIcon name="levelUp" className="w-5 h-5" />{levelTargetText}<GameIcon name="gem" className="w-5 h-5" />{levelGemCost}</span>
                          </TactileButton>
                        </span>
                        {levelBlockedReason && (
                          <span className="text-[15px] font-bold leading-tight text-[#FB7185]">{levelBlockedReason}</span>
                        )}
                      </span>
                      <TactileButton
                        variant={canStarUp && cash >= starCashCost ? 'gold' : 'gray'}
                        disabled={!canStarUp || cash < starCashCost}
                        onClick={() => onStarUpHero(hero.id, 'cash')}
                        className="!px-2.5 !py-1 text-[18px]"
                      >
                        <span className="inline-flex items-center gap-1.5 tabular-nums"><GameIcon name="star" className="w-5 h-5" /><GameIcon name="banknote" className="w-5 h-5" />{formatMoney(starCashCost)}<GameIcon name="shard" className="w-5 h-5" />{starShardsNeeded}</span>
                      </TactileButton>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </WoodModal>
  );
};
