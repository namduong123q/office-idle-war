import React, { useState } from 'react';
import {
  EquipSlot,
  GameState,
  RoomId,
} from '../types/game';
import { ROOM_BY_ID, ROOMS } from '../data/rooms';
import { EQUIP_BY_ID, EQUIPMENT_CATALOG, HEROES, HERO_BY_ID } from '../data/heroes';
import {
  UNLOCK_GEMS,
  UNLOCK_SHARDS,
  formatExactMoney,
  formatMoney,
  gemsForCash,
  getAssignedStaffForRoom,
  getCostDiscountRatio,
  getHeroCombatStats,
  heroLevelUpShards,
  heroStarUpCash,
  heroStarUpShards,
  heroUnlockCash,
  heroUpgradeCost,
  roomStaffCap,
  trapDamage,
  trapUpgradeCost,
} from '../utils/balance';
import { getHeroLocalized, getRoomName, RARITY_LABELS, t } from '../utils/i18n';
import { getHeroSkill, renderPassiveDesc, renderSkillDescSegments } from '../utils/passives';
import { sheetBasicText, sheetTagline } from '../data/descriptions';
import { RichText } from './RichText';
import {
  GameIcon, GameIconName, HeroPixelPortrait, rarityCardClass,
  RoleTag,
  RoomRoleTag,
  SegmentedBar,
  SkullCoinIcon,
  TactileButton,
  WoodModal,
} from './ChunkyUI';
import { SHEET_STAFF, statsAtLevel } from '../data/combatStats';
import { Shield, Sparkles, Swords, Wrench } from 'lucide-react';

interface StaffInspectorModalProps {
  state: GameState;
  roomId: RoomId;
  initialHeroId?: string;
  initialTab?: 'staff' | 'trap';
  onClose: () => void;
  onAssignToRoom: (heroId: string, roomId: RoomId | null) => void;
  onUnlockAndAssign: (heroId: string, payWith: 'cash' | 'gems', roomId: RoomId) => void;
  onLevelUpHero: (heroId: string, payWith: 'cash' | 'gems') => void;
  onStarUpHero: (heroId: string, payWith: 'cash' | 'gems') => void;
  onEquipItem: (heroId: string, slot: EquipSlot, equipId: string | undefined) => void;
  onUpgradeTrap: (roomId: RoomId) => void;
}

