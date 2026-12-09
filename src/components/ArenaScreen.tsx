import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ArenaTeamPreset, GameState, HeroDef, OwnedHero, RoomId } from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import { ROOMS } from '../data/rooms';
import { ARENA_RANKS, formatMoney, getArenaRank, getHeroCombatStats } from '../utils/balance';
import { getHeroLocalized, t } from '../utils/i18n';
import { sfx } from '../utils/sound';
import { GameIcon, HeroPixelPortrait, StatChip, TactileButton } from './ChunkyUI';
import { OfficePixelPanel } from '../ui/components/OfficePixelUI';
import { RankLadder11ModalContent, RankTrophy11 } from '../ui/components/RankTrophy11';
import { Bot, FastForward, Flag, RefreshCw, Shield, Swords, Trophy } from 'lucide-react';

// Arena hai mặt (Bố chốt 09/12/2026):
//  - THỦ: xếp đúng 1 tướng vào mỗi phòng trong 9 phòng công ty mình
//    (assignedRoomId là nguồn sự thật, đổi qua onAssignRoomHero).
//  - ĐÁNH/XÂM LƯỢC: chọn tối đa 6 tướng, xâm lược công ty NPC mô phỏng —
//    dãy 9 phòng ngang, mỗi phòng 1 tướng thủ NPC; tướng mình ở bảng chờ,
//    bấm tướng nào thì tướng đó vào trận đi trái→phải, gặp thủ thì dừng đánh.
// Đối thủ luôn là NPC mô phỏng, ghi rõ nhãn, không giả danh người thật,
// không chat bot giả người. Không còn hex/bench-substitution/ArenaSim/3D.

export interface ArenaResultInput {
  won: boolean;
  mode: 'quick' | 'run';
  opponentName: string;
  opponentPower: number;
  myPower: number;
}

export interface ArenaResultOutput {
  cupsDelta: number;
  stolenCash: number;
  rankUp: boolean;
  runRewardCups: number;
  runRewardGems: number;
}

interface Props {
  state: GameState;
  onClose: () => void;
  onSaveTeam: (idx: number, preset: ArenaTeamPreset) => void;
  onSelectTeam: (idx: number) => void;
  onArenaResult: (r: ArenaResultInput) => ArenaResultOutput;
  onClaimDefenseRewards: () => void;
  revengeTarget: { name: string; power: number } | null;
  onClearRevenge: () => void;
  onToggleChat: (enabled: boolean) => void;
  /** Xếp/gỡ tướng thủ phòng (agent chính nối handleAssignToRoom sẵn có:
      đã chặn gate + phòng đã có người). roomId null = gỡ khỏi phòng. */
  onAssignRoomHero: (heroId: string, roomId: RoomId | null) => void;
}

// 9 phòng trong, đúng thứ tự công ty (security → director), bỏ gate.
const DEFENSE_ROOMS = ROOMS.filter((r) => r.id !== 'gate');
const MAX_SQUAD = 6;
const TICK_MS = 180; // nhịp giật nấc của trận, không nội suy mượt
const MOVE_STEP = 0.28; // phòng/tick — vị trí nhảy từng bước

// ---------------------------------------------------------------------------
// Sinh đối thủ NPC mô phỏng
// ---------------------------------------------------------------------------

type Tier = 'easy' | 'normal' | 'hard' | 'revenge';

// Lực đối thủ quanh lực đội 6 tướng mạnh nhất của mình (không theo số
// tướng đang chọn — chọn ít tướng thì trận khó hơn, thắng được nhiều cúp
// hơn, không farm dễ bằng đội nhỏ). 9 tướng thủ đánh nối tiếp từng phòng
// nên tổng lực hiển thị nhỉnh hơn đội 6 vẫn thắng được khi thả hợp lý.
// Đã mô phỏng số thật placeholder HP165/ATK24, đội 6, thả từng người:
// dễ thắng ~100%, vừa ~95% (thả đôi ~60% nhưng nhanh gấp đôi, thả dồn
// cả đội ~1% vì ăn đòn lan), khó ~36%.
const TIER_POWER_RATIO: Record<Exclude<Tier, 'revenge'>, number> = {
  easy: 0.95,
  normal: 1.08,
  hard: 1.14,
};

