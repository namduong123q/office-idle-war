import type { EnemyDef, HeroDef, HeroRole, Language, Rarity, RoomId, RoomRole } from '../types/game';

export interface LanguageOption {
  code: Language;
  nativeName: string;
  flag: string;
  locale: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', flag: '🇺🇸', locale: 'en-US' },
  { code: 'vi', nativeName: 'Tiếng Việt', flag: '🇻🇳', locale: 'vi-VN' },
  { code: 'es', nativeName: 'Español', flag: '🇪🇸', locale: 'es-ES' },
  { code: 'pt', nativeName: 'Português', flag: '🇧🇷', locale: 'pt-BR' },
  { code: 'ja', nativeName: '日本語', flag: '🇯🇵', locale: 'ja-JP' },
  { code: 'ko', nativeName: '한국어', flag: '🇰🇷', locale: 'ko-KR' },
  { code: 'zh', nativeName: '中文', flag: '🇨🇳', locale: 'zh-CN' },
  { code: 'de', nativeName: 'Deutsch', flag: '🇩🇪', locale: 'de-DE' },
  { code: 'fr', nativeName: 'Français', flag: '🇫🇷', locale: 'fr-FR' },
];

export function detectDeviceLanguage(): Language {
  try {
    const raw = (navigator.language || 'en').toLowerCase().slice(0, 2);
    const hit = SUPPORTED_LANGUAGES.find((l) => l.code === raw);
    return hit ? hit.code : 'en';
  } catch {
    return 'en';
  }
}

export function formatLocaleNumber(val: number, lang: Language): string {
  const opt = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
  return Math.floor(val).toLocaleString(opt?.locale ?? 'en-US');
}

