import React, { useEffect, useRef, useState } from 'react';
import { GameState, RoomId, RoomState, UpgradeBatch } from '../types/game';
import { ROOMS, ROOM_BY_ID } from '../data/rooms';
import { HERO_BY_ID } from '../data/heroes';
import {
  ROOM_LEVEL_CAP,
  formatCycleTimer,
  formatExactMoney,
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
  roomUnlockCost,
} from '../utils/balance';
import { getRoomName, getHeroLocalized, t } from '../utils/i18n';
import {
  LiveEnemySim,
  LiveStaffSim,
  RoomFloatText,
  RoomFxRing,
  RoomHitbox,
  ROOM_GAP,
  ROOM_H,
  ROOM_STRIDE,
  ROOM_W,
  TrapSim,
  StageProjectile,

  renderHorizontalRooms,
  roomStageScale,
} from '../canvas/roomsRenderer';
import { PixiRooms } from '../canvas/pixi/PixiRooms';
import { USE_PIXI } from '../canvas/pixi/PixiApp';
import { BanknoteIcon, GameIcon, HeroPixelPortrait, TactileButton } from './ChunkyUI';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sfx } from '../utils/sound';

interface RoomsViewportProps {
  state: GameState;
  staffSimsRef: React.MutableRefObject<LiveStaffSim[]>;
  enemySimsRef: React.MutableRefObject<LiveEnemySim[]>;
  trapSimsRef: React.MutableRefObject<Record<string, TrapSim>>;
  projectilesRef: React.MutableRefObject<StageProjectile[]>;

  floatsRef: React.MutableRefObject<RoomFloatText[]>;
  roomRatesRef: React.MutableRefObject<number[]>;
  ringsRef: React.MutableRefObject<RoomFxRing[]>;
  onSelectRoom: (index: number) => void;
  onCollectRoomCash: (roomId: RoomId) => void;
  onUpgradeRoom: (roomId: RoomId) => void;
  onUnlockNextRoom: (roomId?: RoomId) => void;
  onSetUpgradeBatch: (batch: UpgradeBatch) => void;
  onTapStaff: (roomId: RoomId, heroId?: string) => void;
  onTapTrap: (roomId: RoomId) => void;
  onOpenModal?: (modal: any) => void;
  onOpenCampaign?: () => void;
  onOpenArena?: () => void;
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
  roomRatesRef,
  ringsRef,
  projectilesRef,
  
  onSelectRoom,
  onCollectRoomCash,
  onUpgradeRoom,
  onUnlockNextRoom,
  onSetUpgradeBatch,
  onTapStaff,
  onTapTrap,
  onOpenModal,
  onOpenCampaign,
  onOpenArena,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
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

  const camInitializedRef = useRef(false);

