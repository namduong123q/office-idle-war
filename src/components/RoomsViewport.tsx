import React, { useEffect, useRef, useState } from 'react';
import { GameState, RoomId, RoomState, UpgradeBatch } from '../types/game';
import { ROOMS, ROOM_BY_ID } from '../data/rooms';
import { HERO_BY_ID } from '../data/heroes';
import {
  formatCycleTimer,
  formatMoney,
  getAssignedStaffForRoom,
  getRoomPerson,
  getCostDiscountRatio,
  roomBatchUpgradePlan,
  roomCyclePayout,
  roomEffectiveCycleSec,
  roomNotchProgress,
  roomPrestigeRank,
  roomStaffCap,
} from '../utils/balance';
import { getRoomName, getHeroLocalized, t } from '../utils/i18n';
import {
  LiveEnemySim,
  LiveStaffSim,
  RoomFloatText,
  RoomFxRing,
  RoomHitbox,
  ROOM_STRIDE,
  ROOM_W,
  TrapSim,
  StageProjectile,

  renderHorizontalRooms,
} from '../canvas/roomsRenderer';
import { HeroPixelPortrait, SegmentedBar, SkullCoinIcon, TactileButton } from './ChunkyUI';
import { ChevronLeft, ChevronRight, Lock, ShieldAlert, Users, Wrench } from 'lucide-react';
import { sfx } from '../utils/sound';

interface RoomsViewportProps {
  state: GameState;
  staffSimsRef: React.MutableRefObject<LiveStaffSim[]>;
  enemySimsRef: React.MutableRefObject<LiveEnemySim[]>;
  trapSimsRef: React.MutableRefObject<Record<string, TrapSim>>;
  projectilesRef: React.MutableRefObject<StageProjectile[]>;

  floatsRef: React.MutableRefObject<RoomFloatText[]>;
  ringsRef: React.MutableRefObject<RoomFxRing[]>;
  onSelectRoom: (index: number) => void;
  onUpgradeRoom: (roomId: RoomId) => void;
  onUnlockNextRoom: () => void;
  onSetUpgradeBatch: (batch: UpgradeBatch) => void;
  onTapStaff: (roomId: RoomId, heroId?: string) => void;
  onTapTrap: (roomId: RoomId) => void;
  onOpenModal?: (modal: any) => void;
}

const RANK_STYLE: Record<string, { label: string; bg: string; text: string }> = {
  copper: { label: 'I', bg: '#7C4D33', text: '#FDBA74' },
  silver: { label: 'II', bg: '#64748B', text: '#E2E8F0' },
  gold: { label: 'III', bg: '#D97706', text: '#FEF08A' },
  platinum: { label: 'IV', bg: '#0EA5E9', text: '#BAE6FD' },
};

