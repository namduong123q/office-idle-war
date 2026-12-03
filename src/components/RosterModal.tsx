import React, { useState } from 'react';
import { ShardIcon } from './ShardIcon';
import { RichText } from './RichText';
import {
  CountryBranchState,
  CountryId,
  HeroRole,
  OwnedHero,
  PetId,
  RoomId,
  RoomRole,
  Language,
} from '../types/game';
import { HEROES } from '../data/heroes';
import { ENEMIES } from '../data/enemies';
import { COUNTRIES, PETS } from '../data/countries';
import { ROOMS, ROOM_BY_ID } from '../data/rooms';
import {
  UNLOCK_GEMS,
  UNLOCK_SHARDS,
  formatMoney,
  gemsForCash,
  getAssignedStaffForRoom,
  getHeroCombatStats,
  heroLevelUpShards,
  heroStarUpCash,
  heroStarUpShards,
  heroUnlockCash,
  heroUpgradeCost,
  roomStaffCap,
} from '../utils/balance';
import {
  RARITY_LABELS,
  getCountryName,
  getEnemyLocalized,
  getHeroLocalized,
  getRarityName,
  getRoleName,
  getRoomName,
  getRoomRoleName,
  t,
} from '../utils/i18n';
import {
  HeroPixelPortrait, rarityCardClass,
  RoleTag,
  RoomRoleTag,
  SegmentedBar,
  TactileButton,
  WoodModal,
} from './ChunkyUI';

interface RosterModalProps {
  lang: Language;
  cash: number;
  gems: number;
  activeCountry: CountryId;
  heroShards: Record<string, number>;
  universalShards?: number;
  playerLevel: number;
  activeRoomId: RoomId;
  activeRoomLevel: number;
  branch: CountryBranchState;
  ownedHeroes: Record<string, OwnedHero>;
  unlockedPets: PetId[];
  onClose: () => void;
  onLevelUpHero: (heroId: string, payWith: 'cash' | 'gems') => void;
  onStarUpHero: (heroId: string, payWith: 'cash' | 'gems') => void;
  onUnlockHero: (heroId: string, payWith: 'cash' | 'gems', assignRoom?: RoomId) => void;
  onRecruitHero: (heroId: string, cost: number, autoAssignRoom?: RoomId) => void;
  onAssignRoom: (heroId: string, roomId: RoomId | null) => void;
  onTogglePet: (petId: PetId) => void;
}

