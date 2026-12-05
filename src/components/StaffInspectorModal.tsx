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
  heroUnlockShardsNeeded,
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
  const [detailTab, setDetailTab] = useState<'actions' | 'stats' | 'gear'>('actions');
  const [selectedHeroId, setSelectedHeroId] = useState<string>(
    initialHeroId ?? assigned[0]?.heroId ?? roomDef.signatureHeroId
  );
  const vi = lang === 'vi';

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
  const unlockShardsNeeded = heroUnlockShardsNeeded(selectedHero.rarity);
  const unlockCashCost = heroUnlockCash(selectedHero.rarity, selectedHero.country);
  const unlockGemCost = UNLOCK_GEMS[selectedHero.rarity];
  const canUnlock = !selectedOwned && shardsAvail >= unlockShardsNeeded;
  const levelShardsNeeded = selectedOwned ? heroLevelUpShards(selectedOwned.level, selectedHero.rarity) : 0;
  const levelCashCost = selectedOwned ? heroUpgradeCost(selectedHero, selectedOwned.level) : 0;
  const levelGemCost = gemsForCash(levelCashCost, selectedHero.country);
  const canLevelUp = Boolean(selectedOwned && selectedOwned.level < 20 && shardsAvail >= levelShardsNeeded);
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
  const starShardsNeeded = selectedOwned ? heroStarUpShards(selectedOwned.stars, selectedHero.rarity) : 0;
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
      <div className="space-y-2">
        {/* Sub-Tabs: Room Staff vs Room Trap */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex gap-1.5">
            <button
              onClick={() => setTab('staff')}
              className={`px-3 py-1 border-2 border-[#09040F] font-display font-bold text-[13px] cursor-pointer btn-3d ${
                tab === 'staff'
                  ? 'bg-gradient-to-b from-[#34C759] to-[#1E8E3E] text-white'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              {t(lang, 'staff')}{assigned[0] ? ' — ' + (HERO_BY_ID[assigned[0].heroId] ? getHeroLocalized(lang, HERO_BY_ID[assigned[0].heroId]).name : '') + ' Lv.' + assigned[0].level : ''}
            </button>
            <button
              onClick={() => setTab('trap')}
              className={`px-3 py-1 border-2 border-[#09040F] font-display font-bold text-[13px] cursor-pointer btn-3d flex items-center gap-1 ${
                tab === 'trap'
                  ? 'bg-gradient-to-b from-[#FFB703] to-[#D97706] text-[#09040F]'
                  : 'bg-[#28173F] text-[#E9D5FF]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              {t(lang, 'defenseTrap')} (Lv.{roomState.trapLevel})
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-[#B8A6D9] font-semibold">
              {t(lang, 'signature')}: {HERO_BY_ID[roomDef.signatureHeroId] ? getHeroLocalized(lang, HERO_BY_ID[roomDef.signatureHeroId]).name : ''} (+25%)
            </span>
            {(state.branches[state.activeCountry]?.inheritedSpeedPerRoom ?? 0) > 0 && (
              <span className="text-[#34D399] font-semibold">
                {t(lang, 'inheritedSpeed')}: +{formatMoney(state.branches[state.activeCountry].inheritedSpeedPerRoom)}/s
              </span>
            )}
          </div>
        </div>

        {tab === 'trap' ? (
          <div className="card-gold-glow p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="font-display font-bold text-[16px] text-[#FFD23F]">
                  {lang === 'vi' ? roomDef.trap.nameVi : roomDef.trap.name} · Lv.{roomState.trapLevel}
                </div>
                <p className="text-[12px] text-[#E9D5FF] mt-0.5 leading-snug">
                  {lang === 'vi' ? roomDef.trap.descVi : roomDef.trap.desc}
                </p>
              </div>
              <span
                style={{ borderColor: roomDef.trap.color, color: roomDef.trap.color }}
                className="px-2.5 py-1 border-2 bg-[#12081F] font-display font-bold text-[12px] leading-tight"
              >
                {roomDef.trap.effect} · CD {roomDef.trap.cooldownSec}s
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="card-plum p-2">
                <div className="text-[11px] text-[#B8A6D9] font-semibold">{t(lang, 'currentDamage')}</div>
                <div className="font-display font-extrabold text-lg text-[#FB7185]">
                  {tDmg} DMG
                </div>
              </div>
              <div className="card-plum p-2">
                <div className="text-[11px] text-[#B8A6D9] font-semibold">{t(lang, 'nextLevel')}</div>
                <div className="font-display font-extrabold text-lg text-[#34D399]">
                  {tNextDmg} DMG
                </div>
              </div>
            </div>

            <TactileButton
              variant={state.cash >= tCost ? 'green' : 'gray'}
              disabled={state.cash < tCost}
              onClick={() => onUpgradeTrap(roomId)}
              className="w-full !py-1.5 text-[14px]"
            >
              <span className="flex items-center justify-center gap-1.5 tabular-nums">
                <SkullCoinIcon className="w-4 h-4" />
                {t(lang, 'upgradeTrap')} {t(lang, 'upgradeToLevel').replace('{from}', String(roomState.trapLevel)).replace('{to}', String(roomState.trapLevel + 1))} ({formatMoney(tCost)})
              </span>
            </TactileButton>
            {state.cash < tCost && (
              <div className="text-center text-[11px] font-semibold leading-tight text-[#FB7185]">
                {t(lang, 'needMoreCash').replace('{amount}', formatExactMoney(tCost - state.cash, lang))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {/* Slim Horizontal Candidate Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 parchment-scroll">
              {candidateHeroes.map((h) => {
                const o = state.ownedHeroes[h.id];
                const isInThisRoom = o?.assignedRoomId === roomId;
                const isSpec = h.specialtyRoom === roomId;
                const isSelected = selectedHero.id === h.id;
                return (
                  <button
                    key={h.id}
                    onClick={() => setSelectedHeroId(h.id)}
                    className={`relative p-1.5 shrink-0 flex flex-col items-center gap-0.5 cursor-pointer transition min-w-[74px] max-w-[88px] ${
                      isSelected
                        ? 'card-gold-glow'
                        : isInThisRoom
                        ? 'bg-[#173628] border-2 border-[#34C759]'
                        : 'card-plum hover:brightness-115'
                    }`}
                  >
                    <HeroPixelPortrait hero={h} size={36} locked={!o} goldGlow={isSpec && Boolean(o)} />
                    <span className="font-display font-bold text-[11px] text-[#F4ECFF] w-full truncate leading-tight text-center">
                      {getHeroLocalized(lang, h).name}
                    </span>
                    {isInThisRoom ? (
                      <span className="text-[10px] font-bold text-[#34D399] leading-none">{t(lang, 'currentRoom')}</span>
                    ) : isSpec ? (
                      <span className="text-[10px] font-bold text-[#FFD23F] leading-none">★ +25%</span>
                    ) : !o ? (
                      <span className="text-[10px] font-bold text-[#1CCAD8] leading-none tabular-nums">
                        {state.heroShards[h.id] ?? 0}/{heroUnlockShardsNeeded(h.rarity)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#94A3B8] leading-none">
                        {o.assignedRoomId ? `#${ROOM_BY_ID[o.assignedRoomId]?.order + 1}` : t(lang, 'available')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Staff Compact Card + Inner Sub-Tabs */}
            <div className={`${rarityCardClass(selectedHero.rarity)} p-2.5 space-y-2`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <HeroPixelPortrait hero={selectedHero} size={46} goldGlow={isHomeRoom} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display font-bold text-[15px] text-[#FFD23F]">
                        {getHeroLocalized(lang, selectedHero).name}
                      </span>
                      <span style={{ color: RARITY_LABELS[selectedHero.rarity].text }} className="text-[12px] font-bold">
                        {RARITY_LABELS[selectedHero.rarity][lang === 'vi' ? 'vi' : 'en']}
                      </span>
                      {selectedOwned && (
                        <span className="text-[12px] font-bold text-[#E9D5FF] tabular-nums">
                          · Lv.{selectedOwned.level}/20 · <span className="text-[#FFD23F]">{'★'.repeat(selectedOwned.stars)}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#B8A6D9] flex items-center gap-1 flex-wrap leading-tight">
                      <span>{getRoomName(lang, selectedHero.specialtyRoom, ROOM_BY_ID[selectedHero.specialtyRoom]?.defaultName ?? '')}</span>
                      <RoleTag role={selectedHero.role} lang={lang} />
                      <RoomRoleTag roomRole={selectedHero.roomRole} lang={lang} />
                    </div>
                  </div>
                </div>

                {/* 3 Sub-Tabs for Detail Panel */}
                <div className="flex flex-wrap gap-1 shrink-0">
                  <button
                    onClick={() => setDetailTab('actions')}
                    className={`px-2 py-1 rounded border border-[#4C3575] text-[11px] font-bold cursor-pointer ${detailTab === 'actions' ? 'bg-[#FFD23F] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
                  >
                    {vi ? 'Nâng cấp' : 'Actions'}
                  </button>
                  <button
                    onClick={() => setDetailTab('stats')}
                    className={`px-2 py-1 rounded border border-[#4C3575] text-[11px] font-bold cursor-pointer ${detailTab === 'stats' ? 'bg-[#1CCAD8] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
                  >
                    {vi ? 'Chỉ số & Kỹ năng' : 'Stats & Skill'}
                  </button>
                  {selectedOwned && (
                    <button
                      onClick={() => setDetailTab('gear')}
                      className={`px-2 py-1 rounded border border-[#4C3575] text-[11px] font-bold cursor-pointer ${detailTab === 'gear' ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
                    >
                      {t(lang, 'gearTitle')}
                    </button>
                  )}
                </div>
              </div>

              {detailTab === 'actions' && (
                <div className="bg-[#12081F]/80 border border-[#09040F] p-2.5 space-y-2">
                  {selectedOwned ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="inline-flex items-center gap-1 font-bold text-[#1CCAD8] tabular-nums">
                          <GameIcon name="shard" className="w-4 h-4" />{shardsAvail} {t(lang, 'shardsLabel')}
                        </span>
                        {isHomeRoom && (
                          <span className="text-[11px] font-bold text-[#FFD23F] inline-flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5" />{t(lang, 'specialtyMatch')}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {roomId !== 'gate' && (
                          selectedOwned.assignedRoomId === roomId ? (
                            <TactileButton
                              variant="red"
                              disabled={selectedHero.id === roomDef.signatureHeroId}
                              onClick={() => onAssignToRoom(selectedHero.id, null)}
                              className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                            >
                              {selectedHero.id === roomDef.signatureHeroId ? '★ ' + t(lang, 'heroes') : t(lang, 'unassign')}
                            </TactileButton>
                          ) : (
                            <TactileButton
                              variant={assigned.length < staffCap || selectedHero.id === roomDef.signatureHeroId ? 'green' : 'gray'}
                              disabled={assigned.length >= staffCap && selectedHero.id !== roomDef.signatureHeroId}
                              onClick={() => onAssignToRoom(selectedHero.id, roomId)}
                              className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                            >
                              {t(lang, 'moveRoom')}
                            </TactileButton>
                          )
                        )}
                        {selectedOwned.level < 20 ? (
                          <>
                            <TactileButton
                              variant={canLevelUp && state.cash >= levelCashCost ? 'gold' : 'gray'}
                              disabled={!canLevelUp || state.cash < levelCashCost}
                              onClick={() => onLevelUpHero(selectedHero.id, 'cash')}
                              className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                            >
                              <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap"><GameIcon name="levelUp" className="w-3.5 h-3.5" />{levelTargetText} · <GameIcon name="shard" className="w-3.5 h-3.5" />{levelShardsNeeded} · <GameIcon name="banknote" className="w-3.5 h-3.5" />{formatMoney(levelCashCost)}</span>
                            </TactileButton>
                            <TactileButton
                              variant={canLevelUp && state.gems >= levelGemCost ? 'blue' : 'gray'}
                              disabled={!canLevelUp || state.gems < levelGemCost}
                              onClick={() => onLevelUpHero(selectedHero.id, 'gems')}
                              className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                            >
                              <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="levelUp" className="w-3.5 h-3.5" />{levelTargetText} · <GameIcon name="gem" className="w-3.5 h-3.5" />{levelGemCost}</span>
                            </TactileButton>
                          </>
                        ) : (
                          <span className="font-display font-bold text-[12px] text-[#FFD23F]">{t(lang, 'maxLevelLabel')}</span>
                        )}
                        {selectedOwned.stars < 5 ? (
                          <>
                            <TactileButton
                              variant={canStarUp && state.cash >= starCashCost ? 'gold' : 'gray'}
                              disabled={!canStarUp || state.cash < starCashCost}
                              onClick={() => onStarUpHero(selectedHero.id, 'cash')}
                              className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                            >
                              <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="star" className="w-3.5 h-3.5" />{starShardsNeeded}<GameIcon name="shard" className="w-3.5 h-3.5" /> · {formatMoney(starCashCost)}</span>
                            </TactileButton>
                            <TactileButton
                              variant={canStarUp && state.gems >= starGemCost ? 'blue' : 'gray'}
                              disabled={!canStarUp || state.gems < starGemCost}
                              onClick={() => onStarUpHero(selectedHero.id, 'gems')}
                              className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                            >
                              <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-3.5 h-3.5" />{starGemCost}</span>
                            </TactileButton>
                          </>
                        ) : (
                          <span className="font-display font-bold text-[12px] text-[#FFD23F]">{t(lang, 'maxStarsLabel')}</span>
                        )}
                      </div>
                      {levelBlockedReason && (
                        <div className="text-[11px] font-semibold text-[#FB7185]">{levelBlockedReason}</div>
                      )}
                      {sheetTagline(selectedHero.id, lang) && (
                        <div className="text-[11px] italic text-[#B8A6D9]">“{sheetTagline(selectedHero.id, lang)}”</div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="inline-flex items-center gap-1 font-bold text-[#1CCAD8] tabular-nums">
                          <GameIcon name="shard" className="w-4 h-4" />{shardsAvail}/{unlockShardsNeeded}
                        </span>
                        <span className="text-[11px] text-[#8B7BB8]">{t(lang, 'universal_shard_name')} — <RichText text={t(lang, 'universal_shard_desc')} /></span>
                      </div>
                      <SegmentedBar percent={Math.min(100, Math.round((shardsAvail / Math.max(1, unlockShardsNeeded)) * 100))} segments={5} heightClass="h-1.5" />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <TactileButton
                          variant={canUnlock && state.cash >= unlockCashCost ? 'green' : 'gray'}
                          disabled={!canUnlock || state.cash < unlockCashCost}
                          onClick={() => onUnlockAndAssign(selectedHero.id, 'cash', roomId)}
                          className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                        >
                          {t(lang, 'unlockBtn')} {formatMoney(unlockCashCost)}
                        </TactileButton>
                        <TactileButton
                          variant={canUnlock && state.gems >= unlockGemCost ? 'blue' : 'gray'}
                          disabled={!canUnlock || state.gems < unlockGemCost}
                          onClick={() => onUnlockAndAssign(selectedHero.id, 'gems', roomId)}
                          className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                        >
                          <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-3.5 h-3.5" />{unlockGemCost}</span>
                        </TactileButton>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'stats' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 text-center">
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
                              { icon: 'armor' as GameIconName, label: vi ? 'Giáp' : 'Armor', val: sheet.armor, col: 'text-[#B9C9D6]' },
                              { icon: 'mr' as GameIconName, label: vi ? 'Kháng phép' : 'MR', val: sheet.mr, col: 'text-[#C99BF5]' },
                              { icon: 'mana' as GameIconName, label: 'Mana', val: sheet.manaCap, col: 'text-[#38BDF8]' },
                            ]
                          : []),
                        { icon: 'crit', label: vi ? 'Chí mạng' : 'Crit', val: `${Math.round(stats.crit * 100)}%`, col: 'text-[#FF7A00]' },
                        { icon: 'speed', label: vi ? 'Tốc đánh' : 'ASPD', val: `${stats.aspd}/s`, col: 'text-[#38BDF8]' },
                        { icon: 'range', label: vi ? 'Tầm' : 'Range', val: stats.range, col: 'text-[#FCA5A5]' },
                        { icon: 'move', label: vi ? 'Chạy' : 'Speed', val: stats.moveSpeed, col: 'text-[#E9DCC0]' },
                        { icon: 'income', label: vi ? 'Thu' : 'Inc', val: `$${stats.income}/s`, col: 'text-[#FFD23F]' },
                        { icon: 'power', label: t(lang, 'powerWord'), val: stats.power, col: 'text-[#C084FC]' },
                      ];
                      return cells.map((s) => (
                        <div key={s.label} className="bg-[#12081F] border border-[#09040F] rounded-[6px] p-1 flex flex-col items-center gap-0.5" title={s.label}>
                          <div className="flex items-center gap-1">
                            <GameIcon name={s.icon} className="w-3.5 h-3.5" />
                            <span className="text-[10px] text-[#B8A6D9]">{s.label}</span>
                          </div>
                          <div className={`font-display font-bold text-[13px] leading-none ${s.col} tabular-nums`}>
                            {s.val}
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] leading-snug">
                    <div className="bg-[#12081F] border border-[#09040F] rounded-[6px] p-2 space-y-0.5">
                      <div className="font-display font-bold text-[12px] text-[#FFD23F] flex items-center gap-1">
                        <Swords className="w-3 h-3" />
                        {lang === 'vi' ? selectedHero.skillNameVi : selectedHero.skillName}
                      </div>
                      <p className="text-[#E9D5FF]">
                        {renderSkillDescSegments(getHeroSkill(selectedHero), lang).map((seg, i) =>
                          seg.color ? <span key={i} style={{ color: seg.color }} className="font-bold">{seg.text}</span> : <span key={i}>{seg.text}</span>
                        )}
                      </p>
                      {sheetBasicText(selectedHero.id, lang) && (
                        <p className="text-[#B8A6D9]">
                          <span className="font-bold text-[#E9D5FF]">{t(lang, 'basicLabel')}: </span>
                          <RichText text={sheetBasicText(selectedHero.id, lang)!} />
                        </p>
                      )}
                    </div>
                    <div className="bg-[#12081F] border border-[#09040F] rounded-[6px] p-2 space-y-0.5">
                      <div className="font-display font-bold text-[12px] text-[#34D399] flex items-center gap-1">
                        <Shield className="w-3 h-3" />
                        {t(lang, 'dualPassivesLabel')} ({t(lang, 'tierWord')} {passiveTier}/3)
                      </div>
                      <p className="text-[#FFE89E]">• {renderPassiveDesc(selectedHero.id, lang)}</p>
                      <p className="text-[10px] text-[#38BDF8]">{t(lang, 'manaAutoCastNote')}</p>
                    </div>
                  </div>
                </div>
              )}

              {detailTab === 'gear' && selectedOwned && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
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
                        <div className="text-[11px] font-bold text-[#B8A6D9]">{slotLabel}</div>
                        <div className="text-[12px] font-bold text-[#FFD23F] truncate">
                          {equippedItem ? equippedItem.name : t(lang, 'emptySlot')}
                        </div>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {equippedItem && (
                            <button
                              onClick={() => onEquipItem(selectedHero.id, slot, undefined)}
                              className="px-2 py-0.5 bg-[#D92B2B] text-white text-[11px] font-bold cursor-pointer"
                            >
                              {t(lang, 'removeBtn')}
                            </button>
                          )}
                          {options.map((opt) => (
                            <button
                              key={opt.id}
                              onClick={() => onEquipItem(selectedHero.id, slot, opt.id)}
                              className={`px-2 py-0.5 text-[11px] font-bold border border-[#09040F] cursor-pointer ${
                                equippedId === opt.id
                                  ? 'bg-[#34C759] text-[#09040F]'
                                  : 'bg-[#28173F] text-[#E9D5FF]'
                              }`}
                            >
                              {opt.name.split(' ')[0]} (+{opt.atkPct}%A/+{opt.incomePct}%$)
                            </button>
                          ))}
                          {options.length === 0 && (
                            <span className="text-[11px] text-[#64748B]">{t(lang, 'winAuditsForGear')}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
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