  // Sync camera target whenever activeRoomIndex changes or the canvas
  // resizes (snap immediately on mount/resize so rooms never clip left/right).
  useEffect(() => {
    const computeTarget = () => {
      const viewW = stageRef.current?.clientWidth ?? canvasRef.current?.clientWidth ?? 900;
      const viewH = stageRef.current?.clientHeight ?? canvasRef.current?.clientHeight ?? 320;
      const scale = roomStageScale(viewW, viewH);
      const centeredOffset = Math.max(0, (viewW / scale - ROOM_W) / 2);
      return state.activeRoomIndex * ROOM_STRIDE - centeredOffset + 18;
    };
    const syncSnap = () => {
      const target = computeTarget();
      targetCamXRef.current = target;
      cameraXRef.current = target;
    };
    const target = computeTarget();
    targetCamXRef.current = target;
    if (!camInitializedRef.current) {
      cameraXRef.current = target;
      camInitializedRef.current = true;
    }
    const raf = requestAnimationFrame(() => {
      targetCamXRef.current = computeTarget();
    });
    window.addEventListener('resize', syncSnap);
    const stageEl = stageRef.current;
    const ro = stageEl ? new ResizeObserver(syncSnap) : null;
    if (stageEl && ro) ro.observe(stageEl);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', syncSnap);
    };
  }, [state.activeRoomIndex]);

  const propsRef = useRef({ state });
  propsRef.current = { state };

  useEffect(() => {
    // PixiJS stage renders itself (PixiRooms); the Canvas2D loop below
    // is the fallback kept behind the USE_PIXI flag (?pixi0).
    if (USE_PIXI) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      try {
        frame(now);
      } catch (err) {
        // Keep the render loop alive: one bad frame must not freeze/blacken the scene.
        console.error('RoomsViewport frame error', err);
      }
      animId = requestAnimationFrame(loop);
    };

    const frame = (now: number) => {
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
        cur.activeCountry,
        cur.branches[cur.activeCountry]?.equippedPets ?? []
      );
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
    const viewW = stageRef.current?.clientWidth ?? canvasRef.current?.clientWidth ?? 900;
    const scale = roomStageScale(viewW, stageRef.current?.clientHeight ?? canvasRef.current?.clientHeight ?? 320);
    const minCam = -Math.max(0, (viewW / scale - ROOM_W) / 2) + 18;
    cameraXRef.current = Math.max(minCam, Math.min(maxCam + 40, dragRef.current.startCam - dx));
    targetCamXRef.current = cameraXRef.current;
    setCamTick((n) => (n + 1) % 1000);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) {
      // Snap active room index to nearest room center
      const viewW = stageRef.current?.clientWidth ?? canvasRef.current?.clientWidth ?? 900;
      const scale = roomStageScale(viewW, stageRef.current?.clientHeight ?? canvasRef.current?.clientHeight ?? 320);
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
          onUnlockNextRoom(hb.roomId);
        }
        return;
      }
    }

    // Clicking empty room space selects that room
    const scale = roomStageScale(rect.width, rect.height);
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
  const plan = roomBatchUpgradePlan(activeDef, activeState.level, state.upgradeBatch, state.cash, discount, state.activeCountry);
  // ×1/×10/MAX buy only the levels cash covers, so the plan is affordable
  // exactly when it buys at least one level; totalCost is the cumulative
  // per-level sum and never exceeds cash.
  const canAffordUpgrade = plan.levelsBought > 0;
  const upgradePriceShown = canAffordUpgrade ? plan.totalCost : plan.nextLevelCost ?? plan.totalCost;
  // When nothing is affordable the price shown is the next level's price, so
  // the target shown is that next level (8 → 9), not a no-op 8 → 8.
  const upgradeTargetShown = canAffordUpgrade ? plan.targetLevel : Math.min(ROOM_LEVEL_CAP, activeState.level + 1);
  const upgradeTargetText = plan.atCap && !canAffordUpgrade
    ? t(lang, 'maxLevelLabel')
    : t(lang, 'upgradeToLevel').replace('{from}', String(activeState.level)).replace('{to}', String(upgradeTargetShown));
  const upgradeBlockedReason = canAffordUpgrade
    ? ''
    : plan.atCap
      ? t(lang, 'maxLevelLabel')
      : t(lang, 'needMoreCash').replace('{amount}', formatExactMoney(plan.shortfall, lang));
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
  // Panel money bar: fills toward the room's FIXED cap (def.basePayout)
  // at the room's current $/s rate (payout per cycle second). At
  // >= cap/sec the bar saturates: full gold + stepping diagonal stripes
  // (.money-stripes in index.css). The shell is the UI sheet's EXP bar
  // (gold gradient frame, bright end caps, #2B292C track, 7 segments).
  const moneyCap = activeDef.basePayout;
  const moneyRate = cycleSec > 0 ? payout / cycleSec : 0;
  const moneyAccrued = Math.max(0, Math.min(moneyCap, activeState.moneyBarAccrued ?? 0));
  const moneySaturated = moneyCap > 0 && moneyRate >= moneyCap;
  const moneyPct = moneyCap > 0 ? (moneySaturated ? 100 : (moneyAccrued / moneyCap) * 100) : 0;
  const moneyTimeLeft = moneySaturated
    ? 0
    : moneyRate > 0
      ? Math.max(0, (moneyCap - moneyAccrued) / moneyRate)
      : 0;
  // Bar label (Bố 06/12/2026, layout fixed 07/12/2026): the cap +
  // countdown print ON the bar itself — the coin icon sits in-flow at
  // the bar's left edge and the text centres in the area remaining
  // after it, so the icon can never overlap the first digits and
  // changing digit counts can never stretch or shrink the bar (fixed
  // 300px flex basis below; the collect button beside it likewise has
  // a fixed-width label span). Zero values are never shown: a 0s
  // countdown (full / saturated bar) drops the timer part, and if both
  // parts are zero nothing renders on the bar.
  const moneyBarParts: string[] = [];
  if (moneyCap > 0) moneyBarParts.push(formatMoney(moneyCap));
  if (moneyRate > 0 && moneyTimeLeft > 0) moneyBarParts.push(formatCycleTimer(moneyTimeLeft));
  const moneyBarText = moneyBarParts.join(' · ');

  const notches = roomNotchProgress(activeState.level);
  const rank = roomPrestigeRank(activeState.level);
  const rankBadge = RANK_STYLE[rank];
  const portraitHero =
    HERO_BY_ID[assignedStaff[0]?.heroId ?? activeDef.signatureHeroId] ??
    HERO_BY_ID[activeDef.signatureHeroId];

  const firstLockedIdx = state.rooms.findIndex((r) => !r.unlocked);
  const nextUnlockDef = firstLockedIdx >= 0 ? ROOMS[firstLockedIdx] : null;
  const nextUnlockCost = nextUnlockDef ? roomUnlockCost(nextUnlockDef, state) : 0;
  const activeUnlockCost = roomUnlockCost(activeDef, state);
  const prevUnlockRoom = firstLockedIdx > 0 ? state.rooms[firstLockedIdx - 1] : null;
  const prevStaffed = prevUnlockRoom
    ? getAssignedStaffForRoom(prevUnlockRoom.id, state.ownedHeroes).length > 0
    : true;

  // SELL COMPANY button (Bố 07/12/2026): parked in the empty world slot
  // right after the last room (Director), near the ">" nav arrow. Locked
  // (dimmed + condition label) until all 10 rooms are unlocked; then it
  // opens the existing Company modal, where the real sell flow lives.
  const allRoomsUnlocked = state.rooms.every((r) => r.unlocked);
  const sellSlot = (() => {
    const viewW = stageRef.current?.clientWidth ?? 900;
    const viewH = stageRef.current?.clientHeight ?? 320;
    const scale = roomStageScale(viewW, viewH);
    const topOffset = Math.max(0, Math.round((viewH - ROOM_H * scale) / 2));
    const slotWorldX = (ROOMS.length - 1) * ROOM_STRIDE + 18 + ROOM_W + ROOM_GAP;
    const left = (slotWorldX - targetCamXRef.current) * scale;
    return {
      left,
      top: topOffset + (ROOM_H * scale) / 2,
      visible: left < viewW - 24 && left > -200,
    };
  })();

  const isHighlightedTutorial = state.tutorialStep === 2 && activeDef.id === 'security';

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#050507]">
      {/* HORIZONTAL ROOM CHAIN CANVAS */}
      <div ref={stageRef} className="relative flex-1 min-h-0 overflow-hidden">
        {USE_PIXI ? (
          <PixiRooms
            state={state}
            canvasRef={canvasRef}
            staffSimsRef={staffSimsRef}
            enemySimsRef={enemySimsRef}
            trapSimsRef={trapSimsRef}
            floatsRef={floatsRef}
            roomRatesRef={roomRatesRef}
            ringsRef={ringsRef}
            projectilesRef={projectilesRef}
            cameraXRef={cameraXRef}
            targetCamXRef={targetCamXRef}
            dragRef={dragRef}
            hitboxesRef={hitboxesRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="w-full h-full block cursor-grab active:cursor-grabbing touch-pan-y"
          />
        ) : (
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="w-full h-full block pixelated cursor-grab active:cursor-grabbing touch-pan-y"
          />
        )}

        {/* Campaign/Arena entry lives ONLY in the App bottom bar below the
            main frame — no duplicate set on the gate scene. */}

        {/* LEFT / RIGHT CAMERA SLIDE BUTTONS — frameless (Bố 07/12/2026):
            no box/bg/border around them, just a thick bold chevron glyph.
            The invisible hit area keeps its old size (w-9 h-14). */}
        <button
          disabled={state.activeRoomIndex <= 0}
          onClick={() => {
            sfx.click();
            onSelectRoom(Math.max(0, state.activeRoomIndex - 1));
          }}
          className="absolute left-1.5 top-1/2 -translate-y-1/2 w-9 h-14 flex items-center justify-center text-[#FFD23F] disabled:opacity-30 cursor-pointer hover:brightness-125 z-10"
          aria-label={t(lang, 'prevRoom')}
        >
          <ChevronLeft className="w-8 h-8 stroke-[4] [filter:drop-shadow(0_2px_2px_rgba(0,0,0,0.85))]" />
        </button>
        <button
          disabled={state.activeRoomIndex >= ROOMS.length - 1}
          onClick={() => {
            sfx.click();
            onSelectRoom(Math.min(ROOMS.length - 1, state.activeRoomIndex + 1));
          }}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-14 flex items-center justify-center text-[#FFD23F] disabled:opacity-30 cursor-pointer hover:brightness-125 z-10"
          aria-label={t(lang, 'nextRoom')}
        >
          <ChevronRight className="w-8 h-8 stroke-[4] [filter:drop-shadow(0_2px_2px_rgba(0,0,0,0.85))]" />
        </button>

        {/* SELL COMPANY: sits in the empty slot after the last room */}
        {sellSlot.visible && (
          <div
            className={`absolute z-10 ${allRoomsUnlocked ? '' : 'opacity-60'}`}
            style={{ left: sellSlot.left, top: sellSlot.top, transform: 'translateY(-50%)' }}
          >
            <TactileButton
              variant={allRoomsUnlocked ? 'gold' : 'gray'}
              disabled={!allRoomsUnlocked}
              onClick={() => {
                sfx.click();
                onOpenModal?.('company');
              }}
              className="!px-3 !py-2 text-[13px]"
            >
              <span className="flex flex-col items-center leading-tight whitespace-nowrap">
                <span className="inline-flex items-center gap-1">
                  <GameIcon name="briefcase" className="w-4 h-4" />
                  {t(lang, 'sellCompany')}
                </span>
                {!allRoomsUnlocked && (
                  <span className="text-[10px] font-bold opacity-90">
                    {lang === 'vi' ? 'Mở hết 10 phòng' : 'Unlock all 10 rooms'}
                  </span>
                )}
              </span>
            </TactileButton>
          </div>
        )}
      </div>
        {/* Campaign/Arena entry buttons live BELOW the main frame in App
            (owner UI change 3 Dec) — the gate scene stays unobstructed. */}
        {/* DUNGEON-INC ROOM INCOME & UPGRADE FLOOR BAR (SYNCHRONIZED TO ACTIVE ROOM) */}
      {activeDef.id !== 'gate' && (
        <div className="room-income-bar pixel-zone shrink-0 mt-auto px-2 py-1 bg-gradient-to-b from-[#1D1030] to-[#11081D] border-t-[3px] border-[#09040F]">
          <div className="max-w-5xl mx-auto flex flex-row flex-nowrap items-center gap-2">
            {/* Portrait opens the stacked room-detail frame */}
            <button onClick={() => { sfx.click(); onTapStaff(activeDef.id, assignedStaff[0]?.heroId); }} className="relative cursor-pointer shrink-0 hover:brightness-110" title={t(lang, 'roomDetail')}>
              {portraitHero ? (
                <HeroPixelPortrait hero={portraitHero} size={32} locked={!roomPerson} goldGlow={assignedStaff.length > 0} />
              ) : (
                /* Empty room → default avatar in the slot (owner rule
                   07/12/2026); the rarity frame takes the assigned hero's
                   colour again once a hero is stationed here. */
                <span className="relative border-[2px] border-[#09040F] rounded-[10px] bg-gradient-to-b from-[#2A1B4A] to-[#190C2B] flex items-center justify-center shrink-0" style={{ width: 32, height: 32 }}>
                  <span style={{ fontSize: 17, lineHeight: 1 }}>🦁</span>
                </span>
              )}
              {!roomPerson && activeState.unlocked && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#D92B2B] border border-[#09040F] animate-pulse" />}
              {/* Room level lives ON the portrait as a badge (owner order
                  07/12/2026) — same style as the HUD player Lv badge,
                  number only, bottom-right corner. */}
              {activeState.unlocked && (
                <span className="absolute -bottom-1 -right-1 z-10 px-1 py-px rounded-full bg-[#2A1B4A] border-[1.5px] border-[#09040F] font-display font-extrabold text-[10px] leading-tight text-[#E9D5FF] whitespace-nowrap">
                  {activeState.level}
                </span>
              )}
            </button>
            {activeState.unlocked ? (
              <>
                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <button onClick={() => { sfx.click(); onTapStaff(activeDef.id); }} className="room-name-text font-display font-extrabold text-[15px] leading-tight text-[#38BDF8] text-stroke-dark truncate cursor-pointer text-left min-w-0">
                      {getRoomName(lang, activeDef.id, activeDef.defaultName)}
                    </button>
                    <span className="hidden min-[700px]:inline text-[12px] font-display font-bold text-[#B8A6D9] shrink-0">→{notches.nextMilestone}</span>
                  </div>
                  <div className="flex flex-nowrap items-center gap-2">
                    {/* Fixed geometry (Bố 06/12/2026): the bar's length is
                        locked (flex-none, 300px basis, shrink 0) and the
                        cap/countdown print centred ON the bar — like the
                        sheet EXP bar: gold body, black divider ticks, the
                        dark unfilled block before the gold end cap. */}
                    <div className="room-money-bar relative flex-none w-[300px] max-w-full h-[14px]">
                      {/* Sheet EXP-bar shell: gold gradient frame + ink outline, bright end caps */}
                      <div className="absolute inset-0 bg-[linear-gradient(180deg,#FDE59D_0%,#ECBF5A_45%,#AB7C38_100%)] shadow-[0_0_0_1px_#1A1206]" />
                      <span className="absolute -left-[2px] top-1/2 -translate-y-1/2 z-10 w-[5px] h-[18px] bg-[linear-gradient(180deg,#F9EEAC_0%,#ECBF5A_55%,#AB7C38_100%)] shadow-[0_0_0_1px_#1A1206]" />
                      <span className="absolute -right-[2px] top-1/2 -translate-y-1/2 z-10 w-[5px] h-[18px] bg-[linear-gradient(180deg,#F9EEAC_0%,#ECBF5A_55%,#AB7C38_100%)] shadow-[0_0_0_1px_#1A1206]" />
                      <div className="absolute inset-[3px] bg-[#2B292C] overflow-hidden">
                        <div className="absolute inset-y-0 left-0 bg-[linear-gradient(180deg,#FDED8D_0%,#F7BF48_55%,#C49138_100%)]" style={{ width: `${moneyPct}%` }} />
                        {moneySaturated && <div className="money-stripes absolute inset-0" />}
                        <div className="absolute inset-0 flex pointer-events-none">
                          {Array.from({ length: 7 }).map((_, i) => (
                            <div key={i} className={`flex-1 ${i < 6 ? 'border-r-[2px] border-[#1A1206]' : ''}`} />
                          ))}
                        </div>
                      </div>
                      {moneyBarText && (
                        <span className="absolute inset-0 z-20 flex items-center pl-[8px] pr-[6px] pointer-events-none">
                          <GameIcon name="coin" className="w-[11px] h-[11px] shrink-0" />
                          <span
                            className="flex-1 min-w-0 text-center font-display font-extrabold text-[10px] leading-none tracking-[0.08em] text-[#FFF8E7] tabular-nums"
                            style={{ textShadow: '0 1px 0 #1A1206, 0 -1px 0 #1A1206, 1px 0 0 #1A1206, -1px 0 0 #1A1206, 1px 1px 0 #1A1206, -1px 1px 0 #1A1206, 1px -1px 0 #1A1206, -1px -1px 0 #1A1206' }}
                          >
                            {moneyBarText}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-nowrap items-center justify-end gap-1.5 shrink-0">
                  <TactileButton
                    variant={Math.floor(activeState.storedCash ?? 0) >= 1 ? 'green' : 'gray'}
                    disabled={Math.floor(activeState.storedCash ?? 0) < 1}
                    onClick={() => onCollectRoomCash(activeDef.id)}
                    className={`room-btn !px-2 !py-1 text-[13px] ${state.tutorialStep === 1 && Math.floor(activeState.storedCash ?? 0) >= 1 ? 'ring-2 ring-[#FFD23F] animate-pulse' : ''}`}
                  >
                    <span className="flex w-[112px] items-center gap-1 font-extrabold tabular-nums"><GameIcon name="coin" className="w-4 h-4 shrink-0" /><span className="flex-1 min-w-0 text-center">{formatMoney(Math.floor(activeState.storedCash ?? 0))}</span></span>
                  </TactileButton>
                  {([1, 10, 'MAX'] as UpgradeBatch[]).map((b) => {
                    const bp = roomBatchUpgradePlan(activeDef, activeState.level, b, state.cash, discount, state.activeCountry);
                    const bpTitle = bp.levelsBought > 0
                      ? `${t(lang, 'upgradeToLevel').replace('{from}', String(activeState.level)).replace('{to}', String(bp.targetLevel))} · ${formatExactMoney(bp.totalCost, lang)}`
                      : bp.atCap
                        ? t(lang, 'maxLevelLabel')
                        : t(lang, 'needMoreCash').replace('{amount}', formatExactMoney(bp.shortfall, lang));
                    return (
                      <button key={String(b)} data-batch={String(b)} title={bpTitle} aria-label={`${b === 'MAX' ? 'MAX' : `×${b}`} — ${bpTitle}`} onClick={() => { sfx.click(); onSetUpgradeBatch(b); }} className={`room-batch-btn px-2 py-1 border border-[#E8A91C] rounded-[8px] font-display font-extrabold text-[13px] leading-tight cursor-pointer btn-3d ${state.upgradeBatch === b ? 'bg-[#FFB703] text-[#09040F]' : 'bg-[#28173F] text-[#B8A6D9]'}`}>{b === 'MAX' ? 'MAX' : `×${b}`}</button>
                    );
                  })}
                  <div className="flex flex-col items-center gap-0.5">
                    <TactileButton variant={canAffordUpgrade ? 'blue' : 'gray'} disabled={!canAffordUpgrade} onClick={() => onUpgradeRoom(activeDef.id)} className={`room-btn !px-2.5 !py-0.5 text-[13px] ${isHighlightedTutorial && canAffordUpgrade ? 'ring-2 ring-[#FFD23F] animate-pulse' : ''}`}>
                      <span data-testid="room-upgrade-btn" className="room-upgrade-inner flex flex-col items-center leading-tight">
                        <span className="flex items-center gap-1 font-extrabold tabular-nums"><BanknoteIcon className="w-3.5 h-3.5" />{formatMoney(upgradePriceShown)}</span>
                        <span className="room-upgrade-sub text-[10px] font-bold tabular-nums opacity-90">{upgradeTargetText}{canAffordUpgrade ? ` (+${plan.levelsBought})` : ''}</span>
                      </span>
                    </TactileButton>
                    {upgradeBlockedReason && (
                      <span data-testid="upgrade-blocked-reason" className="room-blocked text-[10px] font-bold leading-tight text-[#FB7185] whitespace-nowrap">{upgradeBlockedReason}</span>
                    )}
                  </div>
                  {nextUnlockDef && (
                    <TactileButton variant={prevStaffed && state.cash >= nextUnlockCost ? 'gold' : 'gray'} disabled={!prevStaffed || state.cash < nextUnlockCost} onClick={() => onUnlockNextRoom(nextUnlockDef.id)} className="room-btn !px-2.5 !py-1 text-[12px]">
                      <span className="flex flex-col items-center leading-tight"><span>{t(lang, 'nextRoomLabel')}</span><span className="text-[#FFD23F] font-extrabold">{formatMoney(nextUnlockCost)}</span></span>
                    </TactileButton>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <div className="font-display font-extrabold text-[16px] text-[#FFD23F] text-stroke-dark break-words leading-tight">{getRoomName(lang, activeDef.id, activeDef.defaultName)}</div>
                  <div className="text-[12px] text-[#B8A6D9] break-words leading-tight">{nextUnlockDef?.id === activeDef.id ? (prevStaffed ? `${t(lang, 'unlockCostLabel')}: ${formatMoney(activeUnlockCost)}` : t(lang, 'needStaffToUnlock')) : t(lang, 'lockedRoom')}</div>
                </div>
                {nextUnlockDef?.id === activeDef.id && (
                  <TactileButton variant={prevStaffed && state.cash >= activeUnlockCost ? 'green' : 'gray'} disabled={!prevStaffed || state.cash < activeUnlockCost} onClick={() => onUnlockNextRoom(activeDef.id)} className="room-btn !px-2.5 !py-1 text-[13px]">
                    <span className="flex items-center gap-1 tabular-nums"><GameIcon name="lock" className="w-4 h-4" /><BanknoteIcon className="w-3.5 h-3.5" />{formatMoney(activeUnlockCost)}</span>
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