export function formatLocaleDate(ts: number, lang: Language): string {
  const opt = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
  return new Date(ts).toLocaleDateString(opt?.locale ?? 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export const EN_DICT = {
  gameTitle: 'Office Idle War',
  collect: 'Collect',
  cash: 'Cash',
  gems: 'Gems',
  insurance: 'Insurance',
  level: 'Lv.',
  rooms: 'Rooms',
  heroes: 'Staff',
  adventure: 'Campaign',
  arena: 'Arena',
  shop: 'Shop',
  library: 'Almanac',
  settings: 'Settings',
  prestige: 'Restructure',
  wheel: 'Spin!',
  audits: 'Audits',
  upgrade: 'Upgrade',
  unlockRoom: 'Unlock Next Room',
  needStaffToUnlock: 'Staff current room first',
  lockedRoom: 'Locked Wing',
  assignStaff: 'Assign Staff',
  swapStaff: 'Manage Staff',
  upgradeStaff: 'Level Up',
  upgradeTrap: 'Upgrade Trap',
  moveRoom: 'Assign to Room',
  unassign: 'Bench',
  specialtyMatch: 'Home Room Specialty (+25% Yield & Combat)',
  adventureMap: 'Campaign Map · 30 Stages',
  selectCountry: 'Country Branch',
  stage: 'Stage',
  eliteStage: 'Elite Audit',
  bossStage: 'Branch Boss',
  heroUnlockStage: 'Unlocks Hero',
  prepareBattle: 'Team Select & Placement',
  enemyPreview: 'Incoming Tax Audit Preview',
  slotsUsed: 'Slots',
  tapTilePlace: 'Select staff below, then click glowing tiles to deploy',
  startBattle: 'Start Auto Battle',
  battleInProgress: 'Auto Battle',
  cancelPlacement: 'Cancel',
  shredder: 'Shredder',
  retreat: 'Retreat',
  victory: 'Audit Repelled!',
  defeat: 'Office Audited!',
  retry: 'Try Again',
  backToOffice: 'Home Office',
  newHeroUnlocked: 'New Employee Unlocked!',
  offlineTitle: 'Offline Vault Ready!',
  offlineDesc: 'While you were away, the rooms kept grinding.',
  claim: 'Claim Cash',
  arenaTitle: 'Ranked Arena & Bot Battle',
  findMatch: 'Find Fair Match (±15%)',
  botBattle: 'Bot Battle (XP)',
  matching: 'Scouting fair opponent...',
  shopTitle: 'Guild Shop & Supplies',
  openPack: 'Open Pack',
  libraryTitle: '66-Staff & Tax Almanac',
  settingsTitle: 'Settings & Account',
  languageLabel: 'Language',
  soundLabel: 'SFX Volume',
  musicLabel: 'Music Volume',
  notificationsLabel: 'Audit Alerts',
  modeLabel: 'Game Mode',
  testModeDesc: 'Test Mode ($1B, Lv.100, All 66 Staff & 11 Rooms Open)',
  careerModeDesc: 'Fresh Career ($0, Lv.1, Room #1 Security Open)',
  simulateOffline: 'Simulate 8h Offline',
  resetSave: 'Reset Progress',
  play: 'PLAY',
  continueGame: 'CONTINUE',
  chooseLangTitle: 'Choose Language',
  loginTitle: 'Sign In & Cloud Save',
  guestBtn: 'Play as Guest',
  guestWarning: 'Guest progress is stored only on this device and may be lost if cleared.',
  managerSetupTitle: 'Create Manager Profile',
  managerNameLabel: 'Manager Name',
  startCareerBtn: 'Enter Security Gate',
  tutStep0: 'Step 1/3: Tap Room #1 or Staff Roster to hire Iron Gate ($50)',
  tutStep1: 'Step 2/3: Wait for Security Gate cycle & tap Collect',
  tutStep2: 'Step 3/3: Tap Upgrade on Security Gate to raise room income!',
  restructureTitle: 'Restructure Company',
  restructureDesc: 'Sell all rooms back to Lv.1 to claim permanent Insurance Cash & Guild Relics. Staff, Gems, Keys & Campaign progress stay!',
  confirmRestructure: 'Restructure & Claim',
  wheelTitle: 'Wheel of Motivation',
  spinNow: 'SPIN BOOST!',

  // Shop & Monetization
  tabPacks: 'PACKS',
  tabGems: 'GEMS',
  tabOffers: 'SPECIAL OFFERS',
  tabDeals: 'DAILY DEALS',
  tabPass: 'BATTLE PASS',
  vipLevelLabel: 'VIP LEVEL',
  spentLabel: 'SPENT',
  nextVipLabel: 'NEXT VIP',
  reachVipOne: 'Reach $1.00 for VIP 1 (+5% Room Income & +1 Daily Spin)',
  activePerk: 'Active',
  singlePackTitle: 'Single Hire Pack',
  singlePackDesc: '1 Card → Hero Shards',
  tenPackTitle: '10× Mega Pack',
  tenPackDesc: '10 Cards → Hero Shards · Bonus Discount',
  summoningRecruits: 'SUMMONING GUILD RECRUITS...',
  recruitmentResults: 'RECRUITMENT RESULTS!',
  collectAll: 'COLLECT ALL',
  gachaOddsHeader: 'ODDS: Rare 70% · Epic 22% · Legendary 7%',
  pityHeader: 'PITY: LEGENDARY',
  legendaryGuaranteedIn: 'Legendary guaranteed in',
  cardsLabel: 'cards',
  shardsLabel: 'shards',
  unlockProgressLabel: 'to unlock',
  unlockBtn: 'UNLOCK',
  levelUpBtn: 'LEVEL UP',
  starUpBtn: 'STAR UP',
  maxLevelLabel: 'MAX LEVEL',
  maxStarsLabel: 'MAX STARS',
  eventPackTag: 'SEASON EVENT',
  eventPackTitle: 'Event Pack',
  limitedHeroicLabel: 'Limited Heroic',
  eventRatesLabel: 'Heroic 2% · Legendary 12% · Epic 26% · Rare 60%',
  eventPityLabel: 'Limited Heroic guaranteed in',
  eventMilestoneLabel: 'Season milestones',
  freePackLabel: 'FREE PACK',
  daysLeftLabel: 'days left',
  firstBuyDouble: '2× FIRST BUY',
  starterGuardPack: 'Starter Guard Pack',
  monthlyCard: 'Executive Monthly Card',
  battlePassTitle: 'SEASON 1: TAX REBELLION PASS',
  seasonalMissions: 'SEASONAL MISSIONS (EARN PASS XP)',
  rewardTiers: 'REWARD TIERS',
  inAppCheckoutTitle: 'IN-APP BILLING CHECKOUT (SANDBOX)',
  oneTapBuy: '1-TAP BUY',
  soldOutToday: 'SOLD OUT TODAY',

  // Chest Vault & Gacha
  chestKeysTitle: 'CHEST KEYS (WIN AUDITS & QUESTS FOR KEYS)',
  chestOddsTitle: 'CHEST DROP RATES & GACHA PITY',
  chestOddsDesc: 'Wooden: Rare 92%, Epic 8% | Metallic: Rare 70%, Epic 25%, Legendary 5% | Golden: Epic 60%, Legendary 40% | Super: Legendary 100% (×2 shards). Hero drops yield shards. Pity guarantees Legendary at 50 pulls. Heroic heroes come only from the seasonal Event Pack.',
  openBtn: 'OPEN',
  keysCount: 'KEYS',

  // Canvas floating & trap calls
  trapLabel: 'TRAP LV.',
  tapToUnlock: 'TAP TO UNLOCK NEXT ROOM',
  lockedWing: 'LOCKED WING',
  stunFloat: 'STUN!',
  burnFloat: 'BURN!',
  trapFloat: 'TRAP',
  sacrificeFloat: 'SACRIFICE',
  skillFloat: 'SKILL',
  collectedFloat: 'COLLECTED!',
  emergencyShredder: 'EMERGENCY PAPER SHREDDER!',
  bossPhase2: 'BOSS PHASE 2...',
  bossPhase3: 'BOSS PHASE 3...',
  shieldFloat: 'SHIELD!',

  // 11 Room Names
  room_security: 'Security Gate',
  room_reception: 'Reception',
  room_admin: 'Clerical & Admin',
  room_accounting: 'Accounting',
  room_hr: 'Human Resources',
  room_sales: 'Sales Pit',
  room_it: 'IT & Engineering',
  room_marketing: 'Marketing Studio',
  room_meeting: 'War Room',
  room_vice_director: 'Vice Director',
  room_director: 'Director Sanctum',
} as const;

export type I18nKey = keyof typeof EN_DICT;

const DICTS: Record<Language, Record<I18nKey, string>> = {
  en: EN_DICT,
  vi: {
    gameTitle: 'Văn Phòng Idle War',
    collect: 'Thu tiền',
    cash: 'Tiền mặt',
    gems: 'Gems',
    insurance: 'Bảo hiểm',
    level: 'Cấp',
    rooms: 'Phòng',
    heroes: 'Nhân Sự',
    adventure: 'Chiến Dịch',
    arena: 'Đấu Trường',
    shop: 'Cửa Hàng',
    library: 'Thư Viện',
    settings: 'Cài Đặt',
    prestige: 'Tái Cấu Trúc',
    wheel: 'Vòng Quay!',
    audits: 'Thanh Tra',
    upgrade: 'Nâng Cấp',
    unlockRoom: 'Mở Phòng Tiếp Theo',
    needStaffToUnlock: 'Cần có nhân viên ở phòng hiện tại',
    lockedRoom: 'Khu Đang Khóa',
    assignStaff: 'Xếp Nhân Viên',
    swapStaff: 'Quản Lý Nhân Sự',
    upgradeStaff: 'Thăng Cấp',
    upgradeTrap: 'Nâng Cấp Bẫy',
    moveRoom: 'Đưa Vào Phòng',
    unassign: 'Cho Nghỉ',
    specialtyMatch: 'Đúng Phòng Sở Trường (+25% Tiền & Chiến Đấu)',
    adventureMap: 'Bản Đồ Chiến Dịch · 30 Màn',
    selectCountry: 'Chi Nhánh Quốc Gia',
    stage: 'Vòng',
    eliteStage: 'Tinh Anh',
    bossStage: 'Trùm Nước',
    heroUnlockStage: 'Mở Nhân Vật',
    prepareBattle: 'Chọn Đội & Sắp Chỗ',
    enemyPreview: 'Đội Hình Thanh Tra Thuế',
    slotsUsed: 'Vị trí',
    tapTilePlace: 'Chọn nhân viên bên dưới rồi bấm ô sáng để đặt quân',
    startBattle: 'Đánh Tự Động',
    battleInProgress: 'Đang Giao Chiến',
    cancelPlacement: 'Hủy',
    shredder: 'Máy Hủy',
    retreat: 'Rút Lui',
    victory: 'Đuổi Thuế Thành Công!',
    defeat: 'Thất Thủ!',
    retry: 'Thử Lại',
    backToOffice: 'Về Văn Phòng',
    newHeroUnlocked: 'Mở Khóa Nhân Viên Mới!',
    offlineTitle: 'Két Ngoại Tuyến Đã Đầy!',
    offlineDesc: 'Các phòng vẫn chạy chu kỳ đều đặn khi bạn vắng mặt.',
    claim: 'Nhận Tiền',
    arenaTitle: 'Arena Xếp Hạng & Đấu Bot',
    findMatch: 'Tìm Đối Thủ Ngang Sức (±15%)',
    botBattle: 'Đấu Bot (Cày XP)',
    matching: 'Đang ghép trận công bằng...',
    shopTitle: 'Cửa Hàng Guild & Vật Tư',
    openPack: 'Mở Gói',
    libraryTitle: 'Thư Viện 66 Nhân Viên & Thanh Tra',
    settingsTitle: 'Cài Đặt & Tài Khoản',
    languageLabel: 'Ngôn ngữ',
    soundLabel: 'Âm lượng SFX',
    musicLabel: 'Nhạc nền',
    notificationsLabel: 'Cảnh báo Thanh Tra',
    modeLabel: 'Chế độ chơi',
    testModeDesc: 'Chế độ Test ($1B, Cấp 100, Mở 66 NV & 11 Phòng)',
    careerModeDesc: 'Chơi thật ($0, Cấp 1, Chỉ mở Phòng #1 Bảo Vệ)',
    simulateOffline: 'Giả lập 8 giờ Offline',
    resetSave: 'Chơi Lại Từ Đầu',
    play: 'VÀO GAME',
    continueGame: 'TIẾP TỤC',
    chooseLangTitle: 'Chọn Ngôn Ngữ',
    loginTitle: 'Đăng Nhập & Lưu Đám Mây',
    guestBtn: 'Chơi Khách (Guest)',
    guestWarning: 'Dữ liệu Khách chỉ lưu trên máy này và sẽ mất nếu xóa bộ nhớ.',
    managerSetupTitle: 'Tạo Hồ Sơ Quản Lý',
    managerNameLabel: 'Tên Quản Lý',
    startCareerBtn: 'Bước Vào Cổng Bảo Vệ',
    tutStep0: 'Bước 1/3: Bấm Phòng #1 hoặc Nhân Sự để thuê Bảo Vệ Văn Đức ($50)',
    tutStep1: 'Bước 2/3: Đợi chu kỳ Phòng Bảo Vệ xong rồi bấm Thu Tiền',
    tutStep2: 'Bước 3/3: Bấm Nâng Cấp Phòng Bảo Vệ để tăng tiền mỗi chu kỳ!',
    restructureTitle: 'Tái Cấu Trúc Công Ty',
    restructureDesc: 'Đặt lại các phòng về Cấp 1 để nhận Tiền Bảo Hiểm & nâng Cổ Vật vĩnh viễn. Nhân viên, Gems, Chìa khóa & tiến độ Chiến Dịch vẫn giữ nguyên!',
    confirmRestructure: 'Tái Cấu Trúc Ngay',
    wheelTitle: 'Vòng Quay Động Lực',
    spinNow: 'QUAY THƯỞNG!',

    tabPacks: 'GÓI NHÂN SỰ',
    tabGems: 'ĐÁ QUÝ',
    tabOffers: 'ƯU ĐÃI ĐẶC BIỆT',
    tabDeals: 'ƯU ĐÃI HÀNG NGÀY',
    tabPass: 'VÉ CHIẾN ĐẤU',
    vipLevelLabel: 'CẤP VIP',
    spentLabel: 'ĐÃ CHI',
    nextVipLabel: 'VIP TIẾP THEO',
    reachVipOne: 'Chi $1.00 để mở VIP 1 (+5% Tiền Phòng & +1 Lượt Quay/ngày)',
    activePerk: 'Đang kích hoạt',
    singlePackTitle: 'Gói Tuyển Dụng Đơn',
    singlePackDesc: '1 Thẻ → Mảnh Nhân Vật',
    tenPackTitle: 'Gói Đại Tuyển Dụng ×10',
    tenPackDesc: '10 Thẻ → Mảnh Nhân Vật · Ưu đãi giảm giá',
    summoningRecruits: 'ĐANG TRIỆU TẬP NHÂN VIÊN GUILD...',
    recruitmentResults: 'KẾT QUẢ TUYỂN DỤNG!',
    collectAll: 'NHẬN TẤT CẢ',
    gachaOddsHeader: 'TỶ LỆ: Hiếm 70% · Sử Thi 22% · Huyền Thoại 7%',
    pityHeader: 'BẢO HIỂM: HUYỀN THOẠI',
    legendaryGuaranteedIn: 'Chắc chắn Huyền Thoại trong',
    cardsLabel: 'thẻ',
    shardsLabel: 'mảnh',
    unlockProgressLabel: 'để mở khóa',
    unlockBtn: 'MỞ KHÓA',
    levelUpBtn: 'LÊN CẤP',
    starUpBtn: 'THĂNG SAO',
    maxLevelLabel: 'CẤP TỐI ĐA',
    maxStarsLabel: 'SAO TỐI ĐA',
    eventPackTag: 'SỰ KIỆN MÙA',
    eventPackTitle: 'Gói Sự Kiện',
    limitedHeroicLabel: 'Anh Hùng giới hạn',
    eventRatesLabel: 'Anh Hùng 2% · Huyền Thoại 12% · Sử Thi 26% · Hiếm 60%',
    eventPityLabel: 'Chắc chắn Anh Hùng giới hạn trong',
    eventMilestoneLabel: 'Mốc sự kiện mùa',
    freePackLabel: 'GÓI MIỄN PHÍ',
    daysLeftLabel: 'ngày còn lại',
    firstBuyDouble: '×2 LẦN ĐẦU',
    starterGuardPack: 'Gói Tân Thủ Bảo Vệ',
    monthlyCard: 'Thẻ Tháng Điều Hành',
    battlePassTitle: 'MÙA 1: NỔI DẬY CHỐNG THUẾ',
    seasonalMissions: 'NHIỆM VỤ MÙA (NHẬN XP VÉ)',
    rewardTiers: 'MỐC PHẦN THƯỞNG',
    inAppCheckoutTitle: 'THANH TOÁN TRONG GAME (MÔ PHỎNG)',
    oneTapBuy: 'MUA 1-CHẠM',
    soldOutToday: 'HÔM NAY ĐÃ HẾT',

    chestKeysTitle: 'CHÌA KHÓA RƯƠNG (THẮNG THANH TRA & NHIỆM VỤ ĐỂ NHẬN)',
    chestOddsTitle: 'TỶ LỆ MỞ RƯƠNG & BẢO HIỂM GACHA',
    chestOddsDesc: 'Rương Gỗ: Hiếm 92%, Sử Thi 8% | Rương Thép: Hiếm 70%, Sử Thi 25%, Huyền Thoại 5% | Rương Vàng: Sử Thi 60%, Huyền Thoại 40% | Rương Siêu Cấp: Huyền Thoại 100% (×2 mảnh). Nhân vật rơi ra thành mảnh. Bảo hiểm: Chắc chắn Huyền Thoại ở 50 lần quay. Anh Hùng chỉ có ở Gói Sự Kiện theo mùa.',
    openBtn: 'MỞ',
    keysCount: 'CHÌA',

    trapLabel: 'BẪY CẤP',
    tapToUnlock: 'CHẠM ĐỂ MỞ PHÒNG TIẾP THEO',
    lockedWing: 'KHU ĐANG KHÓA',
    stunFloat: 'CHOÁNG!',
    burnFloat: 'CHÁY!',
    trapFloat: 'BẪY',
    sacrificeFloat: 'HY SINH',
    skillFloat: 'CHIÊU!',
    collectedFloat: 'ĐÃ THU!',
    emergencyShredder: 'MÁY HỦY TÀI LIỆU KHẨN CẤP!',
    bossPhase2: 'TRÙM GIAI ĐOẠN 2...',
    bossPhase3: 'TRÙM GIAI ĐOẠN 3...',
    shieldFloat: 'KHIÊN!',

    room_security: 'Phòng Bảo Vệ',
    room_reception: 'Lễ Tân',
    room_admin: 'Hành Chính',
    room_accounting: 'Kế Toán',
    room_hr: 'Nhân Sự (HR)',
    room_sales: 'Kinh Doanh (Sales)',
    room_it: 'Kỹ Thuật / IT',
    room_marketing: 'Marketing',
    room_meeting: 'Phòng Họp Chiến Lược',
    room_vice_director: 'Phó Giám Đốc',
    room_director: 'Phòng Giám Đốc',
  },
  es: {
    ...EN_DICT,
    collect: 'Cobrar',
    heroes: 'Personal',
    adventure: 'Aventura',
    arena: 'Arena',
    shop: 'Tienda',
    library: 'Almanaque',
    settings: 'Ajustes',
    prestige: 'Reestructurar',
    upgrade: 'Mejorar',
    unlockRoom: 'Abrir Siguiente Sala',
    play: 'JUGAR',
    continueGame: 'CONTINUAR',
    chooseLangTitle: 'Elige tu idioma',
    tabPacks: 'PAQUETES',
    tabGems: 'GEMAS',
    tabOffers: 'OFERTAS',
    tabDeals: 'DIARIAS',
    tabPass: 'PASE GUILD',
    vipLevelLabel: 'NIVEL VIP',
    spentLabel: 'GASTADO',
    room_security: 'Seguridad',
    room_reception: 'Recepción',
    room_admin: 'Administración',
    room_accounting: 'Contabilidad',
    room_hr: 'Recursos Humanos',
    room_sales: 'Ventas',
    room_it: 'Ingeniería IT',
    room_marketing: 'Marketing',
    room_meeting: 'Sala de Guerra',
    room_vice_director: 'Subdirector',
    room_director: 'Dirección General',
  },
  pt: {
    ...EN_DICT,
    collect: 'Coletar',
    heroes: 'Equipe',
    adventure: 'Aventura',
    arena: 'Arena',
    shop: 'Loja',
    library: 'Almanaque',
    settings: 'Opções',
    prestige: 'Reestruturar',
    upgrade: 'Melhorar',
    unlockRoom: 'Abrir Próxima Sala',
    play: 'JOGAR',
    continueGame: 'CONTINUAR',
    chooseLangTitle: 'Escolha o idioma',
    tabPacks: 'PACOTES',
    tabGems: 'GEMAS',
    tabOffers: 'OFERTAS',
    tabDeals: 'DIÁRIAS',
    tabPass: 'PASSE DE GUILDA',
    vipLevelLabel: 'NÍVEL VIP',
    spentLabel: 'GASTO',
    room_security: 'Portaria',
    room_reception: 'Recepção',
    room_admin: 'Administrativo',
    room_accounting: 'Contabilidade',
    room_hr: 'Recursos Humanos',
    room_sales: 'Vendas',
    room_it: 'TI & Engenharia',
    room_marketing: 'Marketing',
    room_meeting: 'Sala de Guerra',
    room_vice_director: 'Vice-Diretor',
    room_director: 'Sala do Diretor',
  },
  ja: {
    ...EN_DICT,
    collect: '回収',
    heroes: 'スタッフ',
    adventure: '冒険',
    arena: 'アリーナ',
    shop: 'ショップ',
    library: '図鑑',
    settings: '設定',
    prestige: '会社再編',
    upgrade: '強化',
    unlockRoom: '次の部屋を解放',
    play: 'プレイ',
    continueGame: 'つづきから',
    chooseLangTitle: '言語を選択',
    tabPacks: 'パック',
    tabGems: 'ジェム',
    tabOffers: '特別オファー',
    tabDeals: '日替わり',
    tabPass: 'バトルパス',
    vipLevelLabel: 'VIPレベル',
    spentLabel: '課金総額',
    room_security: '警備室',
    room_reception: '受付',
    room_admin: '総務課',
    room_accounting: '経理部',
    room_hr: '人事部',
    room_sales: '営業部',
    room_it: 'IT開発部',
    room_marketing: 'マーケ部',
    room_meeting: '作戦会議室',
    room_vice_director: '副社長室',
    room_director: '社長聖域',
  },
  ko: {
    ...EN_DICT,
    collect: '수금',
    heroes: '직원',
    adventure: '모험',
    arena: '아레나',
    shop: '상점',
    library: '도감',
    settings: '설정',
    prestige: '구조조정',
    upgrade: '업그레이드',
    unlockRoom: '다음 방 해금',
    play: '플레이',
    continueGame: '이어하기',
    chooseLangTitle: '언어 선택',
    tabPacks: '소환 팩',
    tabGems: '보석',
    tabOffers: '특별 패키지',
    tabDeals: '일일 특가',
    tabPass: '배틀 패스',
    vipLevelLabel: 'VIP 레벨',
    spentLabel: '누적 사용',
    room_security: '보안실',
    room_reception: '안내 데스크',
    room_admin: '총무팀',
    room_accounting: '회계팀',
    room_hr: '인사팀',
    room_sales: '영업팀',
    room_it: 'IT 개발실',
    room_marketing: '마케팅실',
    room_meeting: '전략 회의실',
    room_vice_director: '부사장실',
    room_director: '대표이사 성역',
  },
  zh: {
    ...EN_DICT,
    collect: '收钱',
    heroes: '员工',
    adventure: '冒险',
    arena: '竞技场',
    shop: '商店',
    library: '图鉴',
    settings: '设置',
    prestige: '公司重组',
    upgrade: '升级',
    unlockRoom: '解锁下个房间',
    play: '开始游戏',
    continueGame: '继续游戏',
    chooseLangTitle: '选择语言',
    tabPacks: '员工礼包',
    tabGems: '钻石',
    tabOffers: '限时特惠',
    tabDeals: '每日特价',
    tabPass: '公会战令',
    vipLevelLabel: 'VIP等级',
    spentLabel: '累计充值',
    room_security: '保安室',
    room_reception: '前台接待',
    room_admin: '行政部',
    room_accounting: '财务部',
    room_hr: '人事部',
    room_sales: '销售部',
    room_it: 'IT研发部',
    room_marketing: '市场部',
    room_meeting: '战略会议室',
    room_vice_director: '副总办公室',
    room_director: '董事圣殿',
  },
  de: {
    ...EN_DICT,
    collect: 'Kassieren',
    heroes: 'Personal',
    adventure: 'Abenteuer',
    arena: 'Arena',
    shop: 'Shop',
    library: 'Almanach',
    settings: 'Optionen',
    prestige: 'Umstrukturieren',
    upgrade: 'Ausbauen',
    unlockRoom: 'Nächsten Raum öffnen',
    play: 'SPIELEN',
    continueGame: 'WEITER',
    chooseLangTitle: 'Sprache wählen',
    tabPacks: 'PAKETE',
    tabGems: 'EDELSTEINE',
    tabOffers: 'ANGEBOTE',
    tabDeals: 'TAGESDEALS',
    tabPass: 'KAMPFPASS',
    vipLevelLabel: 'VIP-STUFE',
    spentLabel: 'AUSGEGEBEN',
    room_security: 'Wachraum',
    room_reception: 'Empfang',
    room_admin: 'Verwaltung',
    room_accounting: 'Buchhaltung',
    room_hr: 'Personalabteilung',
    room_sales: 'Vertrieb',
    room_it: 'IT & Technik',
    room_marketing: 'Marketing',
    room_meeting: 'Kriegsrat',
    room_vice_director: 'Vizedirektor',
    room_director: 'Direktor-Sanktum',
  },
  fr: {
    ...EN_DICT,
    collect: 'Collecter',
    heroes: 'Personnel',
    adventure: 'Aventure',
    arena: 'Arène',
    shop: 'Boutique',
    library: 'Almanach',
    settings: 'Paramètres',
    prestige: 'Restructurer',
    upgrade: 'Améliorer',
    unlockRoom: 'Ouvrir Salle Suivante',
    play: 'JOUER',
    continueGame: 'CONTINUER',
    chooseLangTitle: 'Choisir la langue',
    tabPacks: 'PACKS',
    tabGems: 'GEMMES',
    tabOffers: 'OFFRES',
    tabDeals: 'DU JOUR',
    tabPass: 'PASS DE GUILDE',
    vipLevelLabel: 'NIVEAU VIP',
    spentLabel: 'DÉPENSÉ',
    room_security: 'Poste de Garde',
    room_reception: 'Réception',
    room_admin: 'Administration',
    room_accounting: 'Comptabilité',
    room_hr: 'Ressources Humaines',
    room_sales: 'Ventes',
    room_it: 'IT & Ingénierie',
    room_marketing: 'Marketing',
    room_meeting: 'Salle de Guerre',
    room_vice_director: 'Sous-Directeur',
    room_director: 'Sanctuaire Directeur',
  },
};

export function t(lang: Language, key: string): string {
  return (DICTS[lang] as any)?.[key] ?? (EN_DICT as any)[key] ?? key;
}

export function getRoomName(lang: Language, roomId: RoomId, fallback: string): string {
  const key = `room_${roomId}` as I18nKey;
  return (DICTS[lang] as any)?.[key] ?? (EN_DICT as any)[key] ?? fallback;
}

export function getRoomSignLocalized(
  lang: Language,
  roomId: RoomId,
  defSign: string,
  defSub: string
): { signText: string; subSignText: string } {
  if (lang === 'vi') {
    switch (roomId) {
      case 'security':
        return { signText: 'BÁO ĐỘNG THUẾ', subSignText: 'CẦN THẺ BẢO VỆ' };
      case 'reception':
        return { signText: 'LẤY SỐ THỨ TỰ', subSignText: 'CHỜ: 999 NĂM' };
      case 'admin':
        return { signText: '7 NGÀY LIÊN TỤC', subSignText: 'KHÔNG KẸT GIẤY' };
      case 'accounting':
        return { signText: '2 + 2 = 5', subSignText: 'CẤM KIỂM TOÁN' };
      case 'hr':
        return { signText: 'VUI VẺ BẮT BUỘC', subSignText: 'CƯỜI LÊN ĐI!' };
      case 'sales':
        return { signText: 'CÀ PHÊ NÓNG', subSignText: 'CHỈ CHO NGƯỜI CHỐT' };
      case 'it':
        return { signText: 'CHẠY TỐT TRÊN', subSignText: 'MÁY CỦA TÔI' };
      case 'marketing':
        return { signText: 'PHÓNG TO LOGO', subSignText: 'THÊM 200%' };
      case 'meeting':
        return { signText: 'HỢP TÁC CHIẾN LƯỢC', subSignText: 'HOẶC BỊ ĐÀO THẢI' };
      case 'vice_director':
        return { signText: 'KÝ HỢP ĐỒNG', subSignText: 'BẰNG MÁU' };
      case 'director':
        return { signText: 'VUA CEO', subSignText: 'KÉT SẮT TỐI CAO' };
    }
  }
  return { signText: defSign, subSignText: defSub };
}

export function getTrapEffectLocalized(lang: Language, effect: string): string {
  if (lang === 'vi') {
    switch (effect.toLowerCase()) {
      case 'slow':
        return 'LÀM CHẬM';
      case 'shock':
        return 'XUNG ĐIỆN';
      case 'knockback':
        return 'ĐẨY LÙI';
      case 'stun':
        return 'CHOÁNG';
      case 'burn':
        return 'THIÊU ĐỐT';
    }
  }
  return effect.toUpperCase();
}

export const ROLE_LABELS: Record<
  string,
  { en: string; vi: string; color: string }
> = {
  brawler: { en: 'Fighter', vi: 'Đấu Sĩ', color: '#FF6B4A' },
  marksman: { en: 'Shooter', vi: 'Xạ Thủ', color: '#FFD23F' },
  mage: { en: 'Mage', vi: 'Pháp Sư', color: '#C084FC' },
  support: { en: 'Support', vi: 'Trợ Thủ', color: '#34D399' },
  tank: { en: 'Tank', vi: 'Đỡ Đòn', color: '#38BDF8' },
  assassin: { en: 'Assassin', vi: 'Sát Thủ', color: '#FB7185' },
};

export const ROOM_ROLE_LABELS: Record<
  string,
  { en: string; vi: string; color: string }
> = {
  producer: { en: 'Producer', vi: 'Sản Xuất', color: '#34D399' },
  fighter: { en: 'Fighter', vi: 'Chiến Đấu', color: '#FF7A00' },
  sacrifice: { en: 'Sacrifice', vi: 'Hy Sinh', color: '#FB7185' },
};

export const RARITY_LABELS: Record<
  string,
  { en: string; vi: string; bg: string; border: string; text: string }
> = {
  rare: { en: 'Rare', vi: 'Hiếm', bg: '#15233D', border: '#38BDF8', text: '#7DD3FC' },
  epic: { en: 'Epic', vi: 'Sử Thi', bg: '#2A1442', border: '#A855F7', text: '#D8B4FE' },
  legendary: { en: 'Legendary', vi: 'Huyền Thoại', bg: '#3B230E', border: '#FFB703', text: '#FFD23F' },
  heroic: { en: 'Heroic', vi: 'Anh Hùng', bg: '#3E1119', border: '#EF4444', text: '#FCA5A5' },
};


export function getRoleName(lang: Language, role: HeroRole): string {
  const label = ROLE_LABELS[role];
    return label ? (lang === 'vi' ? label.vi : label.en) : role;
    }

    export function getRoomRoleName(lang: Language, roomRole: RoomRole): string {
      const label = ROOM_ROLE_LABELS[roomRole];
        return label ? (lang === 'vi' ? label.vi : label.en) : roomRole;
        }

        export function getRarityName(lang: Language, rarity: Rarity): string {
          const label = RARITY_LABELS[rarity];
            return label ? (lang === 'vi' ? label.vi : label.en) : rarity;
            }

            export function getCountryName(lang: Language, country: { name: string; nameVi?: string } | string): string {
              if (typeof country === 'string') return country;
                return lang === 'vi' ? (country.nameVi ?? country.name) : country.name;
                }

                export function getHeroLocalized(lang: Language, hero: HeroDef) {
                  const vi = lang === 'vi';
                    return {
                        name: vi ? ((hero as any).nameVi ?? hero.name) : hero.name,
                            skillName: vi ? (hero.skillNameVi ?? hero.skillName) : hero.skillName,
                                skillDesc: vi ? (hero.skillDescVi ?? hero.skillDesc) : hero.skillDesc,
                                    econPassive: vi ? (hero.econPassiveVi ?? hero.econPassive) : hero.econPassive,
                                        combatPassive: vi ? (hero.combatPassiveVi ?? hero.combatPassive) : hero.combatPassive,
                                          };
                                          }

export function getEnemyLocalized(lang: Language, enemy: EnemyDef) {
  const vi = lang === 'vi';
  const toughnessVi: Record<string, string> = {
    Low: 'Thấp',
    Medium: 'Trung Bình',
    High: 'Cao',
    'Very High': 'Rất Cao',
  };
  return {
    name: vi ? (enemy.nameVi ?? enemy.name) : enemy.name,
    roleLabel: enemy.roleLabel,
    toughness: vi ? (toughnessVi[enemy.toughness] ?? enemy.toughness) : enemy.toughness,
    mechanic: vi ? (enemy.mechanicVi ?? enemy.mechanic) : enemy.mechanic,
    counterTip: vi ? (enemy.counterTipVi ?? enemy.counterTip) : enemy.counterTip,
  };
}

Object.assign(EN_DICT, {
  gateAdventureTitle: 'CAMPAIGN',
  gateAdventureDesc: 'Beat the tax inspectors across 30 stages per country',
  gateArenaTitle: 'Arena',
  gateArenaDesc: 'Battle rival offices for cups',
  liveLabel: 'LIVE',
  campaignProgress: 'Campaign progress',
  goCampaign: 'GO TO CAMPAIGN',
  liveBattleRunning: 'Battle in progress — tap to view',
  incomeMultiplier: 'Income Multiplier',
  scenery: 'Scenery',
  campaignRequirement: 'Requirement: clear Campaign stage 30 (Boss) in',
  openBranch: 'OPEN BRANCH',
  roomDetail: 'Room details',
  trapLevelLabel: 'TRAP LV.',
  auditInRoom: 'INSPECTORS IN ROOM!',
  unlockCostLabel: 'Unlock cost',
  nextRoomLabel: 'NEXT ROOM',
  livePanelTitle: 'LIVE — CAMPAIGN STATUS',
  chestPanelTitle: 'CHESTS & KEYS',
  chestKeysTitle: 'CHEST KEYS (WIN CAMPAIGN STAGES FOR KEYS)',
  chestOpened: 'OPENED!',
  nextStageLabel: 'Next stage',
  campaignCleared: 'Stages cleared',
  keysLabel: 'KEYS',
  oddsTitle: 'GACHA RARITY ODDS & PITY RATES',
  freeLabel: 'Free',
  premLabel: 'Prem',
  totalLabel: 'TOTAL',
  purchasedToast: 'Purchased',
  bpLv20Reward: '50 Shadow Executive Shards',
  intruderInRoom: 'Intruder in {room}!',
});

Object.assign(DICTS.vi, {
  gateAdventureTitle: 'CHIẾN DỊCH',
  gateAdventureDesc: 'Đánh bại thanh tra qua 30 màn mỗi quốc gia',
  gateArenaTitle: 'Đấu Trường',
  gateArenaDesc: 'Đấu với văn phòng đối thủ để giành cúp',
  liveLabel: 'TRỰC TIẾP',
  campaignProgress: 'Tiến độ Chiến Dịch',
  goCampaign: 'VÀO CHIẾN DỊCH',
  liveBattleRunning: 'Đang có trận đấu — chạm để xem',
  incomeMultiplier: 'Hệ số thu nhập',
  scenery: 'Phong cảnh',
  campaignRequirement: 'Yêu cầu: Qua Chiến Dịch màn 30 (Boss) ở',
  openBranch: 'MỞ CHI NHÁNH',
  roomDetail: 'Chi tiết phòng',
  trapLevelLabel: 'BẪY CẤP',
  auditInRoom: 'THANH TRA TRONG PHÒNG!',
  unlockCostLabel: 'Chi phí mở khóa',
  nextRoomLabel: 'PHÒNG TIẾP',
  livePanelTitle: 'TRỰC TIẾP — TÌNH HÌNH CHIẾN DỊCH',
  chestPanelTitle: 'RƯƠNG & CHÌA KHÓA',
  chestKeysTitle: 'CHÌA KHÓA RƯƠNG (THẮNG CHIẾN DỊCH ĐỂ NHẬN)',
  chestOpened: 'ĐÃ MỞ!',
  nextStageLabel: 'Màn tiếp theo',
  campaignCleared: 'Màn đã qua',
  keysLabel: 'CHÌA',
  oddsTitle: 'TỈ LỆ ĐỘ HIẾM & BẢO HIỂM',
  freeLabel: 'Miễn phí',
  premLabel: 'Cao cấp',
  totalLabel: 'TỔNG',
  purchasedToast: 'Đã mua',
  bpLv20Reward: '50 mảnh Tay Phải Bóng Tối',
  intruderInRoom: 'Kẻ xâm nhập ở {room}!',
  
})
// --- i18n completeness pass: every key used by the UI exists in EN + VI ---
Object.assign(EN_DICT, {
  allLabel: 'All', atSecurityGate: 'at the Security Gate', audioControls: 'Audio',
  available: 'Available', avatarEmblem: 'Avatar emblem', backBtn: 'Back', benchBtn: 'Bench',
  boostActivated: 'Boost activated!', closeBtn: 'Close', cloudSyncWord: 'Cloud sync',
  continueGuestBtn: 'Continue as guest', counterUpper: 'COUNTER', currentDamage: 'Current damage',
  currentRoom: 'Current room', dailySpinsUsed: 'Daily spins used', defenseTrap: 'Defense trap',
  enabledLabel: 'On', equipBtn: 'Equip', firstHireDesc: 'Hire your first staff member to start earning.',
  firstHireTitle: 'First hire', footerMotto: 'Defend the office. Grow the company.',
  freshCareerBtn: 'Start fresh career', guildMascots: 'Office mascots', heroSummaryLine: 'Staff summary',
  hireGuardBtn: 'Hire guard', hireIronGateBtn: 'Hire Iron Gate ($50)', homeLabel: 'Home',
  income: 'Income', introBody1: 'Tax inspectors are coming for your company. Hire staff, upgrade rooms and hold the line!',
  introBody2: 'Each room earns money over time. Collect cash, upgrade rooms and recruit stronger staff.',
  introBody3: 'Fight through 30 Campaign stages in every country and climb the Arena ranks!',
  introTitle1: 'Welcome, Boss!', introTitle2: 'Earn & upgrade', introTitle3: 'Campaign & Arena',
  linkGuestSave: 'Link guest save', loadingRooms: 'Loading rooms...', lockedBtn: 'Locked',
  megaAuditWave: 'MEGA AUDIT WAVE', mutedLabel: 'Muted', navAdventure: 'Campaign', navAlmanac: 'Almanac',
  navArena: 'Arena', navRoster: 'Staff', navSettings: 'Settings', navShop: 'Shop', nextBtn: 'Next',
  nextLevel: 'Next level', notSignedIn: 'Not signed in', offLabel: 'Off',
  offlineVaultNote: 'Your rooms kept earning while you were away.', onLabel: 'On',
  passivesLabel: 'Passives', privacyBody: 'We only store your game progress on this device and your linked account. No personal data is sold.',
  privacyTermsBtn: 'Privacy & Terms', privacyTitle: 'Privacy Policy', profileLabel: 'Profile',
  removeBtn: 'Remove', restorePurchasesBtn: 'Restore purchases', roleUpper: 'ROLE',
  sandboxTestBtn: 'Sandbox test mode', savedStatus: 'Saved', signInApple: 'Sign in with Apple',
  signInFacebook: 'Sign in with Facebook', signInGoogle: 'Sign in with Google', signature: 'Signature',
  signaturePerson: 'Signature staff', skillLabel: 'Skill', skipBtn: 'Skip', specialtyLabel: 'Specialty',
  spinningLabel: 'Spinning...', spinsReady: 'Spins ready', staff: 'Staff', staffTabLabel: 'Staff',
  switchBtn: 'Switch', syncingStatus: 'Syncing...', taglineSub: 'Idle office defense',
  taxAuditIncoming: 'Tax audit incoming', tip0: 'Tip: upgrade rooms to earn faster.',
  tip1: 'Tip: staff in their specialty room earn +25% income.', tip2: 'Tip: win Campaign stages to open new countries.',
  tip3: 'Tip: open packs to collect shards and unlock staff.', tipLabel: 'TIP',
  toughnessUpper: 'TOUGHNESS', viewRosterBtn: 'View staff', wheelDesc: 'Spin for cash, gems and keys!',
});
Object.assign(DICTS.vi, {
  allLabel: 'Tất cả', atSecurityGate: 'ở Cổng Bảo Vệ', audioControls: 'Âm thanh',
  available: 'Có sẵn', avatarEmblem: 'Biểu tượng đại diện', backBtn: 'Quay lại', benchBtn: 'Cho nghỉ',
  boostActivated: 'Đã kích hoạt tăng tốc!', closeBtn: 'Đóng', cloudSyncWord: 'Đồng bộ đám mây',
  continueGuestBtn: 'Chơi với tư cách khách', counterUpper: 'KHẮC CHẾ', currentDamage: 'Sát thương hiện tại',
  currentRoom: 'Phòng hiện tại', dailySpinsUsed: 'Lượt quay hôm nay đã dùng', defenseTrap: 'Bẫy phòng thủ',
  enabledLabel: 'Bật', equipBtn: 'Trang bị', firstHireDesc: 'Thuê nhân viên đầu tiên để bắt đầu kiếm tiền.',
  firstHireTitle: 'Tuyển dụng đầu tiên', footerMotto: 'Bảo vệ văn phòng. Phát triển công ty.',
  freshCareerBtn: 'Bắt đầu sự nghiệp mới', guildMascots: 'Linh vật văn phòng', heroSummaryLine: 'Tóm tắt nhân viên',
  hireGuardBtn: 'Thuê bảo vệ', hireIronGateBtn: 'Thuê Cổng Thép ($50)', homeLabel: 'Trang chủ',
  income: 'Thu nhập', introBody1: 'Thanh tra thuế sắp ập đến công ty của bạn. Thuê nhân viên, nâng cấp phòng và giữ vững tuyến phòng thủ!',
  introBody2: 'Mỗi phòng kiếm tiền theo thời gian. Thu tiền, nâng cấp phòng và tuyển nhân viên mạnh hơn.',
  introBody3: 'Chinh phục 30 màn Chiến Dịch ở mỗi quốc gia và leo hạng Đấu Trường!',
  introTitle1: 'Chào Sếp!', introTitle2: 'Kiếm tiền & nâng cấp', introTitle3: 'Chiến Dịch & Đấu Trường',
  linkGuestSave: 'Liên kết tài khoản khách', loadingRooms: 'Đang tải phòng...', lockedBtn: 'Đã khóa',
  megaAuditWave: 'ĐỢT THANH TRA LỚN', mutedLabel: 'Đã tắt tiếng', navAdventure: 'Chiến Dịch', navAlmanac: 'Sổ Tay',
  navArena: 'Đấu Trường', navRoster: 'Nhân Viên', navSettings: 'Cài Đặt', navShop: 'Cửa Hàng', nextBtn: 'Tiếp',
  nextLevel: 'Cấp tiếp theo', notSignedIn: 'Chưa đăng nhập', offLabel: 'Tắt',
  offlineVaultNote: 'Các phòng vẫn kiếm tiền trong lúc bạn vắng mặt.', onLabel: 'Bật',
  passivesLabel: 'Nội tại', privacyBody: 'Chúng tôi chỉ lưu tiến độ game trên thiết bị này và tài khoản đã liên kết. Không bán dữ liệu cá nhân.',
  privacyTermsBtn: 'Quyền riêng tư & Điều khoản', privacyTitle: 'Chính sách riêng tư', profileLabel: 'Hồ sơ',
  removeBtn: 'Gỡ bỏ', restorePurchasesBtn: 'Khôi phục giao dịch', roleUpper: 'VAI TRÒ',
  sandboxTestBtn: 'Chế độ thử nghiệm', savedStatus: 'Đã lưu', signInApple: 'Đăng nhập bằng Apple',
  signInFacebook: 'Đăng nhập bằng Facebook', signInGoogle: 'Đăng nhập bằng Google', signature: 'Đặc trưng',
  signaturePerson: 'Nhân viên đặc trưng', skillLabel: 'Kỹ năng', skipBtn: 'Bỏ qua', specialtyLabel: 'Chuyên môn',
  spinningLabel: 'Đang quay...', spinsReady: 'Lượt quay sẵn sàng', staff: 'Nhân viên', staffTabLabel: 'Nhân viên',
  switchBtn: 'Đổi', syncingStatus: 'Đang đồng bộ...', taglineSub: 'Phòng thủ văn phòng nhàn rỗi',
  taxAuditIncoming: 'Thanh tra thuế sắp đến', tip0: 'Mẹo: nâng cấp phòng để kiếm tiền nhanh hơn.',
  tip1: 'Mẹo: nhân viên ở đúng phòng chuyên môn được +25% thu nhập.', tip2: 'Mẹo: thắng các màn Chiến Dịch để mở quốc gia mới.',
  tip3: 'Mẹo: mở gói thẻ để thu mảnh và mở khóa nhân viên.', tipLabel: 'MẸO',
  toughnessUpper: 'ĐỘ CỨNG', viewRosterBtn: 'Xem nhân viên', wheelDesc: 'Quay để nhận tiền, ngọc và chìa khóa!',
});
