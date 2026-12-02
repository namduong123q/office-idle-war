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
import { BanknoteIcon, HeroPixelPortrait, SegmentedBar, TactileButton } from './ChunkyUI';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
        {activeDef.id === 'gate' && (
          <div className="absolute inset-x-0 bottom-[6%] z-20 flex flex-col items-center gap-2 px-4 pointer-events-none">
            <div className="flex flex-row gap-3 pointer-events-auto">
              <button onClick={() => { sfx.click(); onOpenModal && onOpenModal('adventure'); }} className="flex flex-col items-center gap-1 px-6 py-3 rounded-2xl bg-gradient-to-b from-[#2E7D32] to-[#1B5E20] border-[3px] border-[#09040F] border-b-[6px] text-white shadow-[0_6px_0_#09040F] active:translate-y-1 cursor-pointer min-w-[150px]">
                <span className="text-2xl leading-none">★</span>
                <span className="font-display font-black text-base tracking-wide">{t(lang, 'gateAdventureTitle')}</span>
                <span className="text-[10px] font-bold opacity-85 text-center">{t(lang, 'gateAdventureDesc')}</span>
              </button>
              <button onClick={() => { sfx.click(); onOpenModal && onOpenModal('arena'); }} className="flex flex-col items-center gap-1 px-6 py-3 rounded-2xl bg-gradient-to-b from-[#B71C1C] to-[#7F1010] border-[3px] border-[#09040F] border-b-[6px] text-white shadow-[0_6px_0_#09040F] active:translate-y-1 cursor-pointer min-w-[150px]">
                <span className="text-2xl leading-none">⚔</span>
                <span className="font-display font-black text-base tracking-wide">{t(lang, 'gateArenaTitle')}</span>
                <span className="text-[10px] font-bold opacity-85 text-center">{t(lang, 'gateArenaDesc')}</span>
              </button>
            </div>
            <button onClick={() => { sfx.click(); onOpenModal && onOpenModal('shop'); }} className="pointer-events-auto px-4 py-1.5 rounded-xl bg-[#241338]/90 border-2 border-[#09040F] text-[#FFD23F] font-display font-extrabold text-xs cursor-pointer active:translate-y-0.5">🛒 {t(lang, 'navShop')}</button>
          </div>
        )}
        {/* DUNGEON-INC ROOM INCOME & UPGRADE FLOOR BAR (SYNCHRONIZED TO ACTIVE ROOM) */}
      {activeDef.id !== 'gate' && (
        <div className="shrink-0 mt-auto px-2 py-1 bg-gradient-to-b from-[#1D1030] to-[#11081D] border-t-[3px] border-[#09040F] max-h-[13dvh]">
          <div className="max-w-5xl mx-auto flex flex-row flex-nowrap items-center gap-2">
            {/* Portrait opens the stacked room-detail frame */}
            <button onClick={() => { sfx.click(); onTapStaff(activeDef.id, assignedStaff[0]?.heroId); }} className="relative cursor-pointer shrink-0 hover:brightness-110" title={t(lang, 'roomDetail')}>
              {portraitHero && <HeroPixelPortrait hero={portraitHero} size={30} locked={!roomPerson} goldGlow={assignedStaff.length > 0} />}
              {!roomPerson && activeState.unlocked && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#D92B2B] border border-[#09040F] animate-pulse" />}
            </button>
            {activeState.unlocked ? (
              <>
                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <button onClick={() => { sfx.click(); onTapStaff(activeDef.id); }} className="font-display font-extrabold text-sm leading-tight text-[#38BDF8] text-stroke-dark truncate cursor-pointer text-left">
                      {getRoomName(lang, activeDef.id, activeDef.defaultName)}
                    </button>
                    <span className="px-1 bg-[#09040F] font-display font-extrabold text-[11px] text-[#FFD23F] tabular-nums shrink-0">LV.{activeState.level}</span>
                    <span className="text-[10px] font-display font-bold text-[#B8A6D9] shrink-0">→{notches.nextMilestone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1"><SegmentedBar percent={cyclePct} segments={8} fillClass="bg-gradient-to-r from-[#FF7A00] to-[#FFD23F]" heightClass="h-1.5" /></div>
                    <span className="flex items-center gap-0.5 font-display font-extrabold text-xs text-[#FFD23F] tabular-nums shrink-0"><BanknoteIcon className="w-4 h-4" />{formatMoney(payout)}</span>
                    <span className="text-[10px] font-display font-extrabold text-[#B8A6D9] tabular-nums shrink-0">{formatCycleTimer(timeRemaining)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {([1, 10, 'MAX'] as UpgradeBatch[]).map((b) => (
                    <button key={String(b)} onClick={() => { sfx.click(); onSetUpgradeBatch(b); }} className={`px-1.5 py-1 border border-[#09040F] font-display font-extrabold text-[10px] cursor-pointer ${state.upgradeBatch === b ? 'bg-[#FFB703] text-[#09040F]' : 'bg-[#28173F] text-[#B8A6D9]'}`}>{b === 'MAX' ? 'MAX' : `×${b}`}</button>
                  ))}
                  <TactileButton variant={canAffordUpgrade ? 'blue' : 'gray'} disabled={!canAffordUpgrade} onClick={() => onUpgradeRoom(activeDef.id)} className={`!px-2 !py-1 text-xs ${isHighlightedTutorial && canAffordUpgrade ? 'ring-2 ring-[#FFD23F] animate-pulse' : ''}`}>
                    <span className="flex items-center gap-1 font-extrabold tabular-nums"><BanknoteIcon className="w-4 h-4" />{formatMoney(plan.totalCost)}{plan.levelsBought > 0 ? ` ×${plan.levelsBought}` : ''}</span>
                  </TactileButton>
                  {nextUnlockDef && (
                    <TactileButton variant={prevStaffed && state.cash >= nextUnlockDef.unlockCost ? 'gold' : 'gray'} disabled={!prevStaffed || state.cash < nextUnlockDef.unlockCost} onClick={onUnlockNextRoom} className="!px-2 !py-1 text-[10px]">
                      <span className="flex flex-col items-center leading-tight"><span>{t(lang, 'nextRoomLabel')}</span><span className="text-[#FFD23F] font-extrabold">{formatMoney(nextUnlockDef.unlockCost)}</span></span>
                    </TactileButton>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <div className="font-display font-extrabold text-sm text-[#FFD23F] text-stroke-dark truncate">{getRoomName(lang, activeDef.id, activeDef.defaultName)}</div>
                  <div className="text-[11px] text-[#B8A6D9] truncate">{nextUnlockDef?.id === activeDef.id ? (prevStaffed ? `${t(lang, 'unlockCostLabel')}: ${formatMoney(activeDef.unlockCost)}` : t(lang, 'needStaffToUnlock')) : t(lang, 'lockedRoom')}</div>
                </div>
                {nextUnlockDef?.id === activeDef.id && (
                  <TactileButton variant={prevStaffed && state.cash >= activeDef.unlockCost ? 'green' : 'gray'} disabled={!prevStaffed || state.cash < activeDef.unlockCost} onClick={onUnlockNextRoom} className="!px-2 !py-1 text-xs shrink-0">
                    <span className="flex items-center gap-1"><BanknoteIcon className="w-4 h-4" />{t(lang, 'unlockRoom')} ({formatMoney(activeDef.unlockCost)})</span>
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

