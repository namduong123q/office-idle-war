import React, { useState } from 'react';
import { AuthProvider, GameState, Language } from '../types/game';
import { SUPPORTED_LANGUAGES, formatLocaleDate, t } from '../utils/i18n';
import { TactileButton, WoodModal } from './ChunkyUI';
import { VipAvatar } from './VipFrames';
import { AvatarPicker } from './AvatarPicker';
import { Bell, FileText, Globe, Link2, RotateCcw, ShieldCheck, Volume2 } from 'lucide-react';

interface SettingsModalProps {
  state: GameState;
  onClose: () => void;
  onSetLanguage: (lang: Language) => void;
  onSetVolumes: (sfxVol: number, musicVol: number, soundEnabled: boolean) => void;
  onToggleNotifications: () => void;
  onLinkAccount: (provider: AuthProvider) => void;
  onLogout: () => void;
  onRestorePurchases: () => void;
  onSwitchMode: (testMode: boolean) => void;
  onSimulateOffline8h: () => void;
  onResetSave: () => void;
  onReplayTutorial: () => void;
  onSetAvatarPreset: (avatarId: string) => void;
  onSetAvatarImage: (dataUrl: string) => void;
  onAvatarError: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  state,
  onClose,
  onSetLanguage,
  onSetVolumes,
  onToggleNotifications,
  onLinkAccount,
  onLogout,
  onRestorePurchases,
  onSwitchMode,
  onSimulateOffline8h,
  onResetSave,
  onReplayTutorial,
  onSetAvatarPreset,
  onSetAvatarImage,
  onAvatarError,
}) => {
  const [showLegal, setShowLegal] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'mode-career' | 'mode-test' | 'reset' | null>(null);
  const lang = state.language;

  const runConfirmed = () => {
    if (confirmAction === 'mode-career') onSwitchMode(false);
    else if (confirmAction === 'mode-test') onSwitchMode(true);
    else if (confirmAction === 'reset') onResetSave();
    setConfirmAction(null);
  };

  return (
    <WoodModal title={t(lang, 'settingsTitle')} onClose={onClose} maxWidth="max-w-lg" lang={lang}>
      <div className="space-y-3.5">
        {/* Account & Cloud Save */}
        <div className="card-gold-glow p-3 space-y-2">
          <div className="font-display font-extrabold text-[28px] text-[#FFD23F]">{t(lang, 'settings_account')}</div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={56} />
              <div className="min-w-0">
                <div className="font-display font-extrabold text-[28px] text-[#FFD23F] leading-tight">
                  {state.account.managerName} · {state.account.provider === 'guest' ? t(lang, 'guestLabel') : state.account.provider.toUpperCase()}
                  {state.vipLevel > 0 && <span className="text-[#C4B5FD]"> · VIP {state.vipLevel}</span>}
                </div>
                <div className="text-[22px] text-[#34D399] font-bold">
                  {t(lang, 'cloudSyncWord')}: {state.account.cloudStatus === 'saved' ? t(lang, 'savedStatus') : t(lang, 'syncingStatus')} ({formatLocaleDate(state.account.lastSyncAt, lang)})
                </div>
              </div>
            </div>
            <TactileButton variant="gray" onClick={onLogout} className="!px-2.5 !py-1 text-[20px]">
              {t(lang, 'switchBtn')}
            </TactileButton>
          </div>
          <AvatarPicker
            lang={lang}
            avatarId={state.account.avatarId}
            avatarImage={state.account.avatarImage}
            frameLevel={state.vipFrameId}
            onPickPreset={onSetAvatarPreset}
            onPickImage={onSetAvatarImage}
            onError={onAvatarError}
          />
          {state.account.provider === 'guest' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#3B2161]">
              <span className="text-[22px] text-[#FB7185] font-bold flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5" /> {t(lang, 'settings_link_account')}:
              </span>
              <div className="flex gap-1.5">
                <TactileButton variant="blue" onClick={() => onLinkAccount('google')} className="!px-2 !py-0.5 text-[20px]">
                  GOOGLE
                </TactileButton>
                <TactileButton variant="gray" onClick={() => onLinkAccount('apple')} className="!px-2 !py-0.5 text-[20px]">
                  APPLE
                </TactileButton>
              </div>
            </div>
          )}
        </div>

        {/* 9 Languages Selector */}
        <div className="card-plum p-3 space-y-2">
          <div className="font-display font-extrabold text-[28px] text-[#FFD23F] flex items-center gap-1.5">
            <Globe className="w-4 h-4" />
            {t(lang, 'languageLabel')} (9)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {SUPPORTED_LANGUAGES.map((opt) => (
              <button
                key={opt.code}
                onClick={() => onSetLanguage(opt.code)}
                className={`px-2 py-2 min-h-11 border border-[#09040F] font-display font-extrabold text-[24px] leading-tight flex flex-wrap items-center justify-center gap-1 text-center cursor-pointer ${
                  lang === opt.code ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#12081F] text-[#E9D5FF]'
                }`}
              >
                <span>{opt.flag}</span>
                <span className="break-words leading-tight">{opt.nativeName}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Audio & Notifications */}
        <div className="card-plum p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-display font-extrabold text-[28px] text-[#FFD23F] flex items-center gap-1.5">
              <Volume2 className="w-4 h-4" /> {t(lang, 'audioControls')}
            </span>
            <TactileButton
              variant={state.soundEnabled ? 'green' : 'gray'}
              onClick={() => onSetVolumes(state.sfxVolume, state.musicVolume, !state.soundEnabled)}
              className="!px-3 !py-0.5 text-[24px]"
            >
              {state.soundEnabled ? t(lang, 'enabledLabel') : t(lang, 'mutedLabel')}
            </TactileButton>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[24px]">
            <label className="space-y-1">
              <span className="text-[#B8A6D9] font-bold flex flex-wrap justify-between gap-1 leading-tight">
                <span>{t(lang, 'soundLabel')}</span>
                <span>{state.sfxVolume}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={state.sfxVolume}
                onChange={(e) => onSetVolumes(Number(e.target.value), state.musicVolume, state.soundEnabled)}
                className="w-full accent-[#FFB703]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#B8A6D9] font-bold flex flex-wrap justify-between gap-1 leading-tight">
                <span>{t(lang, 'musicLabel')}</span>
                <span>{state.musicVolume}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={state.musicVolume}
                onChange={(e) => onSetVolumes(state.sfxVolume, Number(e.target.value), state.soundEnabled)}
                className="w-full accent-[#1CCAD8]"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#3B2161]">
            <span className="text-[24px] font-bold text-[#E9D5FF] flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-[#FFB703]" /> {t(lang, 'notificationsLabel')}
            </span>
            <TactileButton
              variant={state.notificationsEnabled ? 'green' : 'gray'}
              onClick={onToggleNotifications}
              className="!px-3 !py-0.5 text-[24px]"
            >
              {state.notificationsEnabled ? t(lang, 'onLabel') : t(lang, 'offLabel')}
            </TactileButton>
          </div>
        </div>

        {/* Career vs Optional Test Mode (OFF by default) */}
        <div className="card-plum p-3 space-y-2">
          <div className="font-display font-extrabold text-[28px] text-[#FFD23F]">{t(lang, 'modeLabel')}</div>
          <p className="text-[24px] text-[#B8A6D9]">
            {state.testMode ? t(lang, 'testModeDesc') : t(lang, 'careerModeDesc')}
          </p>
          <div className="flex gap-2">
            <TactileButton
              variant={!state.testMode ? 'green' : 'gray'}
              onClick={() => setConfirmAction('mode-career')}
              className="flex-1 text-[24px]"
            >
              {t(lang, 'freshCareerBtn')}
            </TactileButton>
            <TactileButton
              variant={state.testMode ? 'gold' : 'gray'}
              onClick={() => setConfirmAction('mode-test')}
              className="flex-1 text-[24px]"
            >
              {t(lang, 'sandboxTestBtn')}
            </TactileButton>
          </div>
          {confirmAction && confirmAction !== 'reset' && (
            <div className="bg-[#12081F] border-2 border-[#D92B2B] p-2 space-y-2">
              <p className="text-[22px] font-bold text-[#FB7185]">{t(lang, 'confirmModeSwitch')}</p>
              <div className="flex gap-2">
                <TactileButton variant="gray" onClick={() => setConfirmAction(null)} className="flex-1 text-[22px]">
                  {t(lang, 'cancelLabel')}
                </TactileButton>
                <TactileButton variant="red" onClick={runConfirmed} className="flex-1 text-[22px]">
                  {t(lang, 'confirmLabel')}
                </TactileButton>
              </div>
            </div>
          )}
        </div>

        {/* Billing Restore, Legal, & Save Utilities */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <TactileButton variant="blue" onClick={onRestorePurchases} className="text-[24px]">
            <span className="flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> {t(lang, 'settings_restore')}
            </span>
          </TactileButton>
          <TactileButton variant="gray" onClick={() => setShowLegal((v) => !v)} className="text-[24px]">
            <span className="flex items-center justify-center gap-1">
              <FileText className="w-3.5 h-3.5" /> {t(lang, 'settings_privacy')}
            </span>
          </TactileButton>
          <TactileButton variant="gray" onClick={() => setShowLegal((v) => !v)} className="text-[24px]">
            <span className="flex items-center justify-center gap-1">
              <FileText className="w-3.5 h-3.5" /> {t(lang, 'settings_terms')}
            </span>
          </TactileButton>
          <TactileButton variant="blue" onClick={onSimulateOffline8h} className="text-[24px]">
            {t(lang, 'simulateOffline')}
          </TactileButton>
          <TactileButton variant="gold" onClick={onReplayTutorial} className="text-[24px]">
            👩‍💼 {t(lang, 'settings_tutorial')}
          </TactileButton>
          <TactileButton variant="red" onClick={() => setConfirmAction('reset')} className="text-[24px]">
            <span className="flex items-center justify-center gap-1">
              <RotateCcw className="w-3.5 h-3.5" /> {t(lang, 'resetSave')}
            </span>
          </TactileButton>
        </div>

        {confirmAction === 'reset' && (
          <div className="bg-[#12081F] border-2 border-[#D92B2B] p-2 space-y-2">
            <p className="text-[22px] font-bold text-[#FB7185]">{t(lang, 'confirmResetSave')}</p>
            <div className="flex gap-2">
              <TactileButton variant="gray" onClick={() => setConfirmAction(null)} className="flex-1 text-[22px]">
                {t(lang, 'cancelLabel')}
              </TactileButton>
              <TactileButton variant="red" onClick={runConfirmed} className="flex-1 text-[22px]">
                {t(lang, 'confirmLabel')}
              </TactileButton>
            </div>
          </div>
        )}

        {showLegal && (
          <div className="bg-[#12081F] border border-[#09040F] p-3 text-[22px] text-[#B8A6D9] space-y-1">
            <div className="font-display font-extrabold text-[#FFD23F]">{t(lang, 'privacyTitle')}</div>
            <p>{t(lang, 'privacyBody')}</p>
          </div>
        )}
      </div>
    </WoodModal>
  );
};
