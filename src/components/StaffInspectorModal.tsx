import React, { useState } from 'react';
import { RichText } from './RichText';
import { ShardIcon } from './ShardIcon';
import { ROLE_SKILL, SHEET_STAFF, statsAtLevel } from '../data/combatStats';
import { describePassive, describeSkill, passiveName, skillName } from '../data/descriptions';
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
import { getRoomName, RARITY_LABELS, t } from '../utils/i18n';
import {
  HeroPixelPortrait, rarityCardClass,
  RoleTag,
  RoomRoleTag,
  SegmentedBar,
  SkullCoinIcon,
  TactileButton,
  WoodModal,
} from './ChunkyUI';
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
  const universalShards = state.universalShards ?? 0;
  const shardsTotal = shardsOwned + universalShards;
  const unlockShardsNeeded = UNLOCK_SHARDS[selectedHero.rarity];
  const unlockCashCost = heroUnlockCash(selectedHero.rarity, state.activeCountry);
  const unlockGemCost = UNLOCK_GEMS[selectedHero.rarity];
  const canUnlock = !selectedOwned && shardsTotal >= unlockShardsNeeded;
  const levelShardsNeeded = selectedOwned ? heroLevelUpShards(selectedOwned.level, selectedHero.rarity) : 0;
  const levelCashCost = selectedOwned ? heroUpgradeCost(selectedOwned.level, selectedHero.rarity, state.activeCountry) : 0;
  const levelGemCost = gemsForCash(levelCashCost, state.activeCountry);
  const canLevelUp = Boolean(selectedOwned && selectedOwned.level < 20 && shardsTotal >= levelShardsNeeded);
  const starShardsNeeded = selectedOwned ? heroStarUpShards(selectedOwned.stars) : 0;
  const starCashCost = selectedOwned ? heroStarUpCash(selectedHero.rarity, selectedOwned.stars, state.activeCountry) : 0;
  const starGemCost = gemsForCash(starCashCost, state.activeCountry);
  const canStarUp = Boolean(selectedOwned && selectedOwned.stars < 5 && shardsTotal >= starShardsNeeded);
  const isHomeRoom = selectedHero.specialtyRoom === roomId;
  const passiveTier =
    (selectedOwned?.level ?? 1) >= 10 ? 3 : (selectedOwned?.level ?? 1) >= 5 ? 2 : 1;

  const discount = getCostDiscountRatio(state);
  const tCost = trapUpgradeCost(roomDef, roomState.trapLevel, discount);
  const tDmg = trapDamage(roomDef, roomState.trapLevel);
  const tNextDmg = trapDamage(roomDef, roomState.trapLevel + 1);