export const RoomsViewport: React.FC<RoomsViewportProps> = ({
  state,
  staffSimsRef,
  enemySimsRef,
  trapSimsRef,
  floatsRef,
  ringsRef,
  projectilesRef,
  
  onSelectRoom,
  onUpgradeRoom,
  onUnlockNextRoom,
  onSetUpgradeBatch,
  onTapStaff,
  onTapTrap,
  onOpenModal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitboxesRef = useRef<RoomHitbox[]>([]);
  const cameraXRef = useRef(0);
  const targetCamXRef = useRef(0);
  const dragRef = useRef<{ active: boolean; startX: number; startCam: number; moved: boolean }>({
    active: false,
    startX: 0,
    startCam: 0,
    moved: false,
  });

  const [, setCamTick] = useState(0);

  // Sync camera target whenever activeRoomIndex changes
  useEffect(() => {
    const viewW = canvasRef.current?.clientWidth ?? 900;
    const scale = Math.min(1.35, Math.max(0.75, ((canvasRef.current?.clientHeight ?? 320) - 20) / 310));
    const centeredOffset = Math.max(0, (viewW / scale - ROOM_W) / 2);
    const desired = Math.max(-76, state.activeRoomIndex * ROOM_STRIDE - centeredOffset + 18);
    targetCamXRef.current = desired;
  }, [state.activeRoomIndex]);

  const propsRef = useRef({ state });
  propsRef.current = { state };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const parent = canvas.parentElement;
      if (parent) {
        const dpr = window.devicePixelRatio || 1;
        const w = parent.clientWidth;
        const h = parent.clientHeight;
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      if (!dragRef.current.active) {
        cameraXRef.current += (targetCamXRef.current - cameraXRef.current) * Math.min(1, dt * 10);
      }

      const cur = propsRef.current.state;
      hitboxesRef.current = renderHorizontalRooms(
        ctx,
        canvas.clientWidth,
        canvas.clientHeight,
        cameraXRef.current,
        ROOMS,
        cur.rooms,
        cur.ownedHeroes,
        staffSimsRef.current,
        enemySimsRef.current,
        trapSimsRef.current,
        floatsRef.current,
        ringsRef.current,
        projectilesRef.current,

        now / 1000,
        cur.activeRoomIndex,
        cur.language,
        cur.activeCountry
      );

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startCam: cameraXRef.current,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) dragRef.current.moved = true;
    const maxCam = (ROOMS.length - 1) * ROOM_STRIDE;
    cameraXRef.current = Math.max(-76, Math.min(maxCam + 40, dragRef.current.startCam - dx));
    targetCamXRef.current = cameraXRef.current;
    setCamTick((n) => (n + 1) % 1000);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) {
      // Snap active room index to nearest room center
      const viewW = canvasRef.current?.clientWidth ?? 900;
      const scale = Math.min(1.35, Math.max(0.75, ((canvasRef.current?.clientHeight ?? 320) - 20) / 310));
      const midWorldX = cameraXRef.current + viewW / (2 * scale);
      const nearest = Math.max(0, Math.min(ROOMS.length - 1, Math.round((midWorldX - ROOM_W / 2) / ROOM_STRIDE)));
      onSelectRoom(nearest);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    for (let i = hitboxesRef.current.length - 1; i >= 0; i--) {
      const hb = hitboxesRef.current[i];
      if (cx >= hb.screenX && cx <= hb.screenX + hb.w && cy >= hb.screenY && cy <= hb.screenY + hb.h) {
        sfx.click();
        if (hb.kind === 'staff') {
          onTapStaff(hb.roomId, hb.heroId);
        } else if (hb.kind === 'trap') {
          onTapTrap(hb.roomId);
        } else if (hb.kind === 'locked_room') {
          onSelectRoom(hb.roomIndex);
          onUnlockNextRoom();
        }
        return;
      }
    }

    // Clicking empty room space selects that room
    const scale = Math.min(1.35, Math.max(0.75, (rect.height - 20) / 310));
    const worldX = cameraXRef.current + cx / scale - 18;
    const roomIdx = Math.max(0, Math.min(ROOMS.length - 1, Math.floor(worldX / ROOM_STRIDE)));
    onSelectRoom(roomIdx);
  };

  const lang = state.language;
  const activeDef = ROOMS[state.activeRoomIndex];
  const activeState: RoomState = state.rooms[state.activeRoomIndex];
  const assignedStaff = getAssignedStaffForRoom(activeDef.id, state.ownedHeroes);
  const roomPerson = getRoomPerson(activeDef.id, state.ownedHeroes);
  const roomPersonHero = roomPerson ? HERO_BY_ID[roomPerson.heroId] : undefined;
  const staffCap = roomStaffCap(activeDef, activeState.level);
  const discount = getCostDiscountRatio(state);
  const plan = roomBatchUpgradePlan(activeDef, activeState.level, state.upgradeBatch, state.cash, discount);
  const canAffordUpgrade = plan.levelsBought > 0 && state.cash >= plan.totalCost;
  const speedBoost = state.motivationSpeedUntil > Date.now();
  const cycleSec = roomEffectiveCycleSec(
    activeDef,
    activeState,
    assignedStaff,
    state.relics,
    speedBoost,
    state.vipLevel
  );
  const payout = roomCyclePayout(activeDef, activeState, assignedStaff, state);
  const cyclePct = Math.min(100, (activeState.cycleProgressSec / cycleSec) * 100);
  const timeRemaining = Math.max(0, cycleSec - activeState.cycleProgressSec);

  const notches = roomNotchProgress(activeState.level);
  const rank = roomPrestigeRank(activeState.level);
  const rankBadge = RANK_STYLE[rank];
  const portraitHero =
    HERO_BY_ID[assignedStaff[0]?.heroId ?? activeDef.signatureHeroId] ??
    HERO_BY_ID[activeDef.signatureHeroId];

  const firstLockedIdx = state.rooms.findIndex((r) => !r.unlocked);
  const nextUnlockDef = firstLockedIdx >= 0 ? ROOMS[firstLockedIdx] : null;
  const prevUnlockRoom = firstLockedIdx > 0 ? state.rooms[firstLockedIdx - 1] : null;
  const prevStaffed = prevUnlockRoom
    ? getAssignedStaffForRoom(prevUnlockRoom.id, state.ownedHeroes).length > 0
    : true;

  const isHighlightedTutorial = state.tutorialStep === 2 && activeDef.id === 'security';

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#0D0617]">
      {/* HORIZONTAL ROOM CHAIN CANVAS */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-full block pixelated cursor-grab active:cursor-grabbing touch-pan-y"
        />

        {/* LEFT / RIGHT CAMERA SLIDE BUTTONS */}
        <button
          disabled={state.activeRoomIndex <= 0}
          onClick={() => {
            sfx.click();
            onSelectRoom(Math.max(0, state.activeRoomIndex - 1));
          }}
          className="absolute left-1.5 top-1/2 -translate-y-1/2 w-9 h-14 bg-[#241338]/70 backdrop-blur-sm opacity-90 hover:opacity-100 border-[2.5px] border-[#09040F] shadow-[0_4px_0_#09040F] flex items-center justify-center text-[#FFD23F] disabled:opacity-30 cursor-pointer hover:brightness-120 btn-3d z-10"
          aria-label="Previous Room"
        >
          <ChevronLeft className="w-6 h-6 stroke-[3]" />
        </button>
        <button
          disabled={state.activeRoomIndex >= ROOMS.length - 1}
          onClick={() => {
            sfx.click();
            onSelectRoom(Math.min(ROOMS.length - 1, state.activeRoomIndex + 1));
          }}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-14 bg-[#241338]/70 backdrop-blur-sm opacity-90 hover:opacity-100 border-[2.5px] border-[#09040F] shadow-[0_4px_0_#09040F] flex items-center justify-center text-[#FFD23F] disabled:opacity-30 cursor-pointer hover:brightness-120 btn-3d z-10"
          aria-label="Next Room"
        >
          <ChevronRight className="w-6 h-6 stroke-[3]" />
        </button>

        
      </div>
        {activeDef.id === 'gate' && <GateEntryCards lang={lang} onOpenModal={onOpenModal} />}
        {/* DUNGEON-INC ROOM INCOME & UPGRADE FLOOR BAR (SYNCHRONIZED TO ACTIVE ROOM) */}
      {activeDef.id !== 'gate' && (<div className="shrink-0 mt-auto px-2 py-1 bg-gradient-to-b from-[#1D1030] to-[#11081D] border-t-[3px] border-b-[3px] max-h-[20dvh] overflow-hidden border-[#09040F]">
        <div className="max-w-5xl mx-auto flex flex-row flex-nowrap items-center justify-between gap-1.5">
          {/* Room Portrait + Name + Prestige Notches + Cycle Bar */}
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <button
              onClick={() => onTapStaff(activeDef.id, assignedStaff[0]?.heroId)}
              className="relative cursor-pointer shrink-0 self-center hover:brightness-110 transition"
              title={t(lang, 'assignStaff')}
            >
              {portraitHero && (
                <HeroPixelPortrait
                  hero={portraitHero}
                  size={36}
                  locked={!roomPerson}
                  goldGlow={assignedStaff.length > 0}
                />
              )}
              <span
                style={{ backgroundColor: rankBadge.bg, color: rankBadge.text }}
                className="absolute -bottom-1.5 -right-1.5 px-1.5 border-[2px] border-[#09040F] font-display font-extrabold text-[10px]"
              >
                {rankBadge.label}
              </span>
            </button>

            {activeState.unlocked ? (
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                <div className="flex items-center justify-between gap-1.5 flex-nowrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-display font-extrabold text-base sm:text-lg leading-tight text-[#38BDF8] text-stroke-dark truncate">
                      {state.activeRoomIndex + 1}. {getRoomName(lang, activeDef.id, activeDef.defaultName)}
                    </span>
                    <span className="px-1 py-0 bg-[#09040F] font-display font-extrabold text-xs text-[#FFD23F] tabular-nums">
                      LV.{activeState.level}
                    </span>
                  </div>

                  {/* Prestige Milestone Notches */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: notches.totalNotches }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`w-3.5 h-2.5 border border-[#09040F] skew-x-[-10deg] ${
                          idx < notches.notchesFilled
                            ? 'bg-gradient-to-b from-[#FFD23F] to-[#FF7A00]'
                            : 'bg-[#2A1842]'
                        }`}
                      />
                    ))}
                    <span className="text-[10px] font-display font-bold text-[#B8A6D9] ml-1">
                      →{notches.nextMilestone}
                    </span>
                  </div>
                </div>

                {/* Cycle Progress + Payout + Timer */}
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <SegmentedBar
                      percent={cyclePct}
                      segments={8}
                      fillClass="bg-gradient-to-r from-[#FF7A00] to-[#FFD23F]"
                      heightClass="h-2"
                    />
                  </div>
                  <div className="flex items-center gap-1 font-display font-extrabold text-sm text-[#FFD23F] text-stroke-sm tabular-nums shrink-0">
                    <SkullCoinIcon className="w-4 h-4" />
                    <span>{formatMoney(payout)}</span>
                  </div>
                  <span className="text-[11px] font-display font-extrabold text-[#B8A6D9] tabular-nums w-10 text-right">
                    {formatCycleTimer(timeRemaining)}
                  </span>
                </div>

                {/* Quick Room Staff & Trap Actions */}
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    onClick={() => onTapStaff(activeDef.id)}
                    className={`px-1.5 py-0.5 border border-[#09040F] font-display font-extrabold text-[10px] min-h-[24px] flex items-center gap-1 cursor-pointer btn-3d ${
                      !roomPerson
                        ? 'bg-[#D92B2B] text-white animate-pulse'
                        : 'bg-[#2D1B46] text-[#34D399]'
                    }`}
                  >
                    {roomPerson && roomPersonHero ? (<><HeroPixelPortrait hero={roomPersonHero} size={18} /><span className="truncate max-w-[104px]">{getHeroLocalized(lang, roomPersonHero).name}</span><span>Lv.{roomPerson.level}</span></>) : (<><Users className="w-3 h-3" />{t(lang, 'hireBtn')}</>)}
                  </button>
                  <button
                    onClick={() => onTapTrap(activeDef.id)}
                    className="px-1.5 py-0.5 border border-[#09040F] bg-[#2D1B46] text-[#FFB703] font-display font-extrabold text-[11px] flex items-center gap-1 cursor-pointer btn-3d"
                  >
                    <Wrench className="w-3 h-3" />
                    {lang === 'vi' ? 'BẪY CẤP' : 'TRAP LV.'} {activeState.trapLevel}
                  </button>
                  {enemySimsRef.current.some((e) => e.roomIndex === state.activeRoomIndex && e.hp > 0) && (
                    <span className="px-2 py-0.5 bg-[#D92B2B] text-white font-display font-extrabold text-[11px] flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" /> {lang === 'vi' ? 'THANH TRA TRONG PHÒNG!' : 'AUDIT IN ROOM!'}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              /* LOCKED ROOM FRONTIER UNLOCK CARD */
              <div className="flex-1 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-dark">
                    {state.activeRoomIndex + 1}. {getRoomName(lang, activeDef.id, activeDef.defaultName)}
                  </div>
                  <div className="text-xs text-[#B8A6D9]">
                    {nextUnlockDef?.id === activeDef.id
                      ? prevStaffed
                        ? lang === 'vi'
                          ? `Chi phí mở khóa: ${formatMoney(activeDef.unlockCost)}`
                          : `Unlock cost: ${formatMoney(activeDef.unlockCost)}`
                        : t(lang, 'needStaffToUnlock')
                      : t(lang, 'lockedRoom')}
                  </div>
                </div>
                {nextUnlockDef?.id === activeDef.id && (
                  <TactileButton
                    variant={prevStaffed && state.cash >= activeDef.unlockCost ? 'green' : 'gray'}
                    disabled={!prevStaffed || state.cash < activeDef.unlockCost}
                    onClick={onUnlockNextRoom}
                  >
                    <span className="flex items-center gap-1.5">
                      <SkullCoinIcon className="w-4 h-4" />
                      {t(lang, 'unlockRoom')} ({formatMoney(activeDef.unlockCost)})
                    </span>
                  </TactileButton>
                )}
              </div>
            )}
          </div>

          {/* RIGHT SIDE: BATCH SELECTOR + DUNGEON-INC UPGRADE BUTTON + NEXT ROOM SHORTCUT */}
          {activeState.unlocked && (
            <div className="flex items-center gap-2 shrink-0 justify-end">
              <div className="flex flex-row items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {([1, 10, 50, 'MAX'] as UpgradeBatch[]).map((b) => (
                    <button
                      key={String(b)}
                      onClick={() => {
                        sfx.click();
                        onSetUpgradeBatch(b);
                      }}
                      className={`px-1.5 py-0.5 border border-[#09040F] font-display font-extrabold text-[10px] cursor-pointer ${
                        state.upgradeBatch === b
                          ? 'bg-[#FFB703] text-[#09040F]'
                          : 'bg-[#28173F] text-[#B8A6D9]'
                      }`}
                    >
                      {b === 'MAX' ? 'MAX' : `×${b}`}
                    </button>
                  ))}
                </div>
                <TactileButton
                  variant={canAffordUpgrade ? 'blue' : 'gray'}
                  disabled={!canAffordUpgrade}
                  onClick={() => onUpgradeRoom(activeDef.id)}
                  className={`!px-2 !py-1 text-xs ${
                    isHighlightedTutorial && canAffordUpgrade ? 'ring-2 ring-[#FFD23F] animate-pulse' : ''
                  }`}
                >
                  <div className="flex flex-col items-center leading-tight">
                    <span className="text-[10px] uppercase">
                      {t(lang, 'upgrade')} {plan.levelsBought > 0 ? `×${plan.levelsBought}` : ''}
                    </span>
                    <span
                      className={`flex items-center gap-1 font-extrabold text-xs tabular-nums ${
                        canAffordUpgrade ? 'text-[#FFD23F]' : 'text-[#FF6B6B]'
                      }`}
                    >
                      <SkullCoinIcon className="w-3.5 h-3.5" />
                      {formatMoney(plan.totalCost)}
                    </span>
                  </div>
                </TactileButton>
              </div>

              {nextUnlockDef && (
                <TactileButton
                  variant={prevStaffed && state.cash >= nextUnlockDef.unlockCost ? 'gold' : 'gray'}
                  disabled={!prevStaffed || state.cash < nextUnlockDef.unlockCost}
                  onClick={onUnlockNextRoom}
                  className="!px-2 !py-1 text-xs"
                >
                  <div className="flex flex-col items-center leading-tight">
                    <span className="text-[10px]">
                      {lang === 'vi' ? `PHÒNG #${nextUnlockDef.order + 1}` : `ROOM #${nextUnlockDef.order + 1}`}
                    </span>
                    <span className="text-[#FFD23F] font-extrabold">
                      {formatMoney(nextUnlockDef.unlockCost)}
                    </span>
                  </div>
                </TactileButton>
              )}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
};

function GateEntryCards({ lang, onOpenModal }: { lang: any; onOpenModal?: (m: any) => void }) {
  const card = (icon: string, title: string, desc: string, cls: string, modal: string) => React.createElement('button', { onClick: () => onOpenModal && onOpenModal(modal), className: cls }, React.createElement('span', { className: 'text-xl leading-none' }, icon), React.createElement('span', { className: 'text-xs font-black tracking-wide' }, title), React.createElement('span', { className: 'text-[9px] font-bold opacity-80' }, desc));
  return React.createElement('div', { className: 'shrink-0 mt-auto px-2 py-2 bg-gradient-to-b from-[#1D1030] to-[#11081D] border-t-[3px] border-[#09040F]' }, React.createElement('div', { className: 'max-w-5xl mx-auto flex flex-row gap-2' }, card('★', t(lang, 'gateAdventureTitle'), t(lang, 'gateAdventureDesc'), 'flex-1 flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl bg-gradient-to-b from-[#2E7D32] to-[#1B5E20] border-b-4 border-[#0D3311] text-white active:translate-y-0.5', 'adventure'), card('⚔', t(lang, 'gateArenaTitle'), t(lang, 'gateArenaDesc'), 'flex-1 flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl bg-gradient-to-b from-[#B71C1C] to-[#7F1010] border-b-4 border-[#4A0808] text-white active:translate-y-0.5', 'arena')));
}