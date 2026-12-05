import React, { useState } from 'react';
import { AuthProvider, GameState, Language } from '../types/game';
import { SUPPORTED_LANGUAGES, formatLocaleDate, t } from '../utils/i18n';
import { TactileButton, WoodModal } from './ChunkyUI';
import { VipAvatar } from './VipFrames';
import { AvatarPicker } from './AvatarPicker';
import { sfx } from '../utils/sound';
import { Bell, FileText, Globe, Image, Link2, RotateCcw, ShieldCheck, Sliders, User, Volume2 } from 'lucide-react';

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

type SettingsTab = 'account' | 'audio' | 'language' | 'system';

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
  const [tab, setTab] = useState<SettingsTab>('account');
  const [subPanel, setSubPanel] = useState<'avatar' | 'legal' | null>(null);
  const [confirmAction, setConfirmAction] = useState<'mode-career' | 'mode-test' | 'reset' | null>(null);
  const lang = state.language;
  const vi = lang === 'vi';

  const runConfirmed = () => {
    if (confirmAction === 'mode-career') onSwitchMode(false);
    else if (confirmAction === 'mode-test') onSwitchMode(true);
    else if (confirmAction === 'reset') onResetSave();
    setConfirmAction(null);
  };

  const tabItems: { id: SettingsTab; icon: React.ReactNode; label: string }[] = [
    { id: 'account', icon: <User className="w-3.5 h-3.5" />, label: t(lang, 'settings_account') },
    { id: 'audio', icon: <Volume2 className="w-3.5 h-3.5" />, label: t(lang, 'audioControls') },
    { id: 'language', icon: <Globe className="w-3.5 h-3.5" />, label: t(lang, 'languageLabel') },
    { id: 'system', icon: <Sliders className="w-3.5 h-3.5" />, label: t(lang, 'modeLabel') },
  ];

  return (
    <WoodModal title={t(lang, 'settingsTitle')} onClose={onClose} maxWidth="max-w-xl" lang={lang}>
      <div className="space-y-2.5">
        {/* Top Sub-Panel Navigation */}
        <div className="grid grid-cols-4 gap-1.5">
          {tabItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                sfx.click();
                setTab(item.id);
              }}
              className={`px-2 py-1.5 border-2 border-[#09040F] rounded-[8px] font-display font-extrabold text-[12px] sm:text-[13px] flex items-center justify-center gap-1 cursor-pointer btn-3d ${
                tab === item.id
                  ? 'bg-gradient-to-b from-[#FFB703] to-[#D97706] text-[#09040F]'
                  : 'bg-[#28173F] text-[#E9D5FF] hover:brightness-115'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>

        {/* Tab 1: Account & Avatar Button */}
        {tab === 'account' && (
          <div className="card-gold-glow p-2.5 sm:p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={48} />
                <div className="min-w-0">
                  <div className="font-display font-extrabold text-[15px] sm:text-[16px] text-[#FFD23F] leading-tight truncate">
                    {state.account.managerName} · {state.account.provider === 'guest' ? t(lang, 'guestLabel') : state.account.provider}
                    {state.vipLevel > 0 && <span className="text-[#C4B5FD]"> · VIP {state.vipLevel}</span>}
                  </div>
                  <div className="text-[12px] text-[#34D399] font-semibold">
                    {t(lang, 'cloudSyncWord')}: {state.account.cloudStatus === 'saved' ? t(lang, 'savedStatus') : t(lang, 'syncingStatus')} ({formatLocaleDate(state.account.lastSyncAt, lang)})
                  </div>
                </div>
              </div>
              <TactileButton variant="gray" onClick={onLogout} className="!px-2.5 !py-1 !min-h-[32px] text-[12px]">
                {t(lang, 'switchBtn')}
              </TactileButton>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[#4C2673]/60">
              <TactileButton variant="blue" onClick={() => setSubPanel('avatar')} className="!py-1.5 text-[13px]">
                <Image className="w-3.5 h-3.5" /> {t(lang, 'avatarEmblem')}
              </TactileButton>
              <TactileButton variant="gold" onClick={onReplayTutorial} className="!py-1.5 text-[13px]">
                👩‍💼 {t(lang, 'settings_tutorial')}
              </TactileButton>
            </div>

            {state.account.provider === 'guest' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#3B2161]">
                <span className="text-[12px] text-[#FB7185] font-bold flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5" /> {t(lang, 'settings_link_account')}:
                </span>
                <div className="flex gap-1.5">
                  <TactileButton variant="blue" onClick={() => onLinkAccount('google')} className="!px-2.5 !py-1 !min-h-[30px] text-[12px]">
                    Google
                  </TactileButton>
                  <TactileButton variant="gray" onClick={() => onLinkAccount('apple')} className="!px-2.5 !py-1 !min-h-[30px] text-[12px]">
                    Apple
                  </TactileButton>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Audio & Notifications */}
        {tab === 'audio' && (
          <div className="card-plum p-2.5 sm:p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-extrabold text-[14px] text-[#FFD23F] flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" /> {t(lang, 'audioControls')}
              </span>
              <TactileButton
                variant={state.soundEnabled ? 'green' : 'gray'}
                onClick={() => onSetVolumes(state.sfxVolume, state.musicVolume, !state.soundEnabled)}
                className="!px-3 !py-1 !min-h-[32px] text-[13px]"
              >
                {state.soundEnabled ? t(lang, 'enabledLabel') : t(lang, 'mutedLabel')}
              </TactileButton>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
              <label className="bg-[#12081F] border border-[#09040F] rounded-[8px] p-2 space-y-1">
                <span className="text-[#B8A6D9] font-bold flex justify-between gap-1">
                  <span>{t(lang, 'soundLabel')}</span>
                  <span className="text-[#FFD23F] tabular-nums">{state.sfxVolume}%</span>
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
              <label className="bg-[#12081F] border border-[#09040F] rounded-[8px] p-2 space-y-1">
                <span className="text-[#B8A6D9] font-bold flex justify-between gap-1">
                  <span>{t(lang, 'musicLabel')}</span>
                  <span className="text-[#1CCAD8] tabular-nums">{state.musicVolume}%</span>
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
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#3B2161]">
              <span className="text-[13px] font-bold text-[#E9D5FF] flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#FFB703]" /> {t(lang, 'notificationsLabel')}
              </span>
              <TactileButton
                variant={state.notificationsEnabled ? 'green' : 'gray'}
                onClick={onToggleNotifications}
                className="!px-3 !py-1 !min-h-[32px] text-[13px]"
              >
                {state.notificationsEnabled ? t(lang, 'onLabel') : t(lang, 'offLabel')}
              </TactileButton>
            </div>
          </div>
        )}

        {/* Tab 3: 9 Languages Grid */}
        {tab === 'language' && (
          <div className="card-plum p-2.5 sm:p-3 space-y-2">
            <div className="font-display font-extrabold text-[14px] text-[#FFD23F] flex items-center gap-1.5">
              <Globe className="w-4 h-4" />
              {t(lang, 'languageLabel')} (9)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {SUPPORTED_LANGUAGES.map((opt) => (
                <button
                  key={opt.code}
                  onClick={() => {
                    sfx.click();
                    onSetLanguage(opt.code);
                  }}
                  className={`px-2 py-2 min-h-[38px] border border-[#09040F] rounded-[8px] font-display font-extrabold text-[13px] leading-tight flex items-center justify-center gap-1.5 text-center cursor-pointer btn-3d ${
                    lang === opt.code ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#12081F] text-[#E9D5FF]'
                  }`}
                >
                  <span>{opt.flag}</span>
                  <span className="truncate">{opt.nativeName}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Mode, Utilities & Legal Sub-Panel */}
        {tab === 'system' && (
          <div className="space-y-2">
            <div className="card-plum p-2.5 space-y-1.5">
              <div className="font-display font-extrabold text-[14px] text-[#FFD23F]">{t(lang, 'modeLabel')}</div>
              <p className="text-[12px] text-[#B8A6D9] leading-snug">
                {state.testMode ? t(lang, 'testModeDesc') : t(lang, 'careerModeDesc')}
              </p>
              <div className="flex gap-2">
                <TactileButton
                  variant={!state.testMode ? 'green' : 'gray'}
                  onClick={() => setConfirmAction('mode-career')}
                  className="flex-1 text-[13px]"
                >
                  {t(lang, 'freshCareerBtn')}
                </TactileButton>
                <TactileButton
                  variant={state.testMode ? 'gold' : 'gray'}
                  onClick={() => setConfirmAction('mode-test')}
                  className="flex-1 text-[13px]"
                >
                  {t(lang, 'sandboxTestBtn')}
                </TactileButton>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <TactileButton variant="blue" onClick={onRestorePurchases} className="text-[12px] !px-2">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" /> {t(lang, 'settings_restore')}
              </TactileButton>
              <TactileButton variant="blue" onClick={onSimulateOffline8h} className="text-[12px] !px-2">
                {t(lang, 'simulateOffline')}
              </TactileButton>
              <TactileButton variant="gray" onClick={() => setSubPanel('legal')} className="text-[12px] !px-2">
                <FileText className="w-3.5 h-3.5 shrink-0" /> {vi ? 'Pháp lý' : 'Legal'}
              </TactileButton>
              <TactileButton variant="red" onClick={() => setConfirmAction('reset')} className="text-[12px] !px-2">
                <RotateCcw className="w-3.5 h-3.5 shrink-0" /> {t(lang, 'resetSave')}
              </TactileButton>
            </div>
          </div>
        )}
      </div>

      {/* Sub-Panel: Avatar Picker */}
      {subPanel === 'avatar' && (
        <WoodModal title={t(lang, 'avatarEmblem')} onClose={() => setSubPanel(null)} maxWidth="max-w-md" lang={lang}>
          <AvatarPicker
            lang={lang}
            avatarId={state.account.avatarId}
            avatarImage={state.account.avatarImage}
            frameLevel={state.vipFrameId}
            onPickPreset={onSetAvatarPreset}
            onPickImage={onSetAvatarImage}
            onError={onAvatarError}
          />
        </WoodModal>
      )}

      {/* Sub-Panel: Legal / Privacy & Terms */}
      {subPanel === 'legal' && (
        <WoodModal title={`${t(lang, 'settings_privacy')} & ${t(lang, 'settings_terms')}`} onClose={() => setSubPanel(null)} maxWidth="max-w-md" lang={lang}>
          <div className="space-y-2 text-[13px] text-[#E9D5FF]">
            <div className="font-display font-extrabold text-[15px] text-[#FFD23F]">{t(lang, 'privacyTitle')}</div>
            <p className="text-[#B8A6D9] leading-relaxed">{t(lang, 'privacyBody')}</p>
          </div>
        </WoodModal>
      )}

      {/* Sub-Panel: Confirmation */}
      {confirmAction && (
        <WoodModal title={t(lang, 'confirmLabel')} onClose={() => setConfirmAction(null)} maxWidth="max-w-sm" lang={lang}>
          <div className="space-y-3">
            <p className="text-[13px] font-bold text-[#FB7185] leading-snug">
              {confirmAction === 'reset' ? t(lang, 'confirmResetSave') : t(lang, 'confirmModeSwitch')}
            </p>
            <div className="flex gap-2">
              <TactileButton variant="gray" onClick={() => setConfirmAction(null)} className="flex-1 text-[13px]">
                {t(lang, 'cancelLabel')}
              </TactileButton>
              <TactileButton variant="red" onClick={runConfirmed} className="flex-1 text-[13px]">
                {t(lang, 'confirmLabel')}
              </TactileButton>
            </div>
          </div>
        </WoodModal>
      )}
    </WoodModal>
  );
};
