import React, { useEffect, useState } from 'react';
import { AuthProvider, GameState, Language } from '../types/game';
import {
  SUPPORTED_LANGUAGES,
  t,
} from '../utils/i18n';
import { SegmentedBar, SkullCoinIcon, TactileButton } from './ChunkyUI';
import { AvatarPicker } from './AvatarPicker';
import { Check, Cloud, Globe, Settings, ShieldAlert, UserCheck } from 'lucide-react';
import { sfx } from '../utils/sound';

interface EntryFlowProps {
  state: GameState;
  onSelectLanguage: (lang: Language) => void;
  onFinishLogin: (provider: AuthProvider, managerName: string, avatarId: string, avatarImage?: string) => void;
  onFinishIntro: () => void;
  onOpenSettings: () => void;
  onReadyToPlay: () => void;
}

const AVATARS = ['🦁', '🦇', '🦊', '🐉', '🦉', '🐺'];

export const EntryFlow: React.FC<EntryFlowProps> = ({
  state,
  onSelectLanguage,
  onFinishLogin,
  onFinishIntro,
  onOpenSettings,
  onReadyToPlay,
}) => {
  const [step, setStep] = useState<'lang' | 'splash' | 'title' | 'login' | 'setup' | 'intro'>(() => {
    if (!state.languageChosen) return 'lang';
    return 'splash';
  });
  const [splashPct, setSplashPct] = useState(12);
  const [tipIdx] = useState(() => Math.floor(Math.random() * 4));
  const [selectedProvider, setSelectedProvider] = useState<AuthProvider>('guest');
  const [guestWarnOpen, setGuestWarnOpen] = useState(false);
  const [managerName, setManagerName] = useState(state.account.managerName || 'Boss');
  const [avatarId, setAvatarId] = useState(state.account.avatarId || AVATARS[0]);
  const [avatarImage, setAvatarImage] = useState<string | undefined>(state.account.avatarImage);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [introSlide, setIntroSlide] = useState(0);

  const lang = state.language;
  const splashTips = [
    t(lang, 'tip0'),
    t(lang, 'tip1'),
    t(lang, 'tip2'),
    t(lang, 'tip3'),
  ];

  useEffect(() => {
    if (step !== 'splash') return;
    const timer = setInterval(() => {
      setSplashPct((p) => {
        if (p >= 100) {
          clearInterval(timer);
          setStep('title');
          return 100;
        }
        return p + 22;
      });
    }, 180);
    return () => clearInterval(timer);
  }, [step]);

  const handlePlayPress = () => {
    sfx.click();
    if (!state.account.loggedIn) {
      setStep('login');
      return;
    }
    if (!state.introSeen) {
      setStep('intro');
      return;
    }
    onReadyToPlay();
  };

  if (step === 'lang') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-[#090410] via-[#1B0E2E] to-[#0D0617] p-4">
        <div className="w-full max-w-2xl max-h-[96dvh] overflow-y-auto parchment-scroll panel-angular p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-center gap-2 text-[#FFD23F]">
            <Globe className="w-6 h-6" />
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-stroke-dark">
              {t(lang, 'chooseLangTitle')}
            </h1>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {SUPPORTED_LANGUAGES.map((opt) => {
              const active = opt.code === state.language;
              return (
                <button
                  key={opt.code}
                  onClick={() => {
                    sfx.click();
                    onSelectLanguage(opt.code);
                    setStep('splash');
                  }}
                  className={`p-2 flex flex-col items-center gap-0.5 cursor-pointer btn-3d border-[2.5px] ${
                    active ? 'card-gold-glow' : 'card-plum hover:brightness-115'
                  }`}
                >
                  <span className="text-xl leading-none">{opt.flag}</span>
                  <span className="font-display font-extrabold text-[20px] text-[#F4ECFF] text-center break-words leading-tight">
                    {opt.nativeName}
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-[#FFD23F]" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (step === 'splash') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#090410] via-[#22103A] to-[#0D0617] p-4 sm:p-6 text-center overflow-y-auto">
        <div className="max-w-md w-full space-y-5 my-auto">
          <div className="flex flex-col items-center gap-2">
            <SkullCoinIcon className="w-16 h-16" />
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-[#FFD23F] text-stroke-dark tracking-wider">
              {t(lang, 'gameTitle')}
            </h1>
            <p className="text-[24px] font-display font-extrabold text-[#1CCAD8] tracking-normal break-words leading-tight">
              {t(lang, 'taglineSub')}
            </p>
          </div>
          <div className="space-y-2">
            <SegmentedBar percent={splashPct} segments={10} heightClass="h-4" />
            <div className="text-[24px] font-display font-extrabold text-[#E9D5FF]">
              {t(lang, 'loadingRooms')} {Math.min(100, splashPct)}%
            </div>
          </div>
          <div className="card-plum p-3 text-[21px] text-[#FFE89E] font-semibold">
            {t(lang, 'tipLabel')}: {splashTips[tipIdx]}
          </div>
        </div>
      </div>
    );
  }

  if (step === 'title') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-b from-[#090410] via-[#2A1546] to-[#0F081A] p-4 sm:p-5 overflow-y-auto">
        {/* Top Account & Settings Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="card-plum px-3 py-2 flex flex-wrap items-center gap-2 text-[21px] leading-tight">
            {state.account.avatarImage ? (
              <img src={state.account.avatarImage} alt="" className="w-8 h-8 rounded-full object-cover border-2 border-[#09040F]" />
            ) : (
              <span>{state.account.avatarId}</span>
            )}
            <span className="font-display font-extrabold text-[#FFD23F]">
              {state.account.loggedIn ? state.account.managerName : t(lang, 'notSignedIn')}
            </span>
            <Cloud className="w-3.5 h-3.5 text-[#34D399]" />
            <span className="text-[#34D399] font-bold">
              {state.account.cloudStatus === 'saved' ? t(lang, 'savedStatus') : t(lang, 'syncingStatus')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setStep('lang')}
              className="px-3 py-1.5 card-plum font-display font-extrabold text-[24px] text-[#E9D5FF] cursor-pointer hover:brightness-120"
            >
              {SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.flag} {lang.toUpperCase()}
            </button>
            <button
              onClick={onOpenSettings}
              className="p-2 card-plum text-[#FFD23F] cursor-pointer hover:brightness-120"
              aria-label={t(lang, 'settings')}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Game Emblem */}
        <div className="flex flex-col items-center text-center space-y-5 my-auto">
          <div className="card-gold-glow px-5 py-5 sm:px-8 sm:py-6 max-w-lg w-full space-y-3">
            <div className="flex items-center justify-center gap-3">
              <SkullCoinIcon className="w-12 h-12" />
              <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-[#FFD23F] text-stroke-dark">
                {t(lang, 'gameTitle')}
              </h1>
            </div>
            <p className="text-[25px] text-[#E9D5FF] font-semibold">
              {t(lang, 'heroSummaryLine')}
            </p>
            <div className="pt-2">
              <TactileButton
                variant="green"
                onClick={handlePlayPress}
                className="w-full py-3.5 text-2xl tracking-wider"
              >
                {state.account.loggedIn && state.introSeen
                  ? t(lang, 'continueGame')
                  : t(lang, 'play')}
              </TactileButton>
            </div>
          </div>
        </div>

        <div className="text-center text-[19px] text-[#94A3B8] font-bold leading-tight break-words">
          {t(lang, 'footerMotto')}
        </div>
      </div>
    );
  }

  if (step === 'login') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090410]/95 p-4">
        <div className="w-full max-w-md max-h-[94dvh] overflow-y-auto parchment-scroll panel-angular p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#FFD23F]">
            <UserCheck className="w-6 h-6" />
            <h2 className="font-display font-extrabold text-2xl text-stroke-dark">
              {t(lang, 'loginTitle')}
            </h2>
          </div>

          <div className="space-y-2.5">
            {(
              [
                { id: 'google' as AuthProvider, label: t(lang, 'signInGoogle'), variant: 'blue' as const },
                { id: 'apple' as AuthProvider, label: t(lang, 'signInApple'), variant: 'gray' as const },
                { id: 'facebook' as AuthProvider, label: t(lang, 'signInFacebook'), variant: 'blue' as const },
              ]
            ).map((p) => (
              <TactileButton
                key={p.id}
                variant={p.variant}
                onClick={() => {
                  setSelectedProvider(p.id);
                  setStep('setup');
                }}
                className="w-full py-2.5 text-[28px]"
              >
                {p.label}
              </TactileButton>
            ))}

            <TactileButton
              variant="gold"
              onClick={() => setGuestWarnOpen(true)}
              className="w-full py-2.5 text-[28px]"
            >
              {t(lang, 'guestBtn')}
            </TactileButton>
          </div>

          {guestWarnOpen && (
            <div className="card-plum border-[#D92B2B] p-3 space-y-2">
              <div className="flex items-center gap-2 text-[#FB7185] font-display font-extrabold text-[24px]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{t(lang, 'guestWarning')}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <TactileButton
                  variant="gray"
                  onClick={() => setGuestWarnOpen(false)}
                  className="flex-1 text-[21px]"
                >
                  {t(lang, 'backBtn')}
                </TactileButton>
                <TactileButton
                  variant="green"
                  onClick={() => {
                    setSelectedProvider('guest');
                    setStep('setup');
                  }}
                  className="flex-1 text-[21px]"
                >
                  {t(lang, 'continueGuestBtn')}
                </TactileButton>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (step === 'setup') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090410]/95 p-4">
        <div className="w-full max-w-md max-h-[94dvh] overflow-y-auto parchment-scroll panel-angular p-3 sm:p-4 space-y-2.5">
          <h2 className="font-display font-extrabold text-2xl text-[#FFD23F] text-stroke-dark">
            {t(lang, 'managerSetupTitle')}
          </h2>

          <div className="space-y-2">
            <label className="text-[24px] font-display font-extrabold text-[#B8A6D9]">
              {t(lang, 'managerNameLabel')}
            </label>
            <input
              type="text"
              maxLength={18}
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              className="w-full px-3 py-1.5 bg-[#0C0514] border-[2.5px] border-[#09040F] text-[#FFD23F] font-display font-extrabold text-[28px] outline-none focus:border-[#FFB703]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-[24px] font-display font-extrabold text-[#B8A6D9]">
              {t(lang, 'avatarEmblem')}
            </div>
            <AvatarPicker
              lang={lang}
              avatarId={avatarId}
              avatarImage={avatarImage}
              frameLevel={state.vipFrameId}
              onPickPreset={(a) => {
                setAvatarId(a);
                setAvatarImage(undefined);
              }}
              onPickImage={(dataUrl) => setAvatarImage(dataUrl)}
              onError={(msg) => setAvatarError(msg)}
            />
            {avatarError && <div className="text-[18px] text-[#FB7185] font-bold">{avatarError}</div>}
          </div>

          <TactileButton
            variant="green"
            onClick={() => {
              onFinishLogin(selectedProvider, managerName.trim() || 'Manager', avatarId, avatarImage);
              if (!state.introSeen) setStep('intro');
              else onReadyToPlay();
            }}
            className="w-full py-2 text-[28px] sticky bottom-0"
          >
            {t(lang, 'startCareerBtn')}
          </TactileButton>
        </div>
      </div>
    );
  }

  // Narrative 3-Card Intro (fully localized)
  const SLIDES = [
    {
      title: t(lang, 'introTitle1'),
      body: t(lang, 'introBody1'),
      badge: '1 / 3',
    },
    {
      title: t(lang, 'introTitle2'),
      body: t(lang, 'introBody2'),
      badge: '2 / 3',
    },
    {
      title: t(lang, 'introTitle3'),
      body: t(lang, 'introBody3'),
      badge: '3 / 3',
    },
  ];
  const slide = SLIDES[introSlide];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090410]/95 p-4">
      <div className="w-full max-w-md max-h-[94dvh] overflow-y-auto parchment-scroll panel-angular p-4 sm:p-5 space-y-4 text-center">
        <div className="text-[24px] font-display font-extrabold text-[#1CCAD8]">{slide.badge}</div>
        <h2 className="font-display font-extrabold text-2xl text-[#FFD23F] text-stroke-dark">
          {slide.title}
        </h2>
        <p className="text-[25px] text-[#E9D5FF] leading-relaxed">{slide.body}</p>
        <div className="flex flex-wrap gap-2 pt-2">
          <TactileButton
            variant="gray"
            onClick={() => {
              onFinishIntro();
              onReadyToPlay();
            }}
            className="px-4 text-[21px]"
          >
            {t(lang, 'skipBtn')}
          </TactileButton>
          <TactileButton
            variant="green"
            onClick={() => {
              if (introSlide < SLIDES.length - 1) {
                setIntroSlide((s) => s + 1);
              } else {
                onFinishIntro();
                onReadyToPlay();
              }
            }}
            className="flex-1 text-[28px]"
          >
            {introSlide < SLIDES.length - 1 ? t(lang, 'nextBtn') : t(lang, 'startCareerBtn')}
          </TactileButton>
        </div>
      </div>
    </div>
  );
};