export const StaffInspectorModal: React.FC<StaffInspectorModalProps> = ({
  state,
  roomId,
  initialHeroId,
  initialTab = 'staff',
  onClose,
  onAssignToRoom,
  onUnlockAndAssign,
  onLevelUpHero,
  onStarUpHero,
  onEquipItem,
  onUpgradeTrap,
}) => {
  const lang = state.language;
  const roomDef = ROOM_BY_ID[roomId] ?? ROOMS.find((r) => r.id === roomId) ?? ROOMS[0];
  const roomState = state.rooms.find((r) => r.id === roomId) ?? state.rooms[0] ?? ({ id: roomId, level: 1, unlocked: true, cycleProgressSec: 0, storedCash: 0, trapLevel: 1 } as any);
  const assigned = getAssignedStaffForRoom(roomId, state.ownedHeroes);
  const staffCap = roomStaffCap(roomDef, roomState.level);

  const [tab, setTab] = useState<'staff' | 'trap'>(initialTab);
  const [selectedHeroId, setSelectedHeroId] = useState<string>(
    initialHeroId ?? assigned[0]?.heroId ?? roomDef.signatureHeroId
  );

  const selectedHero = HERO_BY_ID[selectedHeroId] ?? HERO_BY_ID[roomDef.signatureHeroId] ?? HEROES.find((h) => h.specialtyRoom === roomId) ?? HERO_BY_ID['iron_gate'] ?? HEROES[0]!;
  const selectedOwned = state.ownedHeroes[selectedHero.id];
  const stats = getHeroCombatStats(selectedHero, selectedOwned);
  const shardsOwned = (state.heroShards ?? {})[selectedHero.id] ?? 0;
  const RARITY_ORDER = ['rare', 'epic', 'legendary', 'heroic'] as const;
  const shardsAvail = (() => {
    const startIdx = RARITY_ORDER.indexOf(selectedHero.rarity);
    let total = shardsOwned;
    for (let i = startIdx; i < RARITY_ORDER.length; i++) total += state.universalShards[RARITY_ORDER[i]] ?? 0;
    return total;
  })();
  const unlockShardsNeeded = UNLOCK_SHARDS[selectedHero.rarity];
  const unlockCashCost = heroUnlockCash(selectedHero.rarity, selectedHero.country);
  const unlockGemCost = UNLOCK_GEMS[selectedHero.rarity];
  const canUnlock = !selectedOwned && shardsAvail >= unlockShardsNeeded;
  const levelShardsNeeded = selectedOwned ? heroLevelUpShards(selectedOwned.level, selectedHero.rarity) : 0;
  const levelCashCost = selectedOwned ? heroUpgradeCost(selectedHero, selectedOwned.level) : 0;
  const levelGemCost = gemsForCash(levelCashCost, selectedHero.country);
  const canLevelUp = Boolean(selectedOwned && selectedOwned.level < 20 && shardsAvail >= levelShardsNeeded);
  // Hero level-up is single-step: show the exact target level and, when
  // blocked, why (missing shards / missing cash). Max level is rendered
  // separately below.
  const levelTargetText = selectedOwned && selectedOwned.level < 20
    ? t(lang, 'upgradeToLevel').replace('{from}', String(selectedOwned.level)).replace('{to}', String(selectedOwned.level + 1))
    : t(lang, 'maxLevelLabel');
  const levelBlockedReason = !selectedOwned || selectedOwned.level >= 20
    ? ''
    : shardsAvail < levelShardsNeeded
      ? t(lang, 'err_insufficient_shards')
      : state.cash < levelCashCost
        ? t(lang, 'needMoreCash').replace('{amount}', formatExactMoney(levelCashCost - state.cash, lang))
        : '';
  const starShardsNeeded = selectedOwned ? heroStarUpShards(selectedOwned.stars) : 0;
  const starCashCost = selectedOwned ? heroStarUpCash(selectedHero.rarity, selectedOwned.stars, selectedHero.country) : 0;
  const starGemCost = gemsForCash(starCashCost, selectedHero.country);
  const canStarUp = Boolean(selectedOwned && selectedOwned.stars < 5 && shardsAvail >= starShardsNeeded);
  const isHomeRoom = selectedHero.specialtyRoom === roomId;
  const passiveTier =
    (selectedOwned?.level ?? 1) >= 10 ? 3 : (selectedOwned?.level ?? 1) >= 5 ? 2 : 1;

  const discount = getCostDiscountRatio(state);
  const tCost = trapUpgradeCost(roomDef, roomState.trapLevel, discount, state.activeCountry);
  const tDmg = trapDamage(roomDef, roomState.trapLevel);
  const tNextDmg = trapDamage(roomDef, roomState.trapLevel + 1);
  // Candidate strip: signature hero first, then room specialists, then every
  // owned hero, then heroes with shards toward an unlock.
  const candidateHeroes = (() => {
    const seen = new Set<string>();
    const list: typeof HEROES = [];
    const push = (h: (typeof HEROES)[number] | undefined) => {
      if (h && !seen.has(h.id)) {
        seen.add(h.id);
        list.push(h);
      }
    };
    push(HERO_BY_ID[roomDef.signatureHeroId]);
    for (const h of HEROES) if (h.specialtyRoom === roomId) push(h);
    for (const h of HEROES) if (state.ownedHeroes[h.id]) push(h);
    for (const h of HEROES) if ((state.heroShards[h.id] ?? 0) > 0) push(h);
    push(selectedHero);
    return list.slice(0, 28);
  })();

  return (
    <div className="relative z-[70]">
    <WoodModal
      title={`${roomDef.order + 1}. ${getRoomName(lang, roomId, roomDef.defaultName)}`}
      onClose={onClose}
      maxWidth="max-w-3xl"
      lang={lang}
    >
      <div className="space-y-4">
        {/* Sub-Tabs: Room Staff vs Room Trap */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('staff')}
              className={`px-4 py-1.5 border-[2.5px] border-[#09040F] font-display font-extrabold text-[28px] cursor-pointer btn-3d ${
                tab === 'staff'
                  ? 'bg-gradient-to-b from-[#34C759] to-[#1E8E3E] text-white'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              {t(lang, 'staff')}{assigned[0] ? ' — ' + (HERO_BY_ID[assigned[0].heroId] ? getHeroLocalized(lang, HERO_BY_ID[assigned[0].heroId]).name : '') + ' Lv.' + assigned[0].level : ''}
            </button>
            <button
              onClick={() => setTab('trap')}
              className={`px-4 py-1.5 border-[2.5px] border-[#09040F] font-display font-extrabold text-[28px] cursor-pointer btn-3d flex items-center gap-1.5 ${
                tab === 'trap'
                  ? 'bg-gradient-to-b from-[#FFB703] to-[#D97706] text-[#09040F]'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              <Wrench className="w-4 h-4" />
              {t(lang, 'defenseTrap')} (LV.{roomState.trapLevel})
            </button>
          </div>
          <span className="text-[21px] text-[#B8A6D9] font-bold">
            {t(lang, 'signature')}: {HERO_BY_ID[roomDef.signatureHeroId] ? getHeroLocalized(lang, HERO_BY_ID[roomDef.signatureHeroId]).name : ''} (+25% {t(lang, 'income')})
          </span>
          {(state.branches[state.activeCountry]?.inheritedSpeedPerRoom ?? 0) > 0 && (
            <span className="text-[21px] text-[#34D399] font-bold">
              {t(lang, 'inheritedSpeed')}: +{formatMoney(state.branches[state.activeCountry].inheritedSpeedPerRoom)}/s
            </span>
          )}
        </div>

        {tab === 'trap' ? (
          /* ROOM DEFENSIVE TRAP UPGRADE PANEL */
          <div className="card-gold-glow p-4 space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <div className="font-display font-extrabold text-xl text-[#FFD23F] text-stroke-dark">
                  {lang === 'vi' ? roomDef.trap.nameVi : roomDef.trap.name} · LV.{roomState.trapLevel}
                </div>
                <p className="text-[21px] text-[#E9D5FF] mt-1">
                  {lang === 'vi' ? roomDef.trap.descVi : roomDef.trap.desc}
                </p>
              </div>
              <span
                style={{ borderColor: roomDef.trap.color, color: roomDef.trap.color }}
                className="px-3 py-1.5 border-2 bg-[#12081F] font-display font-extrabold text-[24px] leading-tight text-center break-words uppercase"
              >
                {roomDef.trap.effect.toUpperCase()} · CD {roomDef.trap.cooldownSec}s
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="card-plum p-3">
                <div className="text-[19px] text-[#B8A6D9] uppercase font-bold">{t(lang, 'currentDamage')}</div>
                <div className="font-display font-extrabold text-2xl text-[#FB7185] text-stroke-sm">
                  {tDmg} DMG
                </div>
              </div>
              <div className="card-plum p-3">
                <div className="text-[19px] text-[#B8A6D9] uppercase font-bold">{t(lang, 'nextLevel')}</div>
                <div className="font-display font-extrabold text-2xl text-[#34D399] text-stroke-sm">
                  {tNextDmg} DMG
                </div>
              </div>
            </div>

            <TactileButton
              variant={state.cash >= tCost ? 'green' : 'gray'}
              disabled={state.cash < tCost}
              onClick={() => onUpgradeTrap(roomId)}
              className="w-full py-2.5 text-[28px]"
            >
              <span className="flex items-center justify-center gap-2 tabular-nums">
                <SkullCoinIcon className="w-5 h-5" />
                {t(lang, 'upgradeTrap')} {t(lang, 'upgradeToLevel').replace('{from}', String(roomState.trapLevel)).replace('{to}', String(roomState.trapLevel + 1))} ({formatMoney(tCost)})
              </span>
            </TactileButton>
            {state.cash < tCost && (
              <div className="text-center text-[17px] font-bold leading-tight text-[#FB7185]">
                {t(lang, 'needMoreCash').replace('{amount}', formatExactMoney(tCost - state.cash, lang))}
              </div>
            )}
          </div>
        ) : (
          /* STAFF ASSIGN & DETAILED INSPECTOR */
          <div className="space-y-4">
            {/* Horizontal Picker Strip of Room Candidates */}
            <div>
              <div className="text-[24px] font-display font-extrabold text-[#FFD23F] mb-1.5">
                {t(lang, 'signaturePerson')}{assigned[0] ? ' — ' + (HERO_BY_ID[assigned[0].heroId] ? getHeroLocalized(lang, HERO_BY_ID[assigned[0].heroId]).name : '') + ' Lv.' + assigned[0].level : ''}
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1.5">
                {candidateHeroes.map((h) => {
                  const o = state.ownedHeroes[h.id];
                  const isInThisRoom = o?.assignedRoomId === roomId;
                  const isSpec = h.specialtyRoom === roomId;
                  const isSelected = selectedHero.id === h.id;
                  return (
                    <button
                      key={h.id}
                      onClick={() => setSelectedHeroId(h.id)}
                      className={`relative p-2 shrink-0 flex flex-col items-center gap-1 cursor-pointer transition ${
                        isSelected
                          ? 'card-gold-glow'
                          : isInThisRoom
                          ? 'bg-[#173628] border-2 border-[#34C759]'
                          : 'card-plum hover:brightness-115'
                      }`}
                    >
                      <HeroPixelPortrait hero={h} size={56} locked={!o} goldGlow={isSpec && Boolean(o)} />
                      <span className="font-display font-extrabold text-[20px] text-[#F4ECFF] max-w-[132px] break-words leading-tight text-center">
                        {getHeroLocalized(lang, h).name}
                      </span>
                      {isInThisRoom ? (
                        <span className="text-[16px] font-extrabold text-[#34D399] leading-tight text-center">{t(lang, 'currentRoom')}</span>
                      ) : isSpec ? (
                        <span className="text-[16px] font-extrabold text-[#FFD23F] leading-tight text-center">★ +25%</span>
                      ) : !o ? (
                        <span className="text-[16px] font-extrabold text-[#1CCAD8] leading-tight text-center">
                          <span className="inline-flex items-center gap-0.5 tabular-nums">{state.heroShards[h.id] ?? 0}/{UNLOCK_SHARDS[h.rarity]}<GameIcon name="shard" className="w-5 h-5" /></span>
                        </span>
                      ) : (
                        <span className="text-[16px] text-[#94A3B8] leading-tight text-center">
                          {o.assignedRoomId ? ROOM_BY_ID[o.assignedRoomId]?.order + 1 : t(lang, 'available')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Staff Detailed Card */}
            <div className={`${rarityCardClass(selectedHero.rarity)} p-4 space-y-3`}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <HeroPixelPortrait
                    hero={selectedHero}
                    size={68}
                    locked={!selectedOwned}
                    goldGlow={isHomeRoom}
                  />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-extrabold text-xl text-[#FFD23F] text-stroke-dark">
                        {getHeroLocalized(lang, selectedHero).name}
                      </span>
                      <span
                        style={{ color: RARITY_LABELS[selectedHero.rarity].text }}
                        className="text-[24px] font-display font-extrabold uppercase"
                      >
                        {RARITY_LABELS[selectedHero.rarity][lang === 'vi' ? 'vi' : 'en']}
                      </span>
                    </div>
                    <div className="text-[21px] text-[#B8A6D9] leading-tight break-words">
                      {/* Staff are identified only by their characteristic name
                          + room + role — no person names anywhere. */}
                      {getRoomName(lang, selectedHero.specialtyRoom, ROOM_BY_ID[selectedHero.specialtyRoom]?.defaultName ?? '')} ·{' '}
                      <RoleTag role={selectedHero.role} lang={lang} /> ·{' '}
                      <RoomRoleTag roomRole={selectedHero.roomRole} lang={lang} />
                    </div>
                    {sheetTagline(selectedHero.id, lang) && (
                      <div className="text-[21px] italic text-[#E9D5FF] leading-tight break-words">
                        “{sheetTagline(selectedHero.id, lang)}”
                      </div>
                    )}
                    {selectedOwned && (
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-[24px] font-display font-extrabold text-[#E9D5FF]">
                          <span className="inline-flex items-center gap-1"><GameIcon name="levelUp" className="w-6 h-6" />{selectedOwned.level}/20</span>
                        </span>
                        <span className="text-[21px] text-[#FFD23F]">
                          {'★'.repeat(selectedOwned.stars)}
                        </span>
                        <div className="w-32">
                          <SegmentedBar percent={(selectedOwned.level / 20) * 100} segments={5} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Assign / Unlock / Level / Star Actions */}
                <div className="flex w-full sm:w-auto flex-col items-stretch gap-1.5">
                  {selectedOwned ? (
                    <>
                      <div className="text-[24px] font-display font-extrabold text-[#1CCAD8]">
                        <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="shard" className="w-6 h-6" />{shardsAvail}</span>
                      </div>
                      {roomId === 'gate' ? null : selectedOwned.assignedRoomId === roomId ? (
                        <TactileButton
                          variant="red"
                          disabled={selectedHero.id === roomDef.signatureHeroId} onClick={() => onAssignToRoom(selectedHero.id, null)}
                          className="!px-3 !py-1.5 text-[21px]"
                        >
                          {selectedHero.id === roomDef.signatureHeroId ? '★ ' + t(lang, 'heroes') : t(lang, 'unassign')}
                        </TactileButton>
                      ) : (
                        <TactileButton
                          variant={assigned.length < staffCap || selectedHero.id === roomDef.signatureHeroId ? 'green' : 'gray'}
                          disabled={assigned.length >= staffCap && selectedHero.id !== roomDef.signatureHeroId}
                          onClick={() => onAssignToRoom(selectedHero.id, roomId)}
                          className="!px-3 !py-1.5 text-[21px]"
                        >
                          {t(lang, 'moveRoom')}
                        </TactileButton>
                      )}
                      {selectedOwned.level < 20 ? (
                        <div className="flex flex-col items-start gap-0.5">
                          <div className="flex flex-wrap gap-1.5">
                            <TactileButton
                              variant={canLevelUp && state.cash >= levelCashCost ? 'gold' : 'gray'}
                              disabled={!canLevelUp || state.cash < levelCashCost}
                              onClick={() => onLevelUpHero(selectedHero.id, 'cash')}
                              className="!px-2.5 !py-1.5 text-[19px]"
                            >
                              <span className="inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap"><GameIcon name="levelUp" className="w-6 h-6" />{levelTargetText}<GameIcon name="shard" className="w-5 h-5" />{levelShardsNeeded}<GameIcon name="banknote" className="w-6 h-6" />{formatMoney(levelCashCost)}</span>
                            </TactileButton>
                            <TactileButton
                              variant={canLevelUp && state.gems >= levelGemCost ? 'blue' : 'gray'}
                              disabled={!canLevelUp || state.gems < levelGemCost}
                              onClick={() => onLevelUpHero(selectedHero.id, 'gems')}
                              className="!px-2.5 !py-1.5 text-[21px]"
                            >
                              <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="levelUp" className="w-6 h-6" />{levelTargetText}<GameIcon name="gem" className="w-6 h-6" />{levelGemCost}</span>
                            </TactileButton>
                          </div>
                          {levelBlockedReason && (
                            <span className="text-[16px] font-bold leading-tight text-[#FB7185]">{levelBlockedReason}</span>
                          )}
                        </div>
                      ) : (
                        <span className="font-display font-extrabold text-[24px] text-[#FFD23F]">{t(lang, 'maxLevelLabel')}</span>
                      )}
                      {selectedOwned.stars < 5 ? (
                        <div className="flex flex-wrap gap-1.5">
                          <TactileButton
                            variant={canStarUp && state.cash >= starCashCost ? 'gold' : 'gray'}
                            disabled={!canStarUp || state.cash < starCashCost}
                            onClick={() => onStarUpHero(selectedHero.id, 'cash')}
                            className="!px-2.5 !py-1.5 text-[21px]"
                          >
                            <span className="inline-flex items-center gap-1.5 tabular-nums"><GameIcon name="star" className="w-6 h-6" />{starShardsNeeded}<GameIcon name="shard" className="w-5 h-5" /><GameIcon name="banknote" className="w-6 h-6" />{formatMoney(starCashCost)}</span>
                          </TactileButton>
                          <TactileButton
                            variant={canStarUp && state.gems >= starGemCost ? 'blue' : 'gray'}
                            disabled={!canStarUp || state.gems < starGemCost}
                            onClick={() => onStarUpHero(selectedHero.id, 'gems')}
                            className="!px-2.5 !py-1.5 text-[21px]"
                          >
                            <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-6 h-6" />{starGemCost}</span>
                          </TactileButton>
                        </div>
                      ) : (
                        <span className="font-display font-extrabold text-[24px] text-[#FFD23F]">{t(lang, 'maxStarsLabel')}</span>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="text-[24px] font-display font-extrabold text-[#1CCAD8]">
                        <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="shard" className="w-6 h-6" />{shardsAvail}/{unlockShardsNeeded}</span>
                      </div>
                      <div className="text-[18px] text-[#8B7BB8] font-semibold">
                        {t(lang, 'universal_shard_name')} — <RichText text={t(lang, 'universal_shard_desc')} />
                      </div>
                      <div className="w-40">
                        <SegmentedBar
                          percent={Math.min(100, Math.round((shardsAvail / Math.max(1, unlockShardsNeeded)) * 100))}
                          segments={5}
                          heightClass="h-1.5"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <TactileButton
                          variant={canUnlock && state.cash >= unlockCashCost ? 'green' : 'gray'}
                          disabled={!canUnlock || state.cash < unlockCashCost}
                          onClick={() => onUnlockAndAssign(selectedHero.id, 'cash', roomId)}
                          className="!px-3 !py-1.5 text-[21px]"
                        >
                          {t(lang, 'unlockBtn')} {formatMoney(unlockCashCost)}
                        </TactileButton>
                        <TactileButton
                          variant={canUnlock && state.gems >= unlockGemCost ? 'blue' : 'gray'}
                          disabled={!canUnlock || state.gems < unlockGemCost}
                          onClick={() => onUnlockAndAssign(selectedHero.id, 'gems', roomId)}
                          className="!px-3 !py-1.5 text-[21px]"
                        >
                          <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-6 h-6" />{unlockGemCost}</span>
                        </TactileButton>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {isHomeRoom && (
                <div className="px-3 py-1.5 card-gold-glow text-[24px] font-display font-extrabold text-[#FFD23F] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  {t(lang, 'specialtyMatch')}
                </div>
              )}

              {/* Full Live Combat & Economic Stats Grid — icon + number */}
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 text-center">
                {(() => {
                  const sheet = SHEET_STAFF[selectedHero.id]
                    ? statsAtLevel(SHEET_STAFF[selectedHero.id].stats, selectedOwned?.level ?? 1)
                    : null;
                  const cells: { icon: GameIconName; label: string; val: React.ReactNode; col: string }[] = [
                    { icon: 'heart', label: 'HP', val: stats.hp, col: 'text-[#FF6B5E]' },
                    { icon: 'sword', label: 'ATK', val: stats.atk, col: 'text-[#FB7185]' },
                    ...(sheet && sheet.matk > 0
                      ? [{ icon: 'matk' as GameIconName, label: 'MATK', val: sheet.matk, col: 'text-[#C99BF5]' }]
                      : []),
                    ...(sheet
                      ? [
                          { icon: 'armor' as GameIconName, label: lang === 'vi' ? 'Giáp' : 'Armor', val: sheet.armor, col: 'text-[#B9C9D6]' },
                          { icon: 'mr' as GameIconName, label: lang === 'vi' ? 'Kháng phép' : 'Magic Resist', val: sheet.mr, col: 'text-[#C99BF5]' },
                          { icon: 'mana' as GameIconName, label: 'Mana', val: sheet.manaCap, col: 'text-[#38BDF8]' },
                        ]
                      : []),
                    { icon: 'crit', label: lang === 'vi' ? 'Chí mạng' : 'Crit', val: `${Math.round(stats.crit * 100)}%`, col: 'text-[#FF7A00]' },
                    { icon: 'speed', label: lang === 'vi' ? 'Tốc độ đánh' : 'Attack Speed', val: `${stats.aspd}/s`, col: 'text-[#38BDF8]' },
                    { icon: 'range', label: lang === 'vi' ? 'Tầm đánh' : 'Range', val: stats.range, col: 'text-[#FCA5A5]' },
                    { icon: 'move', label: lang === 'vi' ? 'Tốc độ chạy' : 'Move Speed', val: stats.moveSpeed, col: 'text-[#E9DCC0]' },
                    { icon: 'income', label: lang === 'vi' ? 'Thu nhập' : 'Income', val: `$${stats.income}/s`, col: 'text-[#FFD23F]' },
                    { icon: 'power', label: t(lang, 'powerWord'), val: stats.power, col: 'text-[#C084FC]' },
                  ];
                  return cells.map((s) => (
                    <div key={s.label} className="bg-[#12081F] border border-[#09040F] rounded-[8px] p-2 flex flex-col items-center gap-0.5" title={s.label} aria-label={s.label}>
                      <GameIcon name={s.icon} className="w-7 h-7" />
                      <div className={`font-display font-extrabold text-[26px] leading-none ${s.col} tabular-nums`}>
                        {s.val}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              {/* Skill & Dual Passives */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[21px]">
                <div className="bg-[#12081F] border border-[#09040F] rounded-[8px] p-2.5 space-y-1">
                  <div className="font-display font-extrabold text-[#FFD23F] flex items-center gap-1">
                    <Swords className="w-3.5 h-3.5" />
                    {t(lang, 'activeSkillLabel')}: {lang === 'vi' ? selectedHero.skillNameVi : selectedHero.skillName}
                  </div>
                  <p className="text-[#E9D5FF]">
                    {renderSkillDescSegments(getHeroSkill(selectedHero), lang).map((seg, i) =>
                      seg.color ? (
                        <span key={i} style={{ color: seg.color }} className="font-extrabold">{seg.text}</span>
                      ) : (
                        <span key={i}>{seg.text}</span>
                      )
                    )}
                  </p>
                  {sheetBasicText(selectedHero.id, lang) && (
                    <p className="text-[#B8A6D9]">
                      <span className="font-display font-extrabold text-[#E9D5FF]">{t(lang, 'basicLabel')}: </span>
                      <RichText text={sheetBasicText(selectedHero.id, lang)!} />
                    </p>
                  )}
                  <p className="text-[19px] text-[#38BDF8]">{t(lang, 'manaAutoCastNote')}</p>
                </div>

                <div className="bg-[#12081F] border border-[#09040F] rounded-[8px] p-2.5 space-y-1">
                  <div className="font-display font-extrabold text-[#34D399] flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5" />
                    {t(lang, 'dualPassivesLabel')} ({t(lang, 'tierWord')} {passiveTier}/3 · Lv.1/5/10)
                  </div>
                  <p className="text-[#FFE89E]">• {renderPassiveDesc(selectedHero.id, lang)}</p>
                </div>
              </div>

              {/* 3 Equipment Slots (Weapon / Accessory / Badge) */}
              {selectedOwned && (
                <div className="bg-[#12081F] border border-[#09040F] p-2.5 space-y-2">
                  <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">
                    {t(lang, 'gearTitle')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(['weapon', 'accessory', 'badge'] as EquipSlot[]).map((slot) => {
                      const equippedId = selectedOwned.equipment?.[slot];
                      const equippedItem = equippedId ? EQUIP_BY_ID[equippedId] : null;
                      const options = EQUIPMENT_CATALOG.filter(
                        (eq) => eq.slot === slot && (state.unlockedEquipment[eq.id] ?? 0) > 0
                      );
                      const slotLabel =
                        slot === 'weapon'
                          ? t(lang, 'slotWeapon')
                          : slot === 'accessory'
                          ? t(lang, 'slotAccessory')
                          : t(lang, 'slotBadge');
                      return (
                        <div key={slot} className="bg-[#1D1030] border border-[#09040F] p-2 space-y-1">
                          <div className="text-[20px] font-display font-extrabold text-[#B8A6D9] uppercase">
                            {slotLabel}
                          </div>
                          <div className="text-[21px] font-bold text-[#FFD23F] break-words leading-tight">
                            {equippedItem ? equippedItem.name : t(lang, 'emptySlot')}
                          </div>
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {equippedItem && (
                              <button
                                onClick={() => onEquipItem(selectedHero.id, slot, undefined)}
                                className="px-2 py-1 min-h-10 bg-[#D92B2B] text-white text-[18px] leading-tight font-bold cursor-pointer"
                              >
                                {t(lang, 'removeBtn')}
                              </button>
                            )}
                            {options.map((opt) => (
                              <button
                                key={opt.id}
                                onClick={() => onEquipItem(selectedHero.id, slot, opt.id)}
                                className={`px-2 py-1 min-h-10 text-[18px] leading-tight text-center break-words font-bold border border-[#09040F] cursor-pointer ${
                                  equippedId === opt.id
                                    ? 'bg-[#34C759] text-[#09040F]'
                                    : 'bg-[#28173F] text-[#E9D5FF]'
                                }`}
                              >
                                {opt.name.split(' ')[0]} (+{opt.atkPct}%A/+{opt.incomePct}%$)
                              </button>
                            ))}
                            {options.length === 0 && (
                              <span className="text-[18px] text-[#64748B]">{t(lang, 'winAuditsForGear')}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </WoodModal>
    </div>
  );
};
