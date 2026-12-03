import React from 'react';
import { ArenaTeamPreset, GameState } from '../types/game';
import { t } from '../utils/i18n';
import { WoodModal } from './ChunkyUI';
import { ArenaResultInput, ArenaResultOutput, ArenaScreen } from './ArenaScreen';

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
}

// Arena (hex-board TFT flow, specs/arena-tft.md): build team → 2-frame
// matchmaking → 10s scout → FIGHT → auto-battle with bench substitution.
export const ArenaModal: React.FC<ArenaModalProps> = (props) => {
  const { state, onClose } = props;
  return (
    <WoodModal title={t(state.language, 'arenaTitle')} onClose={onClose} maxWidth="max-w-6xl" lang={state.language}>
      <ArenaScreen {...props} />
    </WoodModal>
  );
};