const NPC_COMPANY_NAMES_VI = [
  'Tập đoàn Gạch Vụn',
  'Công ty Mì Tôm Bay',
  'Văn phòng Bão Giấy',
  'Tập đoàn Cà Phê Đắng',
  'Công ty Họp Không Hồi Kết',
  'Tập đoàn Ghế Xoay',
  'Công ty Deadline Đỏ',
  'Văn phòng Trà Đá',
  'Tập đoàn Máy In Kẹt Giấy',
  'Công ty KPI Mù Sương',
  'Tập đoàn Thang Máy Hỏng',
  'Văn phòng Điều Hòa Lạnh',
];
const NPC_COMPANY_NAMES_EN = [
  'Broken Brick Group',
  'Flying Noodle Co.',
  'Paper Storm Office',
  'Bitter Coffee Group',
  'Endless Meeting Co.',
  'Swivel Chair Group',
  'Red Deadline Co.',
  'Iced Tea Office',
  'Paper Jam Printer Group',
  'Foggy KPI Co.',
  'Broken Elevator Group',
  'Freezing AC Office',
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

interface DefenderSpec {
  heroId: string;
  roomId: RoomId;
  level: number;
  maxHp: number;
  atk: number;
  crit: number;
  critDmg: number;
  aspd: number;
  power: number;
}

interface NpcOpponent {
  key: string;
  name: string;
  tier: Tier;
  power: number;
  defenders: DefenderSpec[];
}

/**
 * Sinh 1 công ty NPC: 9 tướng thủ (hero defs char-01..15, owned giả cấp
 * quanh cấp đội mình), HP/ATK scale theo lực mục tiêu, phòng sau mạnh dần
 * (hệ số 0.85 → 1.20, đã chuẩn hóa trung bình). Lực hiển thị là tổng lực
 * thật sau khi kẹp hệ số, không phải số bịa.
 */
function buildNpcOpponent(opts: {
  seed: number;
  name: string;
  tier: Tier;
  targetPower: number;
  avgLevel: number;
}): NpcOpponent {
  const rand = mulberry32(opts.seed);
  const pool = [...HEROES];
  // Xáo trộn lấy 9 tướng thủ khác nhau.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, DEFENSE_ROOMS.length);
  const ramp = DEFENSE_ROOMS.map((_, i) => 0.85 + (0.35 * i) / Math.max(1, DEFENSE_ROOMS.length - 1));
  const rampMean = ramp.reduce((a, b) => a + b, 0) / ramp.length;

  const base = picked.map((hero, i) => {
    const level = Math.max(1, Math.min(20, Math.round(opts.avgLevel + (rand() * 2 - 1))));
    const fakeOwned: OwnedHero = {
      heroId: hero.id,
      level,
      stars: 1,
      shards: 0,
      assignedRoomId: null,
      equipment: {},
    };
    const stats = getHeroCombatStats(hero, fakeOwned);
    return { hero, level, stats, ramp: ramp[i] / rampMean };
  });
  const basePowerSum = base.reduce((acc, b) => acc + b.stats.power * b.ramp, 0);
  // Kẹp hệ số: đội ít người vẫn gặp thủ đủ cứng, phục thù lực quá cao
  // cũng không thành bất khả thi.
  const scale = Math.max(0.55, Math.min(1.05, opts.targetPower / Math.max(1, basePowerSum)));

  const defenders: DefenderSpec[] = base.map((b, i) => {
    const s = scale * b.ramp;
    return {
      heroId: b.hero.id,
      roomId: DEFENSE_ROOMS[i].id,
      level: b.level,
      maxHp: Math.max(1, Math.round(b.stats.hp * s)),
      atk: Math.max(1, Math.round(b.stats.atk * s)),
      crit: b.stats.crit,
      critDmg: b.stats.critDmg,
      aspd: b.stats.aspd,
      power: Math.round(b.stats.power * s),
    };
  });
  return {
    key: `${opts.tier}-${opts.seed}`,
    name: opts.name,
    tier: opts.tier,
    power: defenders.reduce((acc, d) => acc + d.power, 0),
    defenders,
  };
}

// ---------------------------------------------------------------------------
// Trận xâm lược — mô phỏng tick giật nấc, trạng thái trong ref
// ---------------------------------------------------------------------------

interface Fighter {
  key: string;
  heroId: string;
  side: 'attacker' | 'defender';
  roomIdx: number; // defender: phòng đứng; attacker: -1
  x: number; // attacker: vị trí theo đơn vị phòng (phòng i = [i, i+1))
  lane: number; // hàng dọc 0..2 cho attacker
  hp: number;
  maxHp: number;
  atk: number;
  crit: number;
  critDmg: number;
  aspd: number;
  cooldown: number; // tick còn lại tới đòn tiếp theo
  state: 'bench' | 'field' | 'dead';
  flashTick: number;
}

interface Floater {
  id: number;
  x: number;
  lane: number;
  text: string;
  color: string;
  bornTick: number;
}

interface BattleState {
  opponent: NpcOpponent;
  myPower: number;
  attackers: Fighter[];
  defenders: Fighter[];
  floaters: Floater[];
  tick: number;
  deployCount: number;
  finished: boolean;
}

// Nhịp đánh nén 0.8× so với aspd gốc để trận gọn (~25–50 giây ở 1×).
const cooldownTicks = (aspd: number) => Math.max(3, Math.round(0.8 / (aspd * (TICK_MS / 1000))));

function rollDamage(f: Fighter): { dmg: number; crit: boolean } {
  const crit = Math.random() < f.crit;
  const dmg = Math.max(1, Math.round(f.atk * (0.9 + Math.random() * 0.2) * (crit ? f.critDmg : 1)));
  return { dmg, crit };
}

const HpBar: React.FC<{ hp: number; maxHp: number; width: number; color: string }> = ({ hp, maxHp, width, color }) => (
  <div className="border border-[#09040F] bg-[#12081F]/85" style={{ width, height: 6 }}>
    <div
      className="h-full"
      style={{ width: `${Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100))}%`, background: color }}
    />
  </div>
);

export const ArenaScreen: React.FC<Props> = ({
  state,
  onArenaResult,
  onClaimDefenseRewards,
  revengeTarget,
  onClearRevenge,
  onAssignRoomHero,
}) => {
  const lang = state.language;
  const vi = lang === 'vi';
  const L = (v: string, e: string) => (vi ? v : e);
  const rank = getArenaRank(state.arenaCups);
  const nextRank = ARENA_RANKS[rank.index] ?? null;

  const ownedHeroes = useMemo(
    () => HEROES.filter((h) => state.ownedHeroes[h.id]),
    [state.ownedHeroes]
  );

  const [tab, setTab] = useState<'defense' | 'attack'>('defense');
  const [showLadder, setShowLadder] = useState(false);
  const [pickerRoom, setPickerRoom] = useState<RoomId | null>(null);

  // Đội xâm lược: mặc định chọn sẵn 6 tướng đầu sở hữu.
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    HEROES.filter((h) => state.ownedHeroes[h.id])
      .slice(0, MAX_SQUAD)
      .map((h) => h.id)
  );
  const squad = useMemo(
    () => selectedIds.filter((id) => state.ownedHeroes[id] && HERO_BY_ID[id]),
    [selectedIds, state.ownedHeroes]
  );
  const squadStats = useMemo(() => {
    const map: Record<string, ReturnType<typeof getHeroCombatStats>> = {};
    for (const id of squad) {
      // Ra trận xa nhà: không tính bonus sở trường phòng.
      map[id] = getHeroCombatStats(HERO_BY_ID[id], { ...state.ownedHeroes[id], assignedRoomId: null }, state.relics);
    }
    return map;
  }, [squad, state.ownedHeroes, state.relics]);
  const myPower = squad.reduce((acc, id) => acc + (squadStats[id]?.power ?? 0), 0);
  const avgLevel =
    squad.length > 0
      ? squad.reduce((acc, id) => acc + (state.ownedHeroes[id]?.level ?? 1), 0) / squad.length
      : 1;

  // Lực chuẩn để sinh đối thủ: đội 6 tướng mạnh nhất đang sở hữu.
  const referencePower = useMemo(
    () =>
      ownedHeroes
        .map((h) => getHeroCombatStats(h, { ...state.ownedHeroes[h.id], assignedRoomId: null }, state.relics).power)
        .sort((a, b) => b - a)
        .slice(0, MAX_SQUAD)
        .reduce((acc, p) => acc + p, 0),
    [ownedHeroes, state.ownedHeroes, state.relics]
  );

  // --- Đối thủ NPC: 3 mức độ, sinh lại khi bấm làm mới ---
  const [oppSeed, setOppSeed] = useState(() => Math.floor(Math.random() * 1_000_000));
  const opponents = useMemo<NpcOpponent[]>(() => {
    if (referencePower <= 0) return [];
    const names = vi ? NPC_COMPANY_NAMES_VI : NPC_COMPANY_NAMES_EN;
    return (['easy', 'normal', 'hard'] as const).map((tier, i) => {
      const seed = oppSeed * 31 + i * 1013 + referencePower;
      const rand = mulberry32(seed ^ 0x9e3779b9);
      const name = names[Math.floor(rand() * names.length)];
      return buildNpcOpponent({
        seed,
        name,
        tier,
        targetPower: referencePower * TIER_POWER_RATIO[tier],
        avgLevel,
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oppSeed, referencePower, vi]);

  const revengeOpponent = useMemo<NpcOpponent | null>(() => {
    if (!revengeTarget) return null;
    return buildNpcOpponent({
      seed: 777_001 + revengeTarget.power,
      name: revengeTarget.name,
      tier: 'revenge',
      targetPower: Math.max(1, revengeTarget.power),
      avgLevel,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revengeTarget]);

  // --- THỦ: người đang xếp từng phòng ---
  const roomOccupant = useMemo(() => {
    const map: Partial<Record<RoomId, string>> = {};
    for (const owned of Object.values(state.ownedHeroes)) {
      if (owned.assignedRoomId && owned.assignedRoomId !== 'gate' && HERO_BY_ID[owned.heroId]) {
        map[owned.assignedRoomId] = owned.heroId;
      }
    }
    return map;
  }, [state.ownedHeroes]);
  const defendedCount = DEFENSE_ROOMS.filter((r) => roomOccupant[r.id]).length;
  const defensePower = DEFENSE_ROOMS.reduce((acc, r) => {
    const id = roomOccupant[r.id];
    if (!id) return acc;
    return acc + getHeroCombatStats(HERO_BY_ID[id], state.ownedHeroes[id], state.relics).power;
  }, 0);
  const unassignedHeroes = ownedHeroes.filter((h) => !state.ownedHeroes[h.id].assignedRoomId);

  // Đổi người trong phòng đã có người: gỡ người cũ trước, chờ state cập
  // nhật (phòng trống thật) rồi mới xếp người mới — handleAssignToRoom
  // kiểm tra phòng trống theo state hiện tại nên gọi liền 2 lệnh trong
  // cùng một lượt bấm sẽ bị từ chối vì state chưa kịp đổi.
  const pendingSwapRef = useRef<{ heroId: string; roomId: RoomId } | null>(null);
  useEffect(() => {
    const pending = pendingSwapRef.current;
    if (!pending) return;
    if (!roomOccupant[pending.roomId]) {
      pendingSwapRef.current = null;
      onAssignRoomHero(pending.heroId, pending.roomId);
    }
  }, [roomOccupant, onAssignRoomHero]);

  const assignToRoom = useCallback(
    (heroId: string, roomId: RoomId) => {
      const occupant = roomOccupant[roomId];
      sfx.place();
      setPickerRoom(null);
      if (occupant && occupant !== heroId) {
        pendingSwapRef.current = { heroId, roomId };
        onAssignRoomHero(occupant, null);
        // Phòng hờ: nếu state không đổi (chưa nối prop) thì bỏ ý định đổi
        // sau 3 giây, tránh xếp bất ngờ ở lần cập nhật state sau.
        window.setTimeout(() => {
          if (pendingSwapRef.current?.heroId === heroId) pendingSwapRef.current = null;
        }, 3000);
      } else if (occupant !== heroId) {
        onAssignRoomHero(heroId, roomId);
      }
    },
    [roomOccupant, onAssignRoomHero]
  );

  const pendingDefenseCash = state.arenaDefenseLogs
    .filter((log) => log.wonDefense && !log.claimed && log.cashReward > 0)
    .reduce((acc, log) => acc + log.cashReward, 0);

  // --- Trận xâm lược ---
  const battleRef = useRef<BattleState | null>(null);
  const [, forceRender] = useReducer((x: number) => x + 1, 0);
  const [inBattle, setInBattle] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [result, setResult] = useState<{ won: boolean; out: ArenaResultOutput } | null>(null);

  const finishBattle = useCallback(
    (won: boolean) => {
      const battle = battleRef.current;
      if (!battle || battle.finished) return; // onArenaResult đúng 1 lần
      battle.finished = true;
      const out = onArenaResult({
        won,
        mode: 'quick',
        opponentName: battle.opponent.name,
        opponentPower: battle.opponent.power,
        myPower: battle.myPower,
      });
      setResult({ won, out });
      if (won) sfx.victory();
      else sfx.defeat();
      forceRender();
    },
    [onArenaResult]
  );

  const tickBattle = useCallback(() => {
    const battle = battleRef.current;
    if (!battle || battle.finished) return;
    battle.tick += 1;
    const tick = battle.tick;
    battle.floaters = battle.floaters.filter((f) => tick - f.bornTick <= 4);
    let floaterSeq = battle.floaters.length + tick * 100;

    const hurt = (target: Fighter, dmg: number, crit: boolean) => {
      target.hp = Math.max(0, target.hp - dmg);
      target.flashTick = tick;
      if (target.hp <= 0) target.state = 'dead';
      battle.floaters.push({
        id: floaterSeq++,
        x: target.side === 'defender' ? target.roomIdx + 0.68 : target.x,
        lane: target.side === 'defender' ? 0 : target.lane,
        text: crit ? `-${dmg}!` : `-${dmg}`,
        color: crit ? '#FFD23F' : target.side === 'defender' ? '#FCA5A5' : '#FDE68A',
        bornTick: tick,
      });
    };

    // Tướng thủ đánh trước: đánh lan mọi tướng xâm lược đang trong phòng
    // của mình — thả dồn cả đội vào một phòng là ăn đòn cả đội.
    for (const def of battle.defenders) {
      if (def.state === 'dead') continue;
      if (def.cooldown > 0) def.cooldown -= 1;
      if (def.cooldown > 0) continue;
      const targets = battle.attackers.filter(
        (a) => a.state === 'field' && a.x >= def.roomIdx && a.x < def.roomIdx + 1
      );
      if (targets.length === 0) continue; // giữ đòn sẵn, vào phòng là đánh
      for (const target of targets) {
        const { dmg, crit } = rollDamage(def);
        hurt(target, dmg, crit);
      }
      def.cooldown = cooldownTicks(def.aspd);
    }

    // Tướng mình: đi trái→phải theo bước nhảy, gặp tướng thủ còn sống
    // đầu tiên thì dừng trước mặt đánh tại chỗ.
    const frontDefender = battle.defenders.find((d) => d.state !== 'dead') ?? null;
    for (const atk of battle.attackers) {
      if (atk.state !== 'field') continue;
      if (!frontDefender) {
        atk.x = Math.min(DEFENSE_ROOMS.length + 0.3, atk.x + MOVE_STEP);
        continue;
      }
      const stopX = frontDefender.roomIdx + 0.3;
      if (atk.x < stopX) {
        atk.x = Math.min(stopX, atk.x + MOVE_STEP);
        if (atk.cooldown > 0) atk.cooldown -= 1;
      } else {
        if (atk.cooldown > 0) atk.cooldown -= 1;
        if (atk.cooldown <= 0 && frontDefender.state !== 'dead') {
          const { dmg, crit } = rollDamage(atk);
          hurt(frontDefender, dmg, crit);
          atk.cooldown = cooldownTicks(atk.aspd);
        }
      }
    }

    if (battle.defenders.every((d) => d.state === 'dead')) {
      finishBattle(true);
      return;
    }
    if (battle.attackers.every((a) => a.state === 'dead')) {
      finishBattle(false);
      return;
    }
    forceRender();
  }, [finishBattle]);

  useEffect(() => {
    if (!inBattle || result) return;
    const iv = window.setInterval(tickBattle, TICK_MS / speedMult);
    return () => window.clearInterval(iv);
  }, [inBattle, result, speedMult, tickBattle]);

  const startBattle = useCallback(
    (opponent: NpcOpponent) => {
      if (squad.length < 1) return;
      sfx.click();
      battleRef.current = {
        opponent,
        myPower,
        attackers: squad.map((id) => {
          const stats = squadStats[id];
          return {
            key: `atk-${id}`,
            heroId: id,
            side: 'attacker' as const,
            roomIdx: -1,
            x: -0.35,
            lane: 0,
            hp: stats.hp,
            maxHp: stats.hp,
            atk: stats.atk,
            crit: stats.crit,
            critDmg: stats.critDmg,
            aspd: stats.aspd,
            cooldown: 0,
            state: 'bench' as const,
            flashTick: -99,
          };
        }),
        defenders: opponent.defenders.map((d, i) => ({
          key: `def-${i}-${d.heroId}`,
          heroId: d.heroId,
          side: 'defender' as const,
          roomIdx: i,
          x: i + 0.68,
          lane: 0,
          hp: d.maxHp,
          maxHp: d.maxHp,
          atk: d.atk,
          crit: d.crit,
          critDmg: d.critDmg,
          aspd: d.aspd,
          cooldown: 0,
          state: 'field' as const,
          flashTick: -99,
        })),
        floaters: [],
        tick: 0,
        deployCount: 0,
        finished: false,
      };
      setResult(null);
      setSpeedMult(1);
      setInBattle(true);
      if (opponent.tier === 'revenge' && revengeTarget) onClearRevenge();
    },
    [squad, squadStats, myPower, revengeTarget, onClearRevenge]
  );

  const deploy = useCallback((heroId: string) => {
    const battle = battleRef.current;
    if (!battle || battle.finished) return;
    const fighter = battle.attackers.find((a) => a.heroId === heroId);
    if (!fighter || fighter.state !== 'bench') return;
    fighter.state = 'field';
    fighter.x = -0.35;
    fighter.lane = battle.deployCount % 3;
    fighter.cooldown = battle.deployCount % 3; // lệch pha đòn đầu
    battle.deployCount += 1;
    sfx.place();
    forceRender();
  }, []);

  const leaveBattle = useCallback(() => {
    battleRef.current = null;
    setResult(null);
    setInBattle(false);
    setTab('attack');
  }, []);

  const rematch = useCallback(() => {
    const prevTier = battleRef.current?.opponent.tier;
    const tier = prevTier && prevTier !== 'revenge' ? prevTier : 'normal';
    const names = vi ? NPC_COMPANY_NAMES_VI : NPC_COMPANY_NAMES_EN;
    const seed = Math.floor(Math.random() * 1_000_000);
    const rand = mulberry32(seed ^ 0x51ab);
    startBattle(
      buildNpcOpponent({
        seed,
        name: names[Math.floor(rand() * names.length)],
        tier,
        targetPower: referencePower * TIER_POWER_RATIO[tier],
        avgLevel,
      })
    );
  }, [startBattle, referencePower, avgLevel, vi]);

  const heroName = (hero: HeroDef) => getHeroLocalized(lang, hero).name;
  const npcLabel = L('NPC · Mô phỏng', 'NPC · Simulated');

  const toggleSquad = (heroId: string) => {
    sfx.click();
    setSelectedIds((prev) => {
      if (prev.includes(heroId)) {
        if (prev.length <= 1) return prev; // tối thiểu 1 tướng
        return prev.filter((id) => id !== heroId);
      }
      if (prev.length >= MAX_SQUAD) return prev; // tối đa 6 tướng
      return [...prev, heroId];
    });
  };

  // -------------------------------------------------------------------------
  // Màn trận xâm lược
  // -------------------------------------------------------------------------
  if (inBattle && battleRef.current) {
    const battle = battleRef.current;
    const defendersLeft = battle.defenders.filter((d) => d.state !== 'dead').length;
    const attackersLeft = battle.attackers.filter((a) => a.state !== 'dead').length;
    const laneBottom = [12, 46, 80];
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display font-extrabold text-[15px] text-white leading-tight">
            {L('Xâm lược', 'Invading')}: {battle.opponent.name}
          </span>
          <span className="px-1.5 py-0.5 bg-[#334155] border border-[#09040F] text-[10px] font-extrabold text-[#E2E8F0]">
            <Bot className="w-3 h-3 inline -mt-0.5" /> {npcLabel}
          </span>
          <StatChip icon="power" value={battle.opponent.power} label={L('Lực chiến', 'Power')} color="#C084FC" iconClass="w-4 h-4" textClass="text-[12px]" />
          <span className="text-[12px] font-bold text-[#B8A6D9]">
            {L('Thủ còn', 'Defenders left')} {defendersLeft}/9 · {L('Đội mình còn', 'Squad left')} {attackersLeft}/{battle.attackers.length}
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            {!result && (
              <>
                <TactileButton variant="blue" onClick={() => setSpeedMult(speedMult === 1 ? 2 : 1)} className="!px-2 !py-0.5 text-[12px]">
                  <FastForward className="w-3.5 h-3.5 inline" /> {speedMult}×
                </TactileButton>
                <TactileButton variant="red" onClick={() => finishBattle(false)} className="!px-2 !py-0.5 text-[12px]">
                  <Flag className="w-3.5 h-3.5 inline" /> {L('Rút lui', 'Retreat')}
                </TactileButton>
              </>
            )}
          </span>
        </div>

        {/* Dãy 9 phòng công ty đối thủ */}
        <div className="relative h-[198px] border-2 border-[#09040F] overflow-hidden flex bg-[#12081F]">
          {DEFENSE_ROOMS.map((room, i) => {
            const def = battle.defenders[i];
            const defHero = HERO_BY_ID[def.heroId];
            const dead = def.state === 'dead';
            const flashing = battle.tick - def.flashTick <= 1;
            return (
              <div
                key={room.id}
                className="relative flex-1 min-w-0 border-r border-[#09040F]/70 last:border-r-0"
                style={{
                  background: `linear-gradient(180deg, ${room.wallColorTop} 0%, ${room.wallColorBottom} 66%, ${room.floorColorA} 66%, ${room.floorColorB} 100%)`,
                }}
              >
                <div className="absolute top-1 left-1/2 -translate-x-1/2 max-w-full px-1 bg-black/55 text-[9px] font-extrabold text-white leading-tight truncate" title={t(lang, room.nameKey)}>
                  {dead ? '✓ ' : ''}{t(lang, room.nameKey)}
                </div>
                <div
                  className="absolute flex flex-col items-center gap-0.5"
                  style={{
                    left: '68%',
                    bottom: 10,
                    transform: `translateX(-50%)${flashing ? ` translateX(${battle.tick % 2 ? 2 : -2}px)` : ''}`,
                    filter: flashing ? 'brightness(1.9)' : undefined,
                  }}
                >
                  <span className="max-w-[64px] px-0.5 bg-black/50 text-[9px] font-bold text-[#FDE68A] leading-tight truncate">
                    {defHero ? heroName(defHero) : def.heroId}
                  </span>
                  <HpBar hp={def.hp} maxHp={def.maxHp} width={40} color={dead ? '#475569' : '#F87171'} />
                  <span className={`relative ${dead ? 'opacity-40 grayscale' : ''}`}>
                    {defHero && <HeroPixelPortrait hero={defHero} size={40} />}
                    {dead && (
                      <span className="absolute inset-0 flex items-center justify-center text-[#F87171] font-extrabold text-[18px]">✕</span>
                    )}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Tướng mình đang trong trận — vị trí nhảy bước theo tick */}
          {battle.attackers
            .filter((a) => a.state === 'field')
            .map((a) => {
              const hero = HERO_BY_ID[a.heroId];
              const flashing = battle.tick - a.flashTick <= 1;
              const bob = battle.tick % 2 === 0 ? 0 : -2;
              return (
                <div
                  key={a.key}
                  className="absolute flex flex-col items-center gap-0.5 pointer-events-none"
                  style={{
                    left: `${(a.x / DEFENSE_ROOMS.length) * 100}%`,
                    bottom: laneBottom[a.lane],
                    transform: `translateX(-50%) translateY(${bob}px)${flashing ? ` translateX(${battle.tick % 2 ? 2 : -2}px)` : ''}`,
                    filter: flashing ? 'brightness(1.9)' : undefined,
                    zIndex: 10 + (2 - a.lane),
                  }}
                >
                  <HpBar hp={a.hp} maxHp={a.maxHp} width={36} color="#4ADE80" />
                  {hero && <HeroPixelPortrait hero={hero} size={36} />}
                </div>
              );
            })}

          {/* Số sát thương bay — nhảy nấc theo tuổi tick */}
          {battle.floaters.map((f) => (
            <span
              key={f.id}
              className="absolute font-display font-extrabold text-[13px] pointer-events-none"
              style={{
                left: `${(f.x / DEFENSE_ROOMS.length) * 100}%`,
                bottom: laneBottom[f.lane] + 52 + (battle.tick - f.bornTick) * 7,
                transform: 'translateX(-50%)',
                color: f.color,
                textShadow: '1px 1px 0 #09040F, -1px 1px 0 #09040F',
                zIndex: 30,
              }}
            >
              {f.text}
            </span>
          ))}
        </div>

        {result ? (
          <div className={`card-plum p-2.5 text-center ${result.won ? 'card-gold-glow' : ''}`}>
            <div className={`font-display font-extrabold text-[22px] leading-tight ${result.won ? 'text-[#FFD23F]' : 'text-[#F87171]'}`}>
              {result.won ? (
                <span className="inline-flex items-center gap-1.5">
                  <GameIcon name="trophy" className="w-6 h-6" />
                  {L('Xâm lược thành công!', 'Invasion successful!')}
                </span>
              ) : (
                L('Xâm lược thất bại', 'Invasion failed')
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
              <StatChip
                icon="trophy"
                value={result.out.cupsDelta >= 0 ? `+${result.out.cupsDelta}` : result.out.cupsDelta}
                label={L('Cúp', 'Cups')}
                color={result.out.cupsDelta >= 0 ? '#FFD23F' : '#F87171'}
                iconClass="w-4 h-4"
                textClass="text-[14px]"
              />
              {result.out.stolenCash > 0 && (
                <StatChip icon="banknote" value={`+${formatMoney(result.out.stolenCash)}`} label={L('Tiền cướp được', 'Stolen cash')} color="#34D399" iconClass="w-4 h-4" textClass="text-[14px]" />
              )}
              {result.out.rankUp && (
                <span className="inline-flex items-center gap-1 text-[13px] font-bold text-[#FDE68A]">
                  <GameIcon name="levelUp" className="w-4 h-4" />
                  {L('Thăng hạng', 'Rank up')}: {vi ? getArenaRank(state.arenaCups).nameVi : getArenaRank(state.arenaCups).nameEn}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <TactileButton variant="gold" onClick={rematch} className="!px-4 !py-1.5 text-[14px]">
                <Swords className="w-4 h-4 inline" /> {L('Đánh tiếp trận mới', 'Next invasion')}
              </TactileButton>
              <TactileButton variant="blue" onClick={leaveBattle} className="!px-4 !py-1.5 text-[14px]">
                {L('Về Arena', 'Back to Arena')}
              </TactileButton>
            </div>
          </div>
        ) : (
          <>
            <div className="text-[12px] font-bold text-[#E9D5FF]">
              {L('Bảng chờ — bấm tướng để thả vào trận. Tướng thủ đánh lan cả phòng: thả dồn dễ ăn đòn cả đội, thả từng người thì an toàn hơn.',
                'Bench — tap a hero to send them in. Defenders hit everyone in their room: sending the whole squad at once means everyone takes hits.')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {battle.attackers.map((a) => {
                const hero = HERO_BY_ID[a.heroId];
                if (!hero) return null;
                const onBench = a.state === 'bench';
                return (
                  <button
                    key={a.key}
                    type="button"
                    disabled={!onBench}
                    onClick={() => deploy(a.heroId)}
                    className={`flex flex-col items-center gap-0.5 px-1.5 py-1 border-2 border-[#09040F] ${
                      onBench
                        ? 'bg-[#2E1B4E] cursor-pointer btn-3d hover:bg-[#3A2566]'
                        : a.state === 'dead'
                          ? 'bg-[#1A0E2B] opacity-50 grayscale'
                          : 'bg-[#1E3A2A]'
                    }`}
                    title={onBench ? L('Bấm để thả vào trận', 'Tap to send in') : undefined}
                  >
                    <span className="relative">
                      <HeroPixelPortrait hero={hero} size={38} />
                      {a.state === 'dead' && (
                        <span className="absolute inset-0 flex items-center justify-center text-[#F87171] font-extrabold text-[16px]">✕</span>
                      )}
                    </span>
                    <span className="text-[10px] font-bold text-[#E9D5FF] leading-tight">{heroName(hero)}</span>
                    <HpBar hp={a.hp} maxHp={a.maxHp} width={44} color={a.state === 'dead' ? '#475569' : '#4ADE80'} />
                    <span className="text-[10px] font-bold text-[#B8A6D9] leading-tight tabular-nums">
                      {onBench
                        ? L('Chờ · bấm để vào', 'Waiting · tap to enter')
                        : a.state === 'dead'
                          ? L('Đã gục', 'Down')
                          : `${L('Đang đánh', 'Fighting')} · ${Math.ceil(a.hp)}/${a.maxHp}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Màn chính: hạng/cúp + hai mặt THỦ / ĐÁNH
  // -------------------------------------------------------------------------
  const progress = nextRank
    ? Math.min(1, (state.arenaCups - rank.cupsRequired) / Math.max(1, nextRank.cupsRequired - rank.cupsRequired))
    : 1;
  const pickerRoomDef = pickerRoom ? DEFENSE_ROOMS.find((r) => r.id === pickerRoom) ?? null : null;
  const pickerOccupantId = pickerRoom ? roomOccupant[pickerRoom] : undefined;

  const tierLabel = (tier: Tier) =>
    tier === 'easy'
      ? L('Dễ', 'Easy')
      : tier === 'normal'
        ? L('Vừa', 'Normal')
        : tier === 'hard'
          ? L('Khó', 'Hard')
          : L('Phục thù', 'Revenge');
  const tierColor = (tier: Tier) =>
    tier === 'easy' ? '#4ADE80' : tier === 'normal' ? '#FFD23F' : '#F87171';

  const opponentCard = (opp: NpcOpponent) => (
    <div key={opp.key} className="card-plum p-2 flex flex-col gap-1.5 min-w-0">
      <div className="min-w-0">
        <div className="font-display font-extrabold text-[14px] text-white leading-tight break-words">{opp.name}</div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
          <span className="px-1 py-px bg-[#334155] border border-[#09040F] text-[9px] font-extrabold text-[#E2E8F0]">
            <Bot className="w-3 h-3 inline -mt-0.5" /> {npcLabel}
          </span>
          <span className="text-[11px] font-extrabold" style={{ color: tierColor(opp.tier) }}>
            {tierLabel(opp.tier)}
          </span>
          <StatChip icon="power" value={opp.power} label={L('Lực chiến', 'Power')} color="#C084FC" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
        </div>
      </div>
      <div className="flex flex-wrap gap-0.5" title={L('9 tướng thủ theo từng phòng', '9 room defenders')}>
        {opp.defenders.map((d, i) => {
          const hero = HERO_BY_ID[d.heroId];
          return hero ? (
            <span key={`${d.heroId}-${i}`} title={`${t(lang, DEFENSE_ROOMS[i].nameKey)} · ${heroName(hero)} · HP ${d.maxHp} · ATK ${d.atk}`}>
              <HeroPixelPortrait hero={hero} size={24} />
            </span>
          ) : null;
        })}
      </div>
      <TactileButton
        variant={opp.tier === 'revenge' ? 'red' : 'gold'}
        disabled={squad.length < 1}
        onClick={() => startBattle(opp)}
        className="!py-1.5 text-[13px] w-full mt-auto"
      >
        <Swords className="w-3.5 h-3.5 inline" /> {opp.tier === 'revenge' ? L('Phục thù', 'Revenge') : L('Xâm lược', 'Invade')}
      </TactileButton>
    </div>
  );

  return (
    <div className="space-y-2">
      {/* Hạng / cúp hiện tại */}
      <div className="card-gold-glow p-2 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setShowLadder(true)}
          className="shrink-0 cursor-pointer p-0 bg-transparent border-0"
          title={L('Bấm vào cúp để xem bảng xếp hạng Arena', 'Tap the trophy to view the Arena rank ladder')}
        >
          <RankTrophy11 tierIndex={rank.index - 1} size={64} showTitle={false} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="font-display font-extrabold text-[#FFD23F] text-stroke-sm text-[16px] leading-tight">
            {vi ? rank.nameVi : rank.nameEn}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <StatChip icon="trophy" value={state.arenaCups} label={L('Cúp', 'Cups')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[13px]" />
            {nextRank ? (
              <span className="text-[11px] font-bold text-[#B8A6D9]">
                {L('Còn', '')} {nextRank.cupsRequired - state.arenaCups} {L('cúp lên', 'cups to')} {vi ? nextRank.nameVi : nextRank.nameEn}
              </span>
            ) : (
              <span className="text-[11px] font-bold text-[#FFD23F]">{L('Hạng cao nhất', 'Top rank')}</span>
            )}
          </div>
          {nextRank && (
            <div className="w-[220px] max-w-full h-2 mt-1 bg-[#12081F] border border-[#09040F]">
              <div
                className="h-full bg-gradient-to-r from-[#FFD23F] to-[#D97706]"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1.5 ml-auto">
          <TactileButton variant="blue" onClick={() => setShowLadder(true)} className="!px-3 !py-1 text-[12px]">
            <Trophy className="w-3.5 h-3.5 inline" /> {L('Bảng xếp hạng', 'Rank ladder')}
          </TactileButton>
          {pendingDefenseCash > 0 && (
            <TactileButton variant="green" onClick={onClaimDefenseRewards} className="!px-3 !py-1 text-[12px]">
              {L('Nhận thưởng thủ', 'Claim defense reward')} +{formatMoney(pendingDefenseCash)}
            </TactileButton>
          )}
        </div>
      </div>

      {/* Hai mặt: THỦ / ĐÁNH */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab('defense')}
          className={`px-2 py-1.5 border-2 text-left cursor-pointer btn-3d ${
            tab === 'defense' ? 'border-[#FFD23F] bg-[#3A2A10]' : 'border-[#09040F] bg-[#1E1233]'
          }`}
        >
          <span className="font-display font-extrabold text-[15px] text-[#6EE7B7] flex items-center gap-1.5">
            <Shield className="w-4 h-4" /> {L('THỦ', 'DEFEND')}
          </span>
          <span className="block text-[11px] font-bold text-[#B8A6D9] leading-tight">
            {L(`Xếp tướng vào 9 phòng · đã xếp ${defendedCount}/9`, `Assign heroes to 9 rooms · ${defendedCount}/9 placed`)}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('attack')}
          className={`px-2 py-1.5 border-2 text-left cursor-pointer btn-3d ${
            tab === 'attack' ? 'border-[#FFD23F] bg-[#3A2A10]' : 'border-[#09040F] bg-[#1E1233]'
          }`}
        >
          <span className="font-display font-extrabold text-[15px] text-[#FCA5A5] flex items-center gap-1.5">
            <Swords className="w-4 h-4" /> {L('ĐÁNH', 'ATTACK')}
          </span>
          <span className="block text-[11px] font-bold text-[#B8A6D9] leading-tight">
            {L('Xâm lược công ty NPC mô phỏng', 'Invade a simulated NPC company')}
          </span>
        </button>
      </div>

      {tab === 'defense' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] font-bold text-[#E9D5FF]">
            <span>
              {L('Mỗi phòng đúng 1 tướng thủ. Bấm vào phòng để xếp hoặc đổi người.',
                'Exactly 1 defender per room. Tap a room to assign or swap.')}
            </span>
            <StatChip icon="shield" value={defensePower} label={L('Tổng lực thủ', 'Defense power')} color="#6EE7B7" iconClass="w-4 h-4" textClass="text-[12px]" />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {DEFENSE_ROOMS.map((room) => {
              const occupantId = roomOccupant[room.id];
              const hero = occupantId ? HERO_BY_ID[occupantId] : null;
              const stats = occupantId
                ? getHeroCombatStats(HERO_BY_ID[occupantId], state.ownedHeroes[occupantId], state.relics)
                : null;
              const selected = pickerRoom === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setPickerRoom(selected ? null : room.id)}
                  className={`relative min-w-0 p-1.5 border-2 text-left cursor-pointer btn-3d ${
                    selected ? 'border-[#FFD23F]' : 'border-[#09040F]'
                  }`}
                  style={{
                    background: `linear-gradient(180deg, ${room.wallColorTop} 0%, ${room.wallColorBottom} 68%, ${room.floorColorA} 68%, ${room.floorColorB} 100%)`,
                  }}
                >
                  <span className="inline-block max-w-full px-1 bg-black/55 text-[10px] font-extrabold text-white leading-tight truncate align-top">
                    {t(lang, room.nameKey)}
                  </span>
                  {hero && stats ? (
                    <span className="mt-1 flex items-center gap-1.5 min-w-0">
                      <HeroPixelPortrait hero={hero} size={38} />
                      <span className="min-w-0">
                        <span className="block text-[12px] font-extrabold text-white leading-tight truncate" style={{ textShadow: '1px 1px 0 #09040F' }}>
                          {heroName(hero)}
                        </span>
                        <span className="flex flex-wrap gap-x-2 text-[10px] font-bold text-[#E9D5FF] leading-tight tabular-nums" style={{ textShadow: '1px 1px 0 #09040F' }}>
                          <span>HP {stats.hp}</span>
                          <span>ATK {stats.atk}</span>
                          <span className="inline-flex items-center gap-0.5 text-[#C084FC]">
                            <GameIcon name="power" className="w-3 h-3" />
                            {stats.power}
                          </span>
                        </span>
                      </span>
                    </span>
                  ) : (
                    <span className="mt-1 flex items-center gap-1.5">
                      <span className="w-[38px] h-[38px] shrink-0 flex items-center justify-center border-2 border-dashed border-white/50 bg-black/30 text-white font-extrabold text-[18px]">
                        +
                      </span>
                      <span className="text-[11px] font-bold text-white/85 leading-tight" style={{ textShadow: '1px 1px 0 #09040F' }}>
                        {L('Chưa có người thủ', 'No defender yet')}
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Bảng chọn tướng cho phòng đang bấm */}
          {pickerRoomDef && (
            <div className="card-plum p-2 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-extrabold text-[14px] text-[#FFD23F]">
                  {t(lang, pickerRoomDef.nameKey)}
                </span>
                <span className="text-[11px] font-bold text-[#B8A6D9]">
                  {pickerOccupantId
                    ? L('Đang thủ bởi', 'Defended by') + ` ${heroName(HERO_BY_ID[pickerOccupantId])} — ` + L('bấm tướng khác để đổi người', 'tap another hero to swap')
                    : L('Bấm tướng để xếp vào phòng này', 'Tap a hero to place them here')}
                </span>
                <span className="ml-auto flex gap-1.5">
                  {pickerOccupantId && (
                    <TactileButton
                      variant="red"
                      onClick={() => {
                        sfx.click();
                        onAssignRoomHero(pickerOccupantId, null);
                        setPickerRoom(null);
                      }}
                      className="!px-2.5 !py-0.5 text-[12px]"
                    >
                      {L('Gỡ khỏi phòng', 'Remove')}
                    </TactileButton>
                  )}
                  <TactileButton variant="blue" onClick={() => setPickerRoom(null)} className="!px-2.5 !py-0.5 text-[12px]">
                    {L('Đóng', 'Close')}
                  </TactileButton>
                </span>
              </div>
              {unassignedHeroes.length === 0 ? (
                <div className="text-[12px] font-bold text-[#FCA5A5]">
                  {L('Không còn tướng trống — mọi tướng đều đang thủ một phòng. Gỡ một tướng khỏi phòng của họ trước.',
                    'No free heroes — everyone is defending a room. Remove someone from their room first.')}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {unassignedHeroes.map((hero) => {
                    const owned = state.ownedHeroes[hero.id];
                    const stats = getHeroCombatStats(hero, { ...owned, assignedRoomId: pickerRoomDef.id }, state.relics);
                    const specialty = hero.specialtyRoom === pickerRoomDef.id;
                    return (
                      <button
                        key={hero.id}
                        type="button"
                        onClick={() => assignToRoom(hero.id, pickerRoomDef.id)}
                        className="flex flex-col items-center gap-0.5 px-1.5 py-1 border-2 border-[#09040F] bg-[#2E1B4E] cursor-pointer btn-3d hover:bg-[#3A2566]"
                        title={specialty ? L('Sở trường phòng này: +25% chỉ số', 'Home room specialty: +25% stats') : undefined}
                      >
                        <HeroPixelPortrait hero={hero} size={38} />
                        <span className="text-[10px] font-bold text-[#E9D5FF] leading-tight">
                          {heroName(hero)} · Lv{owned.level}
                        </span>
                        <span className="text-[10px] font-bold text-[#B8A6D9] leading-tight tabular-nums">
                          HP {stats.hp} · ATK {stats.atk}
                          {specialty && <span className="text-[#6EE7B7]"> · {L('sở trường +25%', 'specialty +25%')}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Nhật ký thủ gần nhất */}
          {state.arenaDefenseLogs.length > 0 && (
            <div className="card-plum p-2">
              <div className="font-display font-extrabold text-[13px] text-[#6EE7B7] mb-1">
                {L('Nhật ký phòng thủ', 'Defense log')}
              </div>
              <div className="space-y-1">
                {state.arenaDefenseLogs.slice(0, 4).map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 bg-[#12081F] border border-[#09040F] px-2 py-1 text-[12px]">
                    <strong className={log.wonDefense ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                      {log.wonDefense ? L('Thủ vững', 'Held') : L('Bị xuyên thủng', 'Breached')}
                    </strong>
                    <span className="text-[#E9D5FF] font-bold">{log.attackerName}</span>
                    <span className="px-1 py-px bg-[#334155] border border-[#09040F] text-[9px] font-extrabold text-[#E2E8F0]">{npcLabel}</span>
                    <StatChip icon="power" value={log.attackerPower} label={L('Lực chiến', 'Power')} color="#C084FC" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                    <StatChip icon="trophy" value={log.cupsDelta >= 0 ? `+${log.cupsDelta}` : log.cupsDelta} label={L('Cúp', 'Cups')} color="#FFD23F" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                    {log.cashReward > 0 && !log.claimed && (
                      <StatChip icon="banknote" value={`+${formatMoney(log.cashReward)}`} color="#34D399" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                    )}
                    {log.stolenCash > 0 && (
                      <StatChip icon="banknote" value={`−${formatMoney(log.stolenCash)}`} color="#F87171" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                    )}
                    {!log.wonDefense && (
                      <TactileButton
                        variant="red"
                        disabled={squad.length < 1}
                        onClick={() =>
                          startBattle(
                            buildNpcOpponent({
                              seed: 555_001 + log.attackerPower,
                              name: log.attackerName,
                              tier: 'revenge',
                              targetPower: Math.max(1, log.attackerPower),
                              avgLevel,
                            })
                          )
                        }
                        className="!px-2 !py-0.5 text-[11px] ml-auto"
                      >
                        <Swords className="w-3 h-3 inline" /> {L('Phục thù', 'Revenge')}
                      </TactileButton>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'attack' && (
        <div className="space-y-2">
          <div className="card-plum p-2 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span className="font-display font-extrabold text-[14px] text-[#FCA5A5]">
                {L('Chọn tướng xâm lược', 'Pick your invasion squad')} ({squad.length}/{MAX_SQUAD})
              </span>
              <StatChip icon="power" value={myPower} label={L('Lực chiến đội', 'Squad power')} color="#C084FC" iconClass="w-4 h-4" textClass="text-[12px]" />
              <span className="text-[11px] font-bold text-[#B8A6D9]">
                {L('Tối thiểu 1, tối đa 6 tướng. Trong trận, tướng ở bảng chờ — bấm mới vào đánh.',
                  'Min 1, max 6 heroes. In battle they wait on the bench until tapped in.')}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ownedHeroes.map((hero) => {
                const owned = state.ownedHeroes[hero.id];
                const picked = squad.includes(hero.id);
                const stats = getHeroCombatStats(hero, { ...owned, assignedRoomId: null }, state.relics);
                return (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => toggleSquad(hero.id)}
                    className={`relative flex flex-col items-center gap-0.5 px-1.5 py-1 border-2 cursor-pointer btn-3d ${
                      picked ? 'border-[#FFD23F] bg-[#3A2A10]' : 'border-[#09040F] bg-[#2E1B4E] opacity-75 hover:opacity-100'
                    }`}
                  >
                    {picked && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#FFD23F] border border-[#09040F] text-[#241533] text-[10px] font-extrabold flex items-center justify-center z-10">
                        ✓
                      </span>
                    )}
                    <HeroPixelPortrait hero={hero} size={38} />
                    <span className="text-[10px] font-bold text-[#E9D5FF] leading-tight">
                      {heroName(hero)} · Lv{owned.level}
                    </span>
                    <span className="text-[10px] font-bold text-[#B8A6D9] leading-tight tabular-nums">
                      HP {stats.hp} · ATK {stats.atk}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display font-extrabold text-[14px] text-[#FFD23F]">
              {L('Chọn công ty để xâm lược', 'Choose a company to invade')}
            </span>
            <span className="text-[11px] font-bold text-[#B8A6D9]">
              {L('Mọi đối thủ đều là NPC mô phỏng, lực quanh đội 6 tướng mạnh nhất của mình.',
                'All opponents are simulated NPCs matched around your strongest 6 heroes.')}
            </span>
            <TactileButton
              variant="blue"
              onClick={() => {
                sfx.click();
                setOppSeed(Math.floor(Math.random() * 1_000_000));
              }}
              className="!px-2.5 !py-0.5 text-[12px] ml-auto"
            >
              <RefreshCw className="w-3.5 h-3.5 inline" /> {L('Tìm đối thủ khác', 'New opponents')}
            </TactileButton>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {opponents.map(opponentCard)}
          </div>

          {revengeOpponent && (
            <div className="space-y-1">
              <div className="text-[12px] font-extrabold text-[#FCA5A5]">
                {L('Kẻ vừa xâm lược công ty mình — phục thù ngay:', 'They just invaded your company — take revenge:')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">{opponentCard(revengeOpponent)}</div>
            </div>
          )}

          {state.arenaHistory.length > 0 && (
            <div className="card-plum p-2">
              <div className="font-display font-extrabold text-[13px] text-[#FFD23F] mb-1">
                {L('Lịch sử xâm lược', 'Invasion history')}
              </div>
              <div className="space-y-1">
                {state.arenaHistory.slice(0, 4).map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 bg-[#12081F] border border-[#09040F] px-2 py-1 text-[12px]">
                    <strong className={log.won ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                      {log.won ? L('Thắng', 'Won') : L('Thua', 'Lost')}
                    </strong>
                    <span className="text-[#E9D5FF] font-bold">{log.opponentName}</span>
                    <span className="px-1 py-px bg-[#334155] border border-[#09040F] text-[9px] font-extrabold text-[#E2E8F0]">{npcLabel}</span>
                    <StatChip icon="power" value={log.opponentPower} label={L('Lực chiến', 'Power')} color="#C084FC" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                    <StatChip icon="trophy" value={log.cupsDelta >= 0 ? `+${log.cupsDelta}` : log.cupsDelta} label={L('Cúp', 'Cups')} color="#FFD23F" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                    {log.stolenCash > 0 && (
                      <StatChip icon="banknote" value={`+${formatMoney(log.stolenCash)}`} color="#34D399" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bảng xếp hạng Arena */}
      {showLadder && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3"
          onClick={() => setShowLadder(false)}
        >
          <div className="w-full max-w-[440px] pt-[18px]" onClick={(e) => e.stopPropagation()}>
            <OfficePixelPanel title={L('BẢNG XẾP HẠNG ARENA', 'ARENA RANK LADDER')} onClose={() => setShowLadder(false)}>
              <div className="max-h-[min(72dvh,300px)] overflow-y-auto parchment-scroll pr-1">
                <RankLadder11ModalContent currentTierIndex={rank.index - 1} />
              </div>
            </OfficePixelPanel>
          </div>
        </div>
      )}
    </div>
  );
};