const candidateHeroes = [selectedHero];

  return (
    <div className="relative z-[70]">
    <WoodModal
      title={`${roomDef.order + 1}. ${getRoomName(lang, roomId, roomDef.defaultName)}`}
      onClose={onClose}
      maxWidth="max-w-3xl"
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
              {t(lang, 'staff')}{assigned[0] ? ' — ' + (HERO_BY_ID[assigned[0].heroId]?.name ?? '') + ' Lv.' + assigned[0].level : ''}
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
          <span className="text-[24px] text-[#B8A6D9] font-bold">
            {t(lang, 'signature')}: {HERO_BY_ID[roomDef.signatureHeroId]?.name} (+25% {t(lang, 'income')})
          </span>
          {(state.branches[state.activeCountry]?.inheritedSpeedPerRoom ?? 0) > 0 && (
            <span className="text-[24px] text-[#34D399] font-bold">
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
                <p className="text-[24px] text-[#E9D5FF] mt-1">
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
                <div className="text-[22px] text-[#B8A6D9] uppercase font-bold">{t(lang, 'currentDamage')}</div>
                <div className="font-display font-extrabold text-2xl text-[#FB7185] text-stroke-sm">
                  {tDmg} DMG
                </div>
              </div>
              <div className="card-plum p-3">
                <div className="text-[22px] text-[#B8A6D9] uppercase font-bold">{t(lang, 'nextLevel')}</div>
                <div className="font-display font-extrabold text-2xl text-[#34D399] text-stroke-sm">
                  {tNextDmg} DMG
                </div>
              </div>
            </div>

            <TactileButton
              variant={state.cash >= tCost ? 'green' : 'gray'}
              disabled={state.cash < tCost}
              onClick={() => onUpgradeTrap(roomId)}
              className="w-full py-2.5 text-[32px]"
            >
              <span className="flex items-center justify-center gap-2">
                <SkullCoinIcon className="w-5 h-5" />
                {t(lang, 'upgradeTrap')} ({formatMoney(tCost)})
              </span>
            </TactileButton>
          </div>
        ) : (
          /* STAFF ASSIGN & DETAILED INSPECTOR */
          <div className="space-y-4">
            {/* Horizontal Picker Strip of Room Candidates */}
            <div>
              <div className="text-[24px] font-display font-extrabold text-[#FFD23F] mb-1.5">
                {t(lang, 'signaturePerson')}{assigned[0] ? ' — ' + (HERO_BY_ID[assigned[0].heroId]?.name ?? '') + ' Lv.' + assigned[0].level : ''}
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
                        {h.name}
                      </span>
                      {isInThisRoom ? (
                        <span className="text-[18px] font-extrabold text-[#34D399] leading-tight text-center">{t(lang, 'currentRoom')}</span>
                      ) : isSpec ? (
                        <span className="text-[18px] font-extrabold text-[#FFD23F] leading-tight text-center">★ +25%</span>
                      ) : !o ? (
                        <span className="text-[18px] font-extrabold text-[#1CCAD8] leading-tight text-center">
                          {state.heroShards[h.id] ?? 0}/{UNLOCK_SHARDS[h.rarity]}🧩
                        </span>
                      ) : (
                        <span className="text-[18px] text-[#94A3B8] leading-tight text-center">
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
                        {selectedHero.name}
                      </span>
                      <span
                        style={{ color: RARITY_LABELS[selectedHero.rarity].text }}
                        className="text-[24px] font-display font-extrabold uppercase"
                      >
                        {RARITY_LABELS[selectedHero.rarity][lang === 'vi' ? 'vi' : 'en']}
                      </span>
                    </div>
                    <div className="text-[24px] text-[#B8A6D9] leading-tight break-words">
                      {t(lang, 'profileLabel')}: {selectedHero.realName} ·{' '}
                      <RoleTag role={selectedHero.role} lang={lang} /> ·{' '}
                      <RoomRoleTag roomRole={selectedHero.roomRole} lang={lang} />
                    </div>
                    {selectedOwned && (
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-[24px] font-display font-extrabold text-[#E9D5FF]">
                          LV.{selectedOwned.level}/20
                        </span>
                        <span className="text-[24px] text-[#FFD23F]">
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
                      <div className="flex items-center gap-2">
                        <ShardIcon heroId={selectedHero.id} rarity={selectedHero.rarity} count={shardsOwned} size={44} />
                        <ShardIcon count={universalShards} size={44} />
                        <span className="text-[20px] font-bold text-[#B8A6D9]">{t(lang, 'universalShardNote')}</span>
                      </div>
                      {selectedOwned.assignedRoomId === roomId ? (
                        <TactileButton
                          variant="red"
                          disabled={selectedHero.id === roomDef.signatureHeroId} onClick={() => onAssignToRoom(selectedHero.id, null)}
                          className="!px-3 !py-1.5 text-[24px]"
                        >
                          {selectedHero.id === roomDef.signatureHeroId ? '★ ' + t(lang, 'heroes') : t(lang, 'unassign')}
                        </TactileButton>
                      ) : (
                        <TactileButton
                          variant={assigned.length < staffCap || selectedHero.id === roomDef.signatureHeroId ? 'green' : 'gray'}
                          disabled={assigned.length >= staffCap && selectedHero.id !== roomDef.signatureHeroId}
                          onClick={() => onAssignToRoom(selectedHero.id, roomId)}
                          className="!px-3 !py-1.5 text-[24px]"
                        >
                          {t(lang, 'moveRoom')}
                        </TactileButton>
                      )}
                      {selectedOwned.level < 20 ? (
                        <div className="flex flex-wrap gap-1.5">
                          <TactileButton
                            variant={canLevelUp && state.cash >= levelCashCost ? 'gold' : 'gray'}
                            disabled={!canLevelUp || state.cash < levelCashCost}
                            onClick={() => onLevelUpHero(selectedHero.id, 'cash')}
                            className="!px-2.5 !py-1.5 text-[24px]"
                          >
                            {t(lang, 'levelUpBtn')} {levelShardsNeeded}🧩 {formatMoney(levelCashCost)}
                          </TactileButton>
                          <TactileButton
                            variant={canLevelUp && state.gems >= levelGemCost ? 'blue' : 'gray'}
                            disabled={!canLevelUp || state.gems < levelGemCost}
                            onClick={() => onLevelUpHero(selectedHero.id, 'gems')}
                            className="!px-2.5 !py-1.5 text-[24px]"
                          >
                            {levelGemCost}💎
                          </TactileButton>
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
                            className="!px-2.5 !py-1.5 text-[24px]"
                          >
                            {t(lang, 'starUpBtn')} {starShardsNeeded}🧩 {formatMoney(starCashCost)}
                          </TactileButton>
                          <TactileButton
                            variant={canStarUp && state.gems >= starGemCost ? 'blue' : 'gray'}
                            disabled={!canStarUp || state.gems < starGemCost}
                            onClick={() => onStarUpHero(selectedHero.id, 'gems')}
                            className="!px-2.5 !py-1.5 text-[24px]"
                          >
                            {starGemCost}💎
                          </TactileButton>
                        </div>
                      ) : (
                        <span className="font-display font-extrabold text-[24px] text-[#FFD23F]">{t(lang, 'maxStarsLabel')}</span>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <ShardIcon heroId={selectedHero.id} rarity={selectedHero.rarity} count={shardsOwned} size={44} />
                        <span className="text-[24px] font-display font-extrabold text-[#1CCAD8]">{shardsOwned}/{unlockShardsNeeded}</span>
                        <ShardIcon count={universalShards} size={44} />
                      </div>
                      <div className="w-40">
                        <SegmentedBar
                          percent={Math.min(100, Math.round((shardsOwned / Math.max(1, unlockShardsNeeded)) * 100))}
                          segments={5}
                          heightClass="h-1.5"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <TactileButton
                          variant={canUnlock && state.cash >= unlockCashCost ? 'green' : 'gray'}
                          disabled={!canUnlock || state.cash < unlockCashCost}
                          onClick={() => onUnlockAndAssign(selectedHero.id, 'cash', roomId)}
                          className="!px-3 !py-1.5 text-[24px]"
                        >
                          {t(lang, 'unlockBtn')} {formatMoney(unlockCashCost)}
                        </TactileButton>
                        <TactileButton
                          variant={canUnlock && state.gems >= unlockGemCost ? 'blue' : 'gray'}
                          disabled={!canUnlock || state.gems < unlockGemCost}
                          onClick={() => onUnlockAndAssign(selectedHero.id, 'gems', roomId)}
                          className="!px-3 !py-1.5 text-[24px]"
                        >
                          {unlockGemCost}💎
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

              {/* Full 13-stat combat grid (current level + Lv20 preview) */}
              {(() => {
                const full = stats.full;
                const lv1Full = getHeroCombatStats(selectedHero, selectedOwned ? { ...selectedOwned, level: 1 } : undefined).full;
                const lv20 = statsAtLevel(lv1Full, 20);
                const rows: { label: string; val: string; next: string; col: string }[] = [
                  { label: t(lang, 'statHp'), val: `${full.hp}`, next: `${lv20.hp}`, col: 'text-[#EF4444]' },
                  { label: t(lang, 'statAtk'), val: `${full.atk}`, next: `${lv20.atk}`, col: 'text-[#F87171]' },
                  { label: t(lang, 'statMatk'), val: `${full.matk}`, next: `${lv20.matk}`, col: 'text-[#C084FC]' },
                  { label: t(lang, 'statArmor'), val: `${full.armor}`, next: `${lv20.armor}`, col: 'text-[#9CA3AF]' },
                  { label: t(lang, 'statMr'), val: `${full.mr}`, next: `${lv20.mr}`, col: 'text-[#D8B4FE]' },
                  { label: t(lang, 'statCrit'), val: `${Math.round(full.crit * 100)}%`, next: `${Math.round(lv20.crit * 100)}%`, col: 'text-[#FB923C]' },
                  { label: t(lang, 'statPen'), val: `${full.pen}`, next: `${lv20.pen}`, col: 'text-[#FCA5A5]' },
                  { label: t(lang, 'statMpen'), val: `${full.mpen}`, next: `${lv20.mpen}`, col: 'text-[#E9D5FF]' },
                  { label: t(lang, 'statMana'), val: `${full.manaCap}`, next: `${lv20.manaCap}`, col: 'text-[#60A5FA]' },
                  { label: t(lang, 'statAspd'), val: `${full.aspd}/s`, next: `${lv20.aspd}/s`, col: 'text-[#38BDF8]' },
                  { label: t(lang, 'statRange'), val: `${full.range}`, next: `${lv20.range}`, col: 'text-[#2DD4BF]' },
                  { label: t(lang, 'statSpeed'), val: `${full.moveSpeed}`, next: `${lv20.moveSpeed}`, col: 'text-[#4ADE80]' },
                  { label: '$/S', val: `$${stats.income}`, next: '', col: 'text-[#FFD23F]' },
                  { label: t(lang, 'powerWord'), val: `${stats.power}`, next: '', col: 'text-[#FACC15]' },
                ];
                return (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center" data-testid="stat-grid">
                    {rows.map((r) => (
                      <div key={r.label} className="bg-[#12081F] border border-[#09040F] p-2">
                        <div className="text-[20px] font-bold text-[#94A3B8]">{r.label}</div>
                        <div className={`font-display font-extrabold text-[28px] ${r.col} tabular-nums`}>{r.val}</div>
                        {r.next && r.next !== r.val && (
                          <div className="text-[18px] font-bold text-[#64748B] tabular-nums">{t(lang, 'statLv20')}: {r.next}</div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* Skill & Passive with colored numbers (generated from combat constants) */}
              {(() => {
                const sheet = SHEET_STAFF[selectedHero.id];
                const skDef = sheet ? sheet.skill : ROLE_SKILL[selectedHero.role];
                const psDef = sheet ? sheet.passive : null;
                const sName = sheet ? skillName(skDef.id, lang) : lang === 'vi' ? selectedHero.skillNameVi : selectedHero.skillName;
                const sDesc = describeSkill(skDef, stats.manaCap, lang);
                const pName = psDef ? passiveName(psDef.id, lang) : '';
                const pDesc = psDef ? describePassive(psDef, lang) : (lang === 'vi' ? selectedHero.combatPassiveVi : selectedHero.combatPassive);
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[24px]" data-testid="skill-desc">
                    <div className="bg-[#12081F] border border-[#09040F] p-2.5 space-y-1">
                      <div className="font-display font-extrabold text-[#FFD23F] flex items-center gap-1">
                        <Swords className="w-3.5 h-3.5" />
                        {t(lang, 'skillLabel')}: {sName}
                      </div>
                      <p className="text-[#E9D5FF]"><RichText text={sDesc} /></p>
                      <p className="text-[22px] text-[#60A5FA]">
                        <RichText text={`{mana:${stats.manaCap}}`} /> {t(lang, 'statMana')}
                      </p>
                    </div>
                    <div className="bg-[#12081F] border border-[#09040F] p-2.5 space-y-1">
                      <div className="font-display font-extrabold text-[#34D399] flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5" />
                        {t(lang, 'passiveLabel')}{pName ? `: ${pName}` : ''}
                      </div>
                      <p className="text-[#FFE89E]">• {lang === 'vi' ? selectedHero.econPassiveVi : selectedHero.econPassive}</p>
                      <p className="text-[#E9D5FF]">• <RichText text={pDesc} /></p>
                    </div>
                  </div>
                );
              })()}

              {/* 3 Equipment Slots (Weapon / Accessory / Badge) */}
              {selectedOwned && (
                <div className="bg-[#12081F] border border-[#09040F] p-2.5 space-y-2">
                  <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">
                    {lang === 'vi' ? 'TRANG BỊ VĂN PHÒNG (3 Ô TRANG BỊ)' : 'OFFICE GEAR (3 EQUIPMENT SLOTS)'}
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
                          ? lang === 'vi' ? 'VŨ KHÍ' : 'WEAPON'
                          : slot === 'accessory'
                          ? lang === 'vi' ? 'PHỤ KIỆN' : 'ACCESSORY'
                          : lang === 'vi' ? 'HUY HIỆU' : 'BADGE';
                      return (
                        <div key={slot} className="bg-[#1D1030] border border-[#09040F] p-2 space-y-1">
                          <div className="text-[20px] font-display font-extrabold text-[#B8A6D9] uppercase">
                            {slotLabel}
                          </div>
                          <div className="text-[24px] font-bold text-[#FFD23F] break-words leading-tight">
                            {equippedItem ? equippedItem.name : lang === 'vi' ? 'Ô Trống' : 'Empty Slot'}
                          </div>
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {equippedItem && (
                              <button
                                onClick={() => onEquipItem(selectedHero.id, slot, undefined)}
                                className="px-2 py-1 min-h-10 bg-[#D92B2B] text-white text-[20px] leading-tight font-bold cursor-pointer"
                              >
                                {lang === 'vi' ? 'GỠ' : 'REMOVE'}
                              </button>
                            )}
                            {options.map((opt) => (
                              <button
                                key={opt.id}
                                onClick={() => onEquipItem(selectedHero.id, slot, opt.id)}
                                className={`px-2 py-1 min-h-10 text-[20px] leading-tight text-center break-words font-bold border border-[#09040F] cursor-pointer ${
                                  equippedId === opt.id
                                    ? 'bg-[#34C759] text-[#09040F]'
                                    : 'bg-[#28173F] text-[#E9D5FF]'
                                }`}
                              >
                                {opt.name.split(' ')[0]} (+{opt.atkPct}%A/+{opt.incomePct}%$)
                              </button>
                            ))}
                            {options.length === 0 && (
                              <span className="text-[20px] text-[#64748B]">
                                {lang === 'vi' ? 'Thắng thanh tra để nhận đồ' : 'Win Audits for Gear'}
                              </span>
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
