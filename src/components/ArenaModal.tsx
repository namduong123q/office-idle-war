import React from 'react';
import { ArenaTeamPreset, GameState, RoomId } from '../types/game';
import { t } from '../utils/i18n';
import { WoodModal } from './ChunkyUI';
import type { ArenaResultInput, ArenaResultOutput } from './ArenaScreen';

// Lazy (09/12/2026, giảm build): màn Arena chỉ tải khi mở Arena.
const ArenaScreen = React.lazy(() =>
  import('./ArenaScreen').then((m) => ({ default: m.ArenaScreen }))
);

interface ArenaModalProps {
  state: GameState;
  onClose: () => void;
  onSaveTeam: (idx: number, preset: ArenaTeamPreset) => void;
  onSelectTeam: (idx: number) => void;
  onArenaResult: (r: ArenaResultInput) => ArenaResultOutput;
  onClaimDefenseRewards: () => void;
  revengeTarget: { name: string; power: number } | null;
  onClearRevenge: () => void;
  onToggleChat: (enabled: boolean) => void;
  onAssignRoomHero: (heroId: string, roomId: RoomId | null) => void;
}

// Arena (Bố 09/12/2026): defend = staff placed in company rooms;
// attack = invade the NPC opponent's company, deploy from the bench.
export const ArenaModal: React.FC<ArenaModalProps> = (props) => {
  const { state, onClose } = props;
  return (
    <WoodModal title={t(state.language, 'arenaTitle')} onClose={onClose} maxWidth="max-w-6xl" lang={state.language}>
      <React.Suspense fallback={null}>
        <ArenaScreen {...props} />
      </React.Suspense>
    </WoodModal>
  );
};