const ROLES: ('all' | HeroRole)[] = ['all', 'brawler', 'marksman', 'mage', 'support', 'tank', 'assassin'];
const ROOM_ROLES: ('all' | RoomRole)[] = ['all', 'producer', 'fighter', 'sacrifice'];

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
  onClose,
  onLevelUpHero,
  onStarUpHero,
  onUnlockHero,
  onRecruitHero,
  onAssignRoom,
  onTogglePet,
}) => {
  const [hubTab, setHubTab] = useState<'manage' | 'heroes_lib' | 'enemies_lib'>('manage');
  const [roleFilter, setRoleFilter] = useState<'all' | HeroRole>('all');
  const [roomRoleFilter, setRoomRoleFilter] = useState<'all' | RoomRole>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [selectedLibHero, setSelectedLibHero] = useState<(typeof HEROES)[number] | null>(null);

  const activeRoomDef = ROOM_BY_ID[activeRoomId];
  const activeAssigned = getAssignedStaffForRoom(activeRoomId, ownedHeroes);
  const activeCap = roomStaffCap(activeRoomDef, activeRoomLevel);

  const needFirstGuard = !ownedHeroes['iron_gate'];
  const ownedCount = Object.keys(ownedHeroes).length;
  const visibleHeroes = HEROES.filter(
    (h) =>
      (roleFilter === 'all' || h.role === roleFilter) &&
      (roomRoleFilter === 'all' || h.roomRole === roomRoleFilter) &&
      (Boolean(ownedHeroes[h.id]) || h.country === 'global' || h.unlockLevel <= playerLevel + 2)
  );
  const libraryHeroes = HEROES.filter(
    (h) => countryFilter === 'all' || h.country === countryFilter
  );

  return (
    <WoodModal
      title={`${t(lang, 'heroes')} · ${t(lang, 'library')} (${ownedCount}/${HEROES.length})`}
      onClose={onClose}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Top Unified Hub Switcher */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setHubTab('manage')}
            className={`px-3.5 py-1.5 border-[2.5px] border-[#09040F] font-display font-extrabold text-[24px] sm:text-[28px] cursor-pointer btn-3d ${
              hubTab === 'manage'
                ? 'bg-gradient-to-b from-[#34C759] to-[#1E8E3E] text-white'
                : 'bg-[#28173F] text-[#E9D5FF]'
            }`}
          >
            {t(lang, 'heroes')} ({ownedCount}/{HEROES.length})
          </button>
          <button
            onClick={() => setHubTab('heroes_lib')}
            className={`px-3.5 py-1.5 border-[2.5px] border-[#09040F] font-display font-extrabold text-[24px] sm:text-[28px] cursor-pointer btn-3d ${
              hubTab === 'heroes_lib'
                ? 'bg-gradient-to-b from-[#FFB703] to-[#D97706] text-[#09040F]'
                : 'bg-[#28173F] text-[#E9D5FF]'
            }`}
          >
            {t(lang, 'library')} ({ownedCount}/{HEROES.length})
          </button>
          <button
            onClick={() => setHubTab('enemies_lib')}
            className={`px-3.5 py-1.5 border-[2.5px] border-[#09040F] font-display font-extrabold text-[24px] sm:text-[28px] cursor-pointer btn-3d ${
              hubTab === 'enemies_lib'
                ? 'bg-gradient-to-b from-[#E53935] to-[#A61B1B] text-white'
                : 'bg-[#28173F] text-[#E9D5FF]'
            }`}
          >
            {t(lang, 'audits')} ({ENEMIES.length})
          </button>
        </div>

        {hubTab === 'heroes_lib' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setCountryFilter('all')}
                className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-extrabold text-[24px] cursor-pointer btn-3d ${
                  countryFilter === 'all' ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'
                }`}
              >
                {t(lang, 'allLabel')} ({HEROES.length})
              </button>
              {COUNTRIES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCountryFilter(c.id)}
                  className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-extrabold text-[24px] cursor-pointer btn-3d ${
                    countryFilter === c.id ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'
                  }`}
                >
                  {c.flag} {getCountryName(lang, c)}
                </button>
              ))}
            </div>
            {selectedLibHero && (
              <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-3" onClick={() => setSelectedLibHero(null)}>
              <div className="card-gold-glow p-3 flex flex-col gap-3 w-full max-w-lg max-h-[94dvh] overflow-y-auto parchment-scroll" onClick={(e) => e.stopPropagation()}>
                {(() => {
                  const hLoc = getHeroLocalized(lang, selectedLibHero);
                  const roomDef = ROOM_BY_ID[selectedLibHero.specialtyRoom];
                  return (
                    <div className="flex items-center gap-3">
                      <HeroPixelPortrait hero={selectedLibHero} size={58} locked={!ownedHeroes[selectedLibHero.id]} goldGlow />
                      <div className="space-y-0.5 text-[24px]">
                        <div className="font-display font-extrabold text-lg text-[#FFD23F]">
                          {selectedLibHero.name} ({selectedLibHero.realName})
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <RoleTag role={selectedLibHero.role} lang={lang} />
                          <RoomRoleTag roomRole={selectedLibHero.roomRole} lang={lang} />
                          <span className="text-[#34D399] font-bold">
                            #{roomDef.order + 1} {getRoomName(lang, roomDef.id, roomDef.defaultName)}
                          </span>
                        </div>
                        <div className="text-[#E9D5FF]">
                          {t(lang, 'skillLabel')}: <strong>{hLoc.skillName}</strong> — <RichText text={hLoc.skillDesc} />
                        </div>
                        <div className="text-[#FFE89E]">
                          {hLoc.econPassive} · <RichText text={hLoc.combatPassive} />
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <TactileButton variant="gray" onClick={() => setSelectedLibHero(null)} className="!px-3 !py-1 text-[24px]">
                  {t(lang, 'closeBtn')}
              </TactileButton>
              </div>
            </div>
          )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {libraryHeroes.map((h) => {
                const isOwned = Boolean(ownedHeroes[h.id]);
                const rar = RARITY_LABELS[h.rarity];
                const isGold = isOwned && (h.rarity === 'legendary' || h.rarity === 'heroic');
                return (
                  <button
                    key={h.id}
                    onClick={() => setSelectedLibHero(h)}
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
                      <div style={{ color: rar.text }} className="text-[20px] font-display font-extrabold uppercase">
                        {getRarityName(lang, h.rarity)} {!isOwned ? `· ${t(lang, 'level')}${h.unlockLevel}` : ''}
                      </div>
                      {!isOwned && (
                        <div className="text-[20px] font-display font-extrabold text-[#1CCAD8]">
                          <ShardIcon heroId={h.id} rarity={h.rarity} count={heroShards[h.id] ?? 0} size={30} /> {heroShards[h.id] ?? 0}/{UNLOCK_SHARDS[h.rarity]}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : hubTab === 'enemies_lib' ? (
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
                  <div className="text-[20px] font-display font-extrabold text-[#1CCAD8]">
                    {eLoc.roleLabel.toUpperCase()} · {eLoc.toughness.toUpperCase()}
                  </div>
                  <p className="text-[24px] text-[#E9D5FF]">{eLoc.mechanic}</p>
                  <div className="text-[24px] font-bold text-[#34D399]">{eLoc.counterTip}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            {needFirstGuard && (
              <div className="card-gold-glow p-3 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="font-display font-extrabold text-[32px] text-[#FFD23F] text-stroke-sm">
                    {t(lang, 'firstHireTitle')}
                  </div>
                  <div className="text-[24px] text-[#E9D5FF]">{t(lang, 'firstHireDesc')}</div>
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

            {/* Pets Section */}
            <div className="card-plum p-3">
              <div className="font-display font-extrabold text-[28px] text-[#FFD23F] text-stroke-sm mb-2">
                {t(lang, 'guildMascots')} {branch.equippedPets.length}/2
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PETS.map((p) => {
                  const unlocked = unlockedPets.includes(p.id);
                  const equipped = branch.equippedPets.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between p-2 ${
                        equipped ? 'card-gold-glow' : 'card-plum'
                      }`}
                    >
                      <div>
                        <div className="font-display font-extrabold text-[28px] text-[#F4ECFF] text-stroke-sm">
                          {p.name}
                        </div>
                        <div className="text-[22px] text-[#B8A6D9]">
                          {lang === 'vi' ? p.bonusDescVi : p.bonusDesc}
                        </div>
                      </div>
                      <TactileButton
                        variant={equipped ? 'red' : 'green'}
                        disabled={!unlocked}
                        onClick={() => onTogglePet(p.id)}
                        className="!px-2.5 !py-1 text-[24px]"
                      >
                        {!unlocked ? t(lang, 'lockedBtn') : equipped ? t(lang, 'removeBtn') : t(lang, 'equipBtn')}
                      </TactileButton>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Localized Combat Role + Room Role Filters */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1 border-2 font-display font-extrabold text-[24px] uppercase cursor-pointer btn-3d ${
                      roleFilter === r
                        ? 'bg-[#FFB703] text-[#09040F] border-[#09040F]'
                        : 'bg-[#28173F] text-[#E9D5FF] border-[#09040F]'
                    }`}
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
                    className={`px-2 py-1 border-2 font-display font-extrabold text-[22px] uppercase cursor-pointer btn-3d ${
                      roomRoleFilter === rr
                        ? 'bg-[#1CCAD8] text-[#09040F] border-[#09040F]'
                        : 'bg-[#190D2B] text-[#B8A6D9] border-[#09040F]'
                    }`}
                  >
                    {rr === 'all' ? t(lang, 'allLabel') : getRoomRoleName(lang, rr)}
                  </button>
                ))}
              </div>
            </div>

            {/* Staff Cards Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {visibleHeroes.map((hero) => {
                const owned = ownedHeroes[hero.id];
                const stats = owned ? getHeroCombatStats(hero, owned) : null;
                const shardsOwned = (heroShards[hero.id] ?? 0) + (universalShards ?? 0);
                const unlockShardsNeeded = UNLOCK_SHARDS[hero.rarity];
                const unlockCashCost = heroUnlockCash(hero.rarity, activeCountry);
                const unlockGemCost = UNLOCK_GEMS[hero.rarity];
                const canUnlock = !owned && shardsOwned >= unlockShardsNeeded;
                const levelShardsNeeded = owned ? heroLevelUpShards(owned.level, hero.rarity) : 0;
                const levelCashCost = owned ? heroUpgradeCost(owned.level, hero.rarity, activeCountry) : 0;
                const levelGemCost = gemsForCash(levelCashCost, activeCountry);
                const canLevelUp = Boolean(owned && owned.level < 20 && shardsOwned >= levelShardsNeeded);
                const starShardsNeeded = owned ? heroStarUpShards(owned.stars) : 0;
                const starCashCost = owned ? heroStarUpCash(hero.rarity, owned.stars, activeCountry) : 0;
                const starGemCost = gemsForCash(starCashCost, activeCountry);
                const canStarUp = Boolean(owned && owned.stars < 5 && shardsOwned >= starShardsNeeded);
                const isHighTier = hero.rarity === 'legendary' || hero.rarity === 'heroic';
                const assignedRoom = owned?.assignedRoomId ? ROOM_BY_ID[owned.assignedRoomId] : null;
                const inActiveRoom = owned?.assignedRoomId === activeRoomId;
            const isSignature = hero.id === activeRoomDef.signatureHeroId;
                const specRoomDef = ROOM_BY_ID[hero.specialtyRoom];

                return (
                  <div
                    key={hero.id}
                    className={`relative flex flex-wrap items-center gap-3 p-3 ${rarityCardClass(hero.rarity)} ${owned ? '' : 'opacity-80'}`}
                  >
                    <HeroPixelPortrait
                      hero={hero}
                      size={56}
                      locked={!owned}
                      isNew={Boolean(owned && owned.level === 1)}
                      goldGlow={Boolean(owned && isHighTier)}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-display font-extrabold text-[28px] text-[#F4ECFF] text-stroke-sm break-words leading-tight">
                          {hero.name}
                        </span>
                        <span
                          style={{ color: RARITY_LABELS[hero.rarity].text }}
                          className="text-[20px] font-display font-extrabold uppercase"
                        >
                          {getRarityName(lang, hero.rarity)}
                        </span>
                        <RoomRoleTag roomRole={hero.roomRole} lang={lang} />
                      </div>
                      <div className="text-[24px] text-[#B8A6D9] flex items-center gap-1.5 flex-wrap">
                        <RoleTag role={hero.role} lang={lang} />
                        {owned && (
                          <span>
                            · {t(lang, 'level')}{owned.level} ·{' '}
                            <span className="text-[#FFD23F]">{'★'.repeat(owned.stars)}</span>
                          </span>
                        )}
                        {assignedRoom && (
                          <span className="text-[#34D399] font-bold">
                            · #{assignedRoom.order + 1} {getRoomName(lang, assignedRoom.id, assignedRoom.defaultName)}
                          </span>
                        )}
                      </div>
                      {owned && (
                        <SegmentedBar percent={(owned.level / 20) * 100} segments={5} />
                      )}
                      {!owned && (
                        <div className="space-y-0.5">
                          <SegmentedBar
                            percent={Math.min(100, Math.round((shardsOwned / Math.max(1, unlockShardsNeeded)) * 100))}
                            segments={5}
                            heightClass="h-1.5"
                          />
                          <div className="text-[20px] font-display font-extrabold text-[#1CCAD8]">
                            <ShardIcon heroId={hero.id} rarity={hero.rarity} count={shardsOwned} size={34} /> {shardsOwned}/{unlockShardsNeeded} · {t(lang, 'unlockProgressLabel')}
                          </div>
                        </div>
                      )}
                      {owned && (
                        <div className="text-[20px] font-display font-extrabold text-[#1CCAD8]">
                          <ShardIcon heroId={hero.id} rarity={hero.rarity} count={shardsOwned} size={34} /> {shardsOwned}
                        </div>
                      )}
                      {stats ? (
                        <div className="text-[22px] font-bold text-[#34D399] tabular-nums">
                          ${stats.income}/S · HP {stats.hp} · ATK {stats.atk} · {stats.power}P
                        </div>
                      ) : (
                        <div className="text-[22px] text-[#B8A6D9]">
                          {t(lang, 'specialtyLabel')}: #{specRoomDef.order + 1}{' '}
                          {getRoomName(lang, specRoomDef.id, specRoomDef.defaultName)} · {t(lang, 'level')}{hero.unlockLevel}
                        </div>
                      )}
                    </div>

                    {owned ? (
                      <div className="flex flex-wrap gap-1.5">
                        <TactileButton
                          variant={inActiveRoom ? 'gray' : activeAssigned.length < activeCap || isSignature ? 'blue' : 'gray'}
                          disabled={inActiveRoom ? isSignature : activeAssigned.length >= activeCap && !isSignature}
                          onClick={() => onAssignRoom(hero.id, inActiveRoom ? null : activeRoomId)}
                          className="!px-2 !py-1 text-[20px]"
                        >
                          {inActiveRoom ? (isSignature ? `★ ${t(lang, 'heroes')}` : t(lang, 'benchBtn')) : `→ #${ROOMS[activeRoomDef.order].order + 1}`}
                        </TactileButton>
                        {owned.level < 20 ? (
                          <div className="flex flex-wrap gap-1">
                            <TactileButton
                              variant={canLevelUp && cash >= levelCashCost ? 'green' : 'gray'}
                              disabled={!canLevelUp || cash < levelCashCost}
                              onClick={() => onLevelUpHero(hero.id, 'cash')}
                              className="!px-2 !py-1 text-[20px]"
                            >
                              {t(lang, 'level')}+ {levelShardsNeeded}🧩 {formatMoney(levelCashCost)}
                            </TactileButton>
                            <TactileButton
                              variant={canLevelUp && gems >= levelGemCost ? 'blue' : 'gray'}
                              disabled={!canLevelUp || gems < levelGemCost}
                              onClick={() => onLevelUpHero(hero.id, 'gems')}
                              className="!px-2 !py-1 text-[20px]"
                            >
                              {levelGemCost}💎
                            </TactileButton>
                          </div>
                        ) : (
                          <span className="font-display font-extrabold text-[20px] text-[#FFD23F] text-center">
                            {t(lang, 'maxLevelLabel')}
                          </span>
                        )}
                        {owned.stars < 5 ? (
                          <div className="flex flex-wrap gap-1">
                            <TactileButton
                              variant={canStarUp && cash >= starCashCost ? 'gold' : 'gray'}
                              disabled={!canStarUp || cash < starCashCost}
                              onClick={() => onStarUpHero(hero.id, 'cash')}
                              className="!px-2 !py-1 text-[20px]"
                            >
                              {t(lang, 'starUpBtn')} {starShardsNeeded}🧩 {formatMoney(starCashCost)}
                            </TactileButton>
                            <TactileButton
                              variant={canStarUp && gems >= starGemCost ? 'blue' : 'gray'}
                              disabled={!canStarUp || gems < starGemCost}
                              onClick={() => onStarUpHero(hero.id, 'gems')}
                              className="!px-2 !py-1 text-[20px]"
                            >
                              {starGemCost}💎
                            </TactileButton>
                          </div>
                        ) : (
                          <span className="font-display font-extrabold text-[20px] text-[#FFD23F] text-center">
                            {t(lang, 'maxStarsLabel')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        <TactileButton
                          variant={canUnlock && cash >= unlockCashCost ? 'gold' : 'gray'}
                          disabled={!canUnlock || cash < unlockCashCost}
                          onClick={() => onUnlockHero(hero.id, 'cash', isSignature || activeAssigned.length < activeCap ? activeRoomId : undefined)}
                          className="!px-2.5 !py-1.5 text-[24px]"
                        >
                          {t(lang, 'unlockBtn')} {formatMoney(unlockCashCost)}
                        </TactileButton>
                        <TactileButton
                          variant={canUnlock && gems >= unlockGemCost ? 'blue' : 'gray'}
                          disabled={!canUnlock || gems < unlockGemCost}
                          onClick={() => onUnlockHero(hero.id, 'gems', isSignature || activeAssigned.length < activeCap ? activeRoomId : undefined)}
                          className="!px-2.5 !py-1.5 text-[24px]"
                        >
                          {unlockGemCost}💎
                        </TactileButton>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </WoodModal>
  );
};
