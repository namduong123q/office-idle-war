// Description generator: builds skill/passive text from the SAME numeric
// constants the battle engine uses (combatStats.ts). Numbers are wrapped in
// markup tokens {kind:value} that <RichText> renders in color:
//   heal=green, dmg=red (physical), magic=purple, shield=silver-white,
//   buff=gold, debuff=cyan, hp=bright red, mana=blue, armor=gray,
//   mr=light purple, crit=orange.

import { Language } from '../types/game';
import { PassiveDef, SHEET_PET, SHEET_STAFF, SkillDef } from './combatStats';
import { t } from '../utils/i18n';

// ---------------------------------------------------------------------------
// Text-pack prose (owner-approved voice). Numbers inside the prose were
// reconciled against combatStats.ts at apply time and are guarded by
// scripts/check-text-numbers.py — combatStats stays the numeric truth.
// ---------------------------------------------------------------------------

const HERO_PACK_SLUG: Record<string, string> = { aegis_director: 'shadow_executive' };
const ENEMY_PACK_SLUG: Record<string, string> = { tax_sprinter: 'sprinter', audit_drone: 'drone_operator' };

export function heroPackSlug(heroId: string): string {
  return HERO_PACK_SLUG[heroId] ?? heroId;
}
export function enemyPackSlug(enemyType: string): string {
  return ENEMY_PACK_SLUG[enemyType] ?? enemyType;
}

function packText(lang: Language, key: string): string | null {
  const v = t(lang, key);
  return v && v !== key ? v : null;
}

export function sheetTagline(heroId: string, lang: Language): string | null {
  return packText(lang, `hero_${heroPackSlug(heroId)}_tagline`);
}
export function sheetBasicText(heroId: string, lang: Language): string | null {
  return packText(lang, `hero_${heroPackSlug(heroId)}_basic`);
}
/** Pack skill prose + generated mana note (mana numbers stay dynamic). */
export function sheetSkillText(heroId: string, manaCap: number, lang: Language): string | null {
  let prose = packText(lang, `hero_${heroPackSlug(heroId)}_skill`);
  if (!prose) return null;
  // Pack prose often opens with the skill name; the UI already prints the
  // name as a heading, so drop the duplicated prefix.
  const skillId = SHEET_STAFF[heroId]?.skill.id ?? (heroId === 'office_cat' ? SHEET_PET.skill.id : undefined);
  if (skillId) {
    const name = skillName(skillId, lang);
    for (const sep of [' — ', ' – ', ' - ', ': ']) {
      if (prose.startsWith(name + sep)) {
        prose = prose.slice(name.length + sep.length);
        prose = prose.charAt(0).toUpperCase() + prose.slice(1);
        break;
      }
    }
  }
  return `${prose} ${clause('manaNote', lang, manaCap, manaCap)}`;
}
export function sheetPassiveText(heroId: string, lang: Language): string | null {
  return packText(lang, `hero_${heroPackSlug(heroId)}_passive`);
}
export function enemyDescText(enemyType: string, lang: Language): string | null {
  return packText(lang, `enemy_${enemyPackSlug(enemyType)}_desc`);
}
export function enemySkillText(enemyType: string, lang: Language): string | null {
  return packText(lang, `enemy_${enemyPackSlug(enemyType)}_skill`);
}
export function enemyWarnText(enemyType: string, lang: Language): string | null {
  return packText(lang, `enemy_${enemyPackSlug(enemyType)}_warn`);
}

type ClauseKey =
  | 'dmgAtk' | 'dmgMatk' | 'hits' | 'lastHit' | 'radius' | 'stun' | 'slow'
  | 'healMatk' | 'healMaxHp' | 'healMissing' | 'shieldFlat' | 'shieldPct'
  | 'selfAspd' | 'allyBuff' | 'shred' | 'mark' | 'refund' | 'tick'
  | 'duration' | 'guaranteedCrit' | 'coins' | 'coinStun'
  | 'everySec' | 'regen' | 'killRoomBuff' | 'lowHp' | 'lifesteal'
  | 'killHeal' | 'marks' | 'execute' | 'killMove' | 'hitStacks'
  | 'bugs' | 'foresight' | 'compound' | 'viralStacks' | 'ghost'
  | 'stealthKill' | 'behind' | 'nthHit' | 'bounce' | 'coinDrop'
  | 'basicStun' | 'basicSlow' | 'basicHeal' | 'basicMagic'
  | 'aura' | 'deathStun' | 'disguise' | 'bossPhases' | 'bossBurn'
  | 'revive' | 'stacksToCast' | 'manaNote'
  | 'nthSlow' | 'basicSlowChance' | 'healStacks' | 'hitShield' | 'intervalHeal'
  | 'intervalHealAspd' | 'allyLowHpAspd' | 'dmgDown' | 'allyAspd' | 'healTargets'
  | 'cleanse' | 'healOnKill' | 'auraAspdOnly';

const C: Record<ClauseKey, Record<Language, string>> = {
  dmgAtk: { en: 'Deals {dmg:%v%%} physical damage', vi: 'Gây {dmg:%v%%} sát thương vật lý', es: 'Inflige {dmg:%v%%} de daño físico', pt: 'Causa {dmg:%v%%} de dano físico', ja: '{dmg:%v%%}の物理ダメージ', ko: '{dmg:%v%%} 물리 피해', zh: '造成{dmg:%v%%}物理伤害', de: 'Verursacht {dmg:%v%%} physischen Schaden', fr: 'Inflige {dmg:%v%%} de dégâts physiques' },
  dmgMatk: { en: 'Deals {magic:%v%%} magic damage', vi: 'Gây {magic:%v%%} sát thương phép', es: 'Inflige {magic:%v%%} de daño mágico', pt: 'Causa {magic:%v%%} de dano mágico', ja: '{magic:%v%%}の魔法ダメージ', ko: '{magic:%v%%} 마법 피해', zh: '造成{magic:%v%%}魔法伤害', de: 'Verursacht {magic:%v%%} magischen Schaden', fr: 'Inflige {magic:%v%%} de dégâts magiques' },
  hits: { en: 'in {buff:%v%} hits', vi: 'trong {buff:%v%} đòn', es: 'en {buff:%v%} golpes', pt: 'em {buff:%v%} golpes', ja: '{buff:%v%}回攻撃', ko: '{buff:%v%}회 타격', zh: '共{buff:%v%}段', de: 'in {buff:%v%} Treffern', fr: 'en {buff:%v%} coups' },
  lastHit: { en: 'final hit ×{dmg:%v%}', vi: 'đòn cuối ×{dmg:%v%}', es: 'golpe final ×{dmg:%v%}', pt: 'golpe final ×{dmg:%v%}', ja: '最後の一撃×{dmg:%v%}', ko: '마지막 타격 ×{dmg:%v%}', zh: '最后一击×{dmg:%v%}', de: 'letzter Treffer ×{dmg:%v%}', fr: 'coup final ×{dmg:%v%}' },
  radius: { en: 'in a {buff:%v%}-tile radius', vi: 'trong bán kính {buff:%v%} ô', es: 'en un radio de {buff:%v%} casillas', pt: 'em raio de {buff:%v%} casas', ja: '半径{buff:%v%}マス', ko: '반경 {buff:%v%}칸', zh: '半径{buff:%v%}格', de: 'im Radius von {buff:%v%} Feldern', fr: 'dans un rayon de {buff:%v%} cases' },
  stun: { en: 'stuns for {debuff:%v%s}', vi: 'choáng {debuff:%v%s}', es: 'aturde {debuff:%v%s}', pt: 'atordoa por {debuff:%v%s}', ja: '{debuff:%v%s}スタン', ko: '{debuff:%v%s} 기절', zh: '眩晕{debuff:%v%s}', de: 'betäubt {debuff:%v%s}', fr: 'étourdit {debuff:%v%s}' },
  slow: { en: 'slows by {debuff:%v%%} for {debuff:%w%s}', vi: 'làm chậm {debuff:%v%%} trong {debuff:%w%s}', es: 'ralentiza {debuff:%v%%} por {debuff:%w%s}', pt: 'reduz {debuff:%v%%} por {debuff:%w%s}', ja: '{debuff:%w%s}間{debuff:%v%%}スロウ', ko: '{debuff:%w%s}간 {debuff:%v%%} 감속', zh: '减速{debuff:%v%%}持续{debuff:%w%s}', de: 'verlangsamt um {debuff:%v%%} für {debuff:%w%s}', fr: 'ralentit de {debuff:%v%%} pendant {debuff:%w%s}' },
  healMatk: { en: 'heals {heal:%v%%} of MATK', vi: 'hồi {heal:%v%%} Công phép', es: 'cura {heal:%v%%} del ATQ mágico', pt: 'cura {heal:%v%%} do ATQ mágico', ja: '魔法攻撃の{heal:%v%%}回復', ko: '마법 공격의 {heal:%v%%} 회복', zh: '回复{heal:%v%%}魔法攻击', de: 'heilt {heal:%v%%} des Magie-Angriffs', fr: 'soigne {heal:%v%%} de l’ATQ magique' },
  healMaxHp: { en: 'heals {heal:%v%%} of max HP', vi: 'hồi {heal:%v%%} máu tối đa', es: 'cura {heal:%v%%} de la salud máxima', pt: 'cura {heal:%v%%} da vida máxima', ja: '最大HPの{heal:%v%%}回復', ko: '최대 체력의 {heal:%v%%} 회복', zh: '回复{heal:%v%%}最大生命', de: 'heilt {heal:%v%%} der max. HP', fr: 'soigne {heal:%v%%} des PV max' },
  healMissing: { en: 'heals {heal:%v%%} of missing HP', vi: 'hồi {heal:%v%%} máu đã mất', es: 'cura {heal:%v%%} de la salud perdida', pt: 'cura {heal:%v%%} da vida perdida', ja: '失ったHPの{heal:%v%%}回復', ko: '잃은 체력의 {heal:%v%%} 회복', zh: '回复{heal:%v%%}已损失生命', de: 'heilt {heal:%v%%} der verlorenen HP', fr: 'soigne {heal:%v%%} des PV perdus' },
  shieldFlat: { en: 'gains a {shield:%v%} shield for {shield:%w%s} (grows with level)', vi: 'nhận khiên {shield:%v%} trong {shield:%w%s} (tăng theo cấp)', es: 'gana un escudo de {shield:%v%} por {shield:%w%s} (crece con el nivel)', pt: 'ganha escudo de {shield:%v%} por {shield:%w%s} (cresce com o nível)', ja: '{shield:%w%s}間{shield:%v%}シールド（レベルで成長）', ko: '{shield:%w%s}간 {shield:%v%} 보호막 (레벨 따라 성장)', zh: '获得{shield:%v%}护盾持续{shield:%w%s}（随等级成长）', de: 'erhält {shield:%v%} Schild für {shield:%w%s} (wächst mit Stufe)', fr: 'gagne un bouclier de {shield:%v%} pendant {shield:%w%s} (évolue avec le niveau)' },
  shieldPct: { en: 'gains a shield of {shield:%v%%} max HP for {shield:%w%s}', vi: 'nhận khiên {shield:%v%%} máu tối đa trong {shield:%w%s}', es: 'gana un escudo de {shield:%v%%} de salud máxima por {shield:%w%s}', pt: 'ganha escudo de {shield:%v%%} da vida máxima por {shield:%w%s}', ja: '最大HP{shield:%v%%}のシールドを{shield:%w%s}間', ko: '최대 체력 {shield:%v%%} 보호막 {shield:%w%s}간', zh: '获得{shield:%v%%}最大生命护盾持续{shield:%w%s}', de: 'erhält Schild von {shield:%v%%} max. HP für {shield:%w%s}', fr: 'gagne un bouclier de {shield:%v%%} PV max pendant {shield:%w%s}' },
  selfAspd: { en: '+{buff:%v%%} attack speed for {buff:%w%s}', vi: '+{buff:%v%%} tốc đánh trong {buff:%w%s}', es: '+{buff:%v%%} velocidad de ataque por {buff:%w%s}', pt: '+{buff:%v%%} velocidade de ataque por {buff:%w%s}', ja: '{buff:%w%s}間攻撃速度+{buff:%v%%}', ko: '{buff:%w%s}간 공격 속도 +{buff:%v%%}', zh: '攻击速度+{buff:%v%%}持续{buff:%w%s}', de: '+{buff:%v%%} Angriffsgeschwindigkeit für {buff:%w%s}', fr: '+{buff:%v%%} vitesse d’attaque pendant {buff:%w%s}' },
  allyBuff: { en: 'allies +{buff:%v%%} damage, +{crit:%w%%} crit', vi: 'đồng đội +{buff:%v%%} sát thương, +{crit:%w%%} chí mạng', es: 'aliados +{buff:%v%%} daño, +{crit:%w%%} crítico', pt: 'aliados +{buff:%v%%} dano, +{crit:%w%%} crítico', ja: '味方ダメージ+{buff:%v%%}、クリティカル+{crit:%w%%}', ko: '아군 피해 +{buff:%v%%}, 치명타 +{crit:%w%%}', zh: '队友伤害+{buff:%v%%}，暴击+{crit:%w%%}', de: 'Verbündete +{buff:%v%%} Schaden, +{crit:%w%%} Krit', fr: 'alliés +{buff:%v%%} dégâts, +{crit:%w%%} critique' },
  shred: { en: 'enemies −{debuff:%v%%} armor', vi: 'địch −{debuff:%v%%} giáp', es: 'enemigos −{debuff:%v%%} armadura', pt: 'inimigos −{debuff:%v%%} armadura', ja: '敵の防御−{debuff:%v%%}', ko: '적 방어력 −{debuff:%v%%}', zh: '敌人护甲−{debuff:%v%%}', de: 'Gegner −{debuff:%v%%} Rüstung', fr: 'ennemis −{debuff:%v%%} armure' },
  mark: { en: 'marked enemies take +{debuff:%v%%} damage for {debuff:%w%s}', vi: 'địch bị đánh dấu nhận thêm {debuff:%v%%} sát thương trong {debuff:%w%s}', es: 'los marcados reciben +{debuff:%v%%} daño por {debuff:%w%s}', pt: 'marcados recebem +{debuff:%v%%} dano por {debuff:%w%s}', ja: 'マーク敵は{debuff:%w%s}間被ダメージ+{debuff:%v%%}', ko: '표식 적은 {debuff:%w%s}간 받는 피해 +{debuff:%v%%}', zh: '被标记敌人{debuff:%w%s}内承受伤害+{debuff:%v%%}', de: 'markierte Gegner erleiden +{debuff:%v%%} Schaden für {debuff:%w%s}', fr: 'les marqués subissent +{debuff:%v%%} dégâts pendant {debuff:%w%s}' },
  refund: { en: 'a kill refunds {mana:%v%%} mana', vi: 'hạ địch hoàn {mana:%v%%} mana', es: 'matar devuelve {mana:%v%%} de maná', pt: 'abater devolve {mana:%v%%} de mana', ja: '撃破でマナ{mana:%v%%}還元', ko: '처치 시 마나 {mana:%v%%} 반환', zh: '击杀返还{mana:%v%%}法力', de: 'ein Kill erstattet {mana:%v%%} Mana', fr: 'un kill rend {mana:%v%%} de mana' },
  tick: { en: '{dmg:%v%%} every {buff:%w%s}', vi: '{dmg:%v%%} mỗi {buff:%w%s}', es: '{dmg:%v%%} cada {buff:%w%s}', pt: '{dmg:%v%%} a cada {buff:%w%s}', ja: '{buff:%w%s}ごとに{dmg:%v%%}', ko: '{buff:%w%s}마다 {dmg:%v%%}', zh: '每{buff:%w%s}造成{dmg:%v%%}', de: '{dmg:%v%%} alle {buff:%w%s}', fr: '{dmg:%v%%} toutes les {buff:%w%s}' },
  duration: { en: 'for {buff:%v%s}', vi: 'trong {buff:%v%s}', es: 'por {buff:%v%s}', pt: 'por {buff:%v%s}', ja: '{buff:%v%s}間', ko: '{buff:%v%s}간', zh: '持续{buff:%v%s}', de: 'für {buff:%v%s}', fr: 'pendant {buff:%v%s}' },
  guaranteedCrit: { en: 'guaranteed crit ({crit:150%})', vi: 'chắc chắn chí mạng ({crit:150%})', es: 'crítico garantizado ({crit:150%})', pt: 'crítico garantido ({crit:150%})', ja: '確定クリティカル（{crit:150%}）', ko: '확정 치명타 ({crit:150%})', zh: '必定暴击（{crit:150%}）', de: 'garantierter Krit ({crit:150%})', fr: 'critique garanti ({crit:150%})' },
  coins: { en: 'rains {buff:%v%} coins of {dmg:%w%%} each', vi: 'mưa {buff:%v%} xu, mỗi xu {dmg:%w%%}', es: 'lluvia de {buff:%v%} monedas de {dmg:%w%%}', pt: 'chuva de {buff:%v%} moedas de {dmg:%w%%}', ja: '{dmg:%w%%}のコイン{buff:%v%}枚', ko: '{dmg:%w%%} 코인 {buff:%v%}개', zh: '{buff:%v%}枚金币各{dmg:%w%%}', de: '{buff:%v%} Münzen à {dmg:%w%%}', fr: '{buff:%v%} pièces de {dmg:%w%%}' },
  coinStun: { en: 'enemies hit by {debuff:%v%}+ coins are stunned {debuff:%w%s}', vi: 'địch trúng từ {debuff:%v%} xu bị choáng {debuff:%w%s}', es: 'quien reciba {debuff:%v%}+ monedas queda aturdido {debuff:%w%s}', pt: 'quem levar {debuff:%v%}+ moedas fica atordoado {debuff:%w%s}', ja: '{debuff:%v%}枚以上当たると{debuff:%w%s}スタン', ko: '{debuff:%v%}개 이상 맞으면 {debuff:%w%s} 기절', zh: '被{debuff:%v%}枚以上击中眩晕{debuff:%w%s}', de: 'ab {debuff:%v%} Münzen {debuff:%w%s} betäubt', fr: 'dès {debuff:%v%} pièces, étourdi {debuff:%w%s}' },
  everySec: { en: 'Every {buff:%v%s}: ', vi: 'Cứ {buff:%v%s}: ', es: 'Cada {buff:%v%s}: ', pt: 'A cada {buff:%v%s}: ', ja: '{buff:%v%s}ごと：', ko: '{buff:%v%s}마다: ', zh: '每{buff:%v%s}：', de: 'Alle {buff:%v%s}: ', fr: 'Toutes les {buff:%v%s} : ' },
  regen: { en: 'allies in the room regenerate {heal:%v%%} max HP/s', vi: 'đồng đội cùng phòng hồi {heal:%v%%} máu tối đa/s', es: 'los aliados regeneran {heal:%v%%} de salud máxima/s', pt: 'aliados regeneram {heal:%v%%} da vida máxima/s', ja: '同室の味方は毎秒最大HP{heal:%v%%}回復', ko: '같은 방 아군 초당 최대 체력 {heal:%v%%} 회복', zh: '同房间队友每秒回复{heal:%v%%}最大生命', de: 'Verbündete regenerieren {heal:%v%%} max. HP/s', fr: 'les alliés régénèrent {heal:%v%%} PV max/s' },
  killRoomBuff: { en: 'when an ally scores a kill, the room gains +{buff:%v%%} damage for {buff:%w%s} (max {buff:%x%} stacks)', vi: 'đồng đội hạ địch: cả phòng +{buff:%v%%} sát thương trong {buff:%w%s} (tối đa {buff:%x%} tầng)', es: 'al matar un aliado, la sala gana +{buff:%v%%} daño por {buff:%w%s} (máx. {buff:%x%})', pt: 'quando um aliado abate, a sala ganha +{buff:%v%%} dano por {buff:%w%s} (máx. {buff:%x%})', ja: '味方の撃破で部屋全体ダメージ+{buff:%v%%}（{buff:%w%s}、最大{buff:%x%}）', ko: '아군 처치 시 방 전체 피해 +{buff:%v%%} ({buff:%w%s}, 최대 {buff:%x%})', zh: '队友击杀时全房间伤害+{buff:%v%%}持续{buff:%w%s}（最多{buff:%x%}层）', de: 'bei Verbündeten-Kill +{buff:%v%%} Schaden für {buff:%w%s} (max. {buff:%x%})', fr: 'quand un allié tue, la salle gagne +{buff:%v%%} dégâts pendant {buff:%w%s} (max {buff:%x%})' },
  lowHp: { en: 'below {hp:%v%%} HP: +{buff:%w%%} damage', vi: 'máu dưới {hp:%v%%}: +{buff:%w%%} sát thương', es: 'bajo {hp:%v%%} de salud: +{buff:%w%%} daño', pt: 'abaixo de {hp:%v%%} de vida: +{buff:%w%%} dano', ja: 'HP{hp:%v%%}未満でダメージ+{buff:%w%%}', ko: '체력 {hp:%v%%} 미만 시 피해 +{buff:%w%%}', zh: '生命低于{hp:%v%%}时伤害+{buff:%w%%}', de: 'unter {hp:%v%%} HP: +{buff:%w%%} Schaden', fr: 'sous {hp:%v%%} PV : +{buff:%w%%} dégâts' },
  lifesteal: { en: '{heal:%v%%} lifesteal', vi: 'hút máu {heal:%v%%}', es: '{heal:%v%%} de robo de vida', pt: '{heal:%v%%} de roubo de vida', ja: '吸血{heal:%v%%}', ko: '흡혈 {heal:%v%%}', zh: '吸血{heal:%v%%}', de: '{heal:%v%%} Lebensraub', fr: '{heal:%v%%} de vol de vie' },
  killHeal: { en: 'kills heal {heal:%v%%} max HP', vi: 'hạ địch hồi {heal:%v%%} máu tối đa', es: 'matar cura {heal:%v%%} de salud máxima', pt: 'abater cura {heal:%v%%} da vida máxima', ja: '撃破で最大HP{heal:%v%%}回復', ko: '처치 시 최대 체력 {heal:%v%%} 회복', zh: '击杀回复{heal:%v%%}最大生命', de: 'Kills heilen {heal:%v%%} max. HP', fr: 'les kills soignent {heal:%v%%} PV max' },
  marks: { en: 'basic attacks apply ink marks; at {buff:%v%} marks they detonate for {dmg:%w%%} and slow {debuff:%x%%} for {debuff:%y%s}', vi: 'đòn thường gắn dấu mực; đủ {buff:%v%} dấu thì nổ {dmg:%w%%} và làm chậm {debuff:%x%%} trong {debuff:%y%s}', es: 'los básicos aplican marcas; con {buff:%v%} explotan por {dmg:%w%%} y ralentizan {debuff:%x%%} por {debuff:%y%s}', pt: 'básicos aplicam marcas; com {buff:%v%} explodem por {dmg:%w%%} e reduzem {debuff:%x%%} por {debuff:%y%s}', ja: '通常攻撃で墨マーク。{buff:%v%}個で{dmg:%w%%}爆発、{debuff:%x%%}スロウ{debuff:%y%s}', ko: '기본 공격에 잉크 표식. {buff:%v%}개면 {dmg:%w%%} 폭발, {debuff:%x%%} 감속 {debuff:%y%s}', zh: '普攻叠加墨印；{buff:%v%}层时爆炸造成{dmg:%w%%}并减速{debuff:%x%%}持续{debuff:%y%s}', de: 'Basisangriffe markieren; bei {buff:%v%} explodieren sie für {dmg:%w%%} und verlangsamen {debuff:%x%%} für {debuff:%y%s}', fr: 'les attaques de base marquent ; à {buff:%v%} marques, explosion {dmg:%w%%} et ralentissement {debuff:%x%%} pendant {debuff:%y%s}' },
  execute: { en: '+{buff:%v%%} damage vs targets below {hp:%w%%} HP', vi: '+{buff:%v%%} sát thương lên địch dưới {hp:%w%%} máu', es: '+{buff:%v%%} daño contra objetivos bajo {hp:%w%%} de salud', pt: '+{buff:%v%%} dano contra alvos abaixo de {hp:%w%%} de vida', ja: 'HP{hp:%w%%}未満の敵へダメージ+{buff:%v%%}', ko: '체력 {hp:%w%%} 미만 적에게 피해 +{buff:%v%%}', zh: '对生命低于{hp:%w%%}的敌人伤害+{buff:%v%%}', de: '+{buff:%v%%} Schaden gegen Ziele unter {hp:%w%%} HP', fr: '+{buff:%v%%} dégâts contre les cibles sous {hp:%w%%} PV' },
  killMove: { en: 'kills grant +{buff:%v%%} move speed for {buff:%w%s}', vi: 'hạ địch: +{buff:%v%%} tốc chạy trong {buff:%w%s}', es: 'matar da +{buff:%v%%} velocidad por {buff:%w%s}', pt: 'abater dá +{buff:%v%%} velocidade por {buff:%w%s}', ja: '撃破で移動速度+{buff:%v%%}（{buff:%w%s}）', ko: '처치 시 이동 속도 +{buff:%v%%} ({buff:%w%s})', zh: '击杀后移速+{buff:%v%%}持续{buff:%w%s}', de: 'Kills geben +{buff:%v%%} Tempo für {buff:%w%s}', fr: 'les kills donnent +{buff:%v%%} vitesse pendant {buff:%w%s}' },
  hitStacks: { en: 'each hit grants +{buff:%v%%} attack speed (max {buff:%w%} stacks, resets on target change)', vi: 'mỗi đòn trúng +{buff:%v%%} tốc đánh (tối đa {buff:%w%} tầng, đổi mục tiêu mất)', es: 'cada golpe +{buff:%v%%} velocidad de ataque (máx. {buff:%w%}, se reinicia al cambiar de objetivo)', pt: 'cada golpe +{buff:%v%%} velocidade de ataque (máx. {buff:%w%}, reinicia ao trocar de alvo)', ja: '命中ごとに攻撃速度+{buff:%v%%}（最大{buff:%w%}、対象変更でリセット）', ko: '타격마다 공격 속도 +{buff:%v%%} (최대 {buff:%w%}, 대상 변경 시 초기화)', zh: '每次命中攻速+{buff:%v%%}（最多{buff:%w%}层，换目标清零）', de: 'jeder Treffer +{buff:%v%%} Angriffstempo (max. {buff:%w%}, Reset bei Zielwechsel)', fr: 'chaque coup +{buff:%v%%} vitesse d’attaque (max {buff:%w%}, réinitialisé si la cible change)' },
  bugs: { en: 'basic attacks stack bugs; at {buff:%v%} the target crashes: {debuff:%w%s} stun and {magic:%x%%}', vi: 'đòn thường gắn lỗi; đủ {buff:%v%} lỗi địch treo máy: choáng {debuff:%w%s} và {magic:%x%%}', es: 'los básicos acumulan errores; con {buff:%v%} el objetivo se bloquea: aturdido {debuff:%w%s} y {magic:%x%%}', pt: 'básicos acumulam bugs; com {buff:%v%} o alvo trava: atordoado {debuff:%w%s} e {magic:%x%%}', ja: '通常攻撃でバグ蓄積。{buff:%v%}個でフリーズ：{debuff:%w%s}スタンと{magic:%x%%}', ko: '기본 공격에 버그 중첩. {buff:%v%}개면 멈춤: {debuff:%w%s} 기절과 {magic:%x%%}', zh: '普攻叠加故障；{buff:%v%}层时目标死机：眩晕{debuff:%w%s}并造成{magic:%x%%}', de: 'Basisangriffe stapeln Bugs; bei {buff:%v%} stürzt das Ziel ab: {debuff:%w%s} Betäubung und {magic:%x%%}', fr: 'les attaques de base cumulent des bugs ; à {buff:%v%}, la cible plante : étourdie {debuff:%w%s} et {magic:%x%%}' },
  foresight: { en: 'the highest-HP enemy loses {debuff:%v%%} armor for {debuff:%w%s}; basic attacks mark targets (+{debuff:%x%%} damage taken, {debuff:%y%s})', vi: 'địch máu cao nhất −{debuff:%v%%} giáp trong {debuff:%w%s}; đòn thường đánh dấu mục tiêu (+{debuff:%x%%} sát thương nhận, {debuff:%y%s})', es: 'el enemigo con más salud pierde {debuff:%v%%} de armadura por {debuff:%w%s}; los básicos marcan (+{debuff:%x%%} daño recibido, {debuff:%y%s})', pt: 'o inimigo com mais vida perde {debuff:%v%%} de armadura por {debuff:%w%s}; básicos marcam (+{debuff:%x%%} dano recebido, {debuff:%y%s})', ja: '最高HPの敵の防御−{debuff:%v%%}（{debuff:%w%s}）。通常攻撃でマーク（被ダメージ+{debuff:%x%%}、{debuff:%y%s}）', ko: '최고 체력 적 방어력 −{debuff:%v%%} ({debuff:%w%s}). 기본 공격 표식 (받는 피해 +{debuff:%x%%}, {debuff:%y%s})', zh: '生命最高敌人护甲−{debuff:%v%%}持续{debuff:%w%s}；普攻标记目标（承受伤害+{debuff:%x%%}，{debuff:%y%s}）', de: 'der Gegner mit den meisten HP verliert {debuff:%v%%} Rüstung für {debuff:%w%s}; Basisangriffe markieren (+{debuff:%x%%} erlittener Schaden, {debuff:%y%s})', fr: 'l’ennemi avec le plus de PV perd {debuff:%v%%} d’armure pendant {debuff:%w%s} ; les attaques de base marquent (+{debuff:%x%%} dégâts subis, {debuff:%y%s})' },
  compound: { en: 'each kill in the room grants +{buff:%v%%} damage this wave (max +{buff:%w%%})', vi: 'mỗi địch bị hạ trong phòng: +{buff:%v%%} sát thương đợt này (tối đa +{buff:%w%%})', es: 'cada muerte en la sala da +{buff:%v%%} daño esta oleada (máx. +{buff:%w%%})', pt: 'cada abate na sala dá +{buff:%v%%} dano nesta onda (máx. +{buff:%w%%})', ja: '部屋内の撃破ごとにこのウェーブ中ダメージ+{buff:%v%%}（最大+{buff:%w%%}）', ko: '방 안 처치마다 이번 웨이브 피해 +{buff:%v%%} (최대 +{buff:%w%%})', zh: '房间内每次击杀本波伤害+{buff:%v%%}（最多+{buff:%w%%}）', de: 'jeder Kill im Raum gibt +{buff:%v%%} Schaden diese Welle (max. +{buff:%w%%})', fr: 'chaque kill dans la salle donne +{buff:%v%%} dégâts cette vague (max +{buff:%w%%})' },
  viralStacks: { en: 'each hit grants +{buff:%v%%} damage (max {buff:%w%} stacks); at max, the next basic dashes for {dmg:%x%%}', vi: 'mỗi đòn trúng +{buff:%v%%} sát thương (tối đa {buff:%w%} tầng); đầy tầng, đòn kế lao tới gây {dmg:%x%%}', es: 'cada golpe +{buff:%v%%} daño (máx. {buff:%w%}); al máximo, el siguiente básico embiste por {dmg:%x%%}', pt: 'cada golpe +{buff:%v%%} dano (máx. {buff:%w%}); no máximo, o próximo básico avança por {dmg:%x%%}', ja: '命中ごとにダメージ+{buff:%v%%}（最大{buff:%w%}）。最大で次の通常攻撃が突進{dmg:%x%%}', ko: '타격마다 피해 +{buff:%v%%} (최대 {buff:%w%}). 최대 시 다음 기본 공격 돌진 {dmg:%x%%}', zh: '每次命中伤害+{buff:%v%%}（最多{buff:%w%}层）；满层时下次普攻突进造成{dmg:%x%%}', de: 'jeder Treffer +{buff:%v%%} Schaden (max. {buff:%w%}); bei max. stürmt der nächste Basisangriff für {dmg:%x%%}', fr: 'chaque coup +{buff:%v%%} dégâts (max {buff:%w%}) ; au max, la prochaine attaque de base charge pour {dmg:%x%%}' },
  ghost: { en: 'after the skill, the next basic deals +{buff:%v%%} damage and heals {heal:%w%%} max HP', vi: 'sau khi dùng chiêu, đòn thường kế +{buff:%v%%} sát thương và hồi {heal:%w%%} máu tối đa', es: 'tras la habilidad, el siguiente básico hace +{buff:%v%%} daño y cura {heal:%w%%} de salud máxima', pt: 'após a habilidade, o próximo básico causa +{buff:%v%%} dano e cura {heal:%w%%} da vida máxima', ja: 'スキル後、次の通常攻撃はダメージ+{buff:%v%%}、最大HP{heal:%w%%}回復', ko: '스킬 후 다음 기본 공격 피해 +{buff:%v%%}, 최대 체력 {heal:%w%%} 회복', zh: '技能后下次普攻伤害+{buff:%v%%}并回复{heal:%w%%}最大生命', de: 'nach der Fähigkeit macht der nächste Basisangriff +{buff:%v%%} Schaden und heilt {heal:%w%%} max. HP', fr: 'après la compétence, la prochaine attaque de base fait +{buff:%v%%} dégâts et soigne {heal:%w%%} PV max' },
  stealthKill: { en: 'kills grant {buff:%v%s} stealth', vi: 'hạ địch: tàng hình {buff:%v%s}', es: 'matar da sigilo {buff:%v%s}', pt: 'abater dá furtividade {buff:%v%s}', ja: '撃破で{buff:%v%s}透明化', ko: '처치 시 {buff:%v%s} 은신', zh: '击杀后隐身{buff:%v%s}', de: 'Kills geben {buff:%v%s} Tarnung', fr: 'les kills donnent {buff:%v%s} de furtivité' },
  behind: { en: '+{buff:%v%%} damage when striking from behind', vi: '+{buff:%v%%} sát thương khi đánh từ phía sau', es: '+{buff:%v%%} daño al atacar por la espalda', pt: '+{buff:%v%%} dano ao atacar por trás', ja: '背後攻撃でダメージ+{buff:%v%%}', ko: '뒤에서 공격 시 피해 +{buff:%v%%}', zh: '从背后攻击伤害+{buff:%v%%}', de: '+{buff:%v%%} Schaden bei Angriff von hinten', fr: '+{buff:%v%%} dégâts en attaquant par derrière' },
  nthHit: { en: 'every {buff:%v%}rd basic deals ×{dmg:%w%} and knocks back', vi: 'đòn thứ {buff:%v%} gây ×{dmg:%w%} và đẩy lùi', es: 'cada {buff:%v%}º básico hace ×{dmg:%w%} y empuja', pt: 'cada {buff:%v%}º básico causa ×{dmg:%w%} e empurra', ja: '{buff:%v%}回目の通常攻撃は×{dmg:%w%}＋ノックバック', ko: '{buff:%v%}번째 기본 공격 ×{dmg:%w%} + 밀쳐냄', zh: '每第{buff:%v%}次普攻造成×{dmg:%w%}并击退', de: 'jeder {buff:%v%}. Basisangriff ×{dmg:%w%} und Rückstoß', fr: 'chaque {buff:%v%}e attaque de base ×{dmg:%w%} et repousse' },
  bounce: { en: 'basic attacks bounce once for {dmg:%v%%} damage', vi: 'đòn thường nảy 1 lần gây {dmg:%v%%} sát thương', es: 'los básicos rebotan una vez por {dmg:%v%%}', pt: 'básicos ricocheteiam uma vez por {dmg:%v%%}', ja: '通常攻撃が1回跳ねて{dmg:%v%%}', ko: '기본 공격 1회 튕겨 {dmg:%v%%}', zh: '普攻弹射一次造成{dmg:%v%%}', de: 'Basisangriffe springen einmal für {dmg:%v%%}', fr: 'les attaques de base rebondissent une fois pour {dmg:%v%%}' },
  coinDrop: { en: '{buff:%v%%} chance to drop a gold coin', vi: '{buff:%v%%} rơi xu vàng', es: '{buff:%v%%} de soltar una moneda', pt: '{buff:%v%%} de soltar uma moeda', ja: '{buff:%v%%}で金貨ドロップ', ko: '{buff:%v%%} 확률로 금화 드롭', zh: '{buff:%v%%}掉落金币', de: '{buff:%v%%} Chance auf eine Münze', fr: '{buff:%v%%} de lâcher une pièce' },
  basicStun: { en: 'basic attacks stun for {debuff:%v%s}', vi: 'đòn thường gây choáng {debuff:%v%s}', es: 'los básicos aturden {debuff:%v%s}', pt: 'básicos atordoam por {debuff:%v%s}', ja: '通常攻撃で{debuff:%v%s}スタン', ko: '기본 공격 {debuff:%v%s} 기절', zh: '普攻眩晕{debuff:%v%s}', de: 'Basisangriffe betäuben {debuff:%v%s}', fr: 'les attaques de base étourdissent {debuff:%v%s}' },
  basicSlow: { en: 'basic attacks slow by {debuff:%v%%} for {debuff:%w%s}', vi: 'đòn thường làm chậm {debuff:%v%%} trong {debuff:%w%s}', es: 'los básicos ralentizan {debuff:%v%%} por {debuff:%w%s}', pt: 'básicos reduzem {debuff:%v%%} por {debuff:%w%s}', ja: '通常攻撃で{debuff:%v%%}スロウ{debuff:%w%s}', ko: '기본 공격 {debuff:%v%%} 감속 {debuff:%w%s}', zh: '普攻减速{debuff:%v%%}持续{debuff:%w%s}', de: 'Basisangriffe verlangsamen um {debuff:%v%%} für {debuff:%w%s}', fr: 'les attaques de base ralentissent de {debuff:%v%%} pendant {debuff:%w%s}' },
  basicHeal: { en: 'basic attacks heal the most wounded ally for {heal:%v%%}', vi: 'đòn thường hồi {heal:%v%%} cho đồng đội yếu máu nhất', es: 'los básicos curan {heal:%v%%} al aliado más herido', pt: 'básicos curam {heal:%v%%} do aliado mais ferido', ja: '通常攻撃で最も傷ついた味方を{heal:%v%%}回復', ko: '기본 공격으로 가장 다친 아군 {heal:%v%%} 회복', zh: '普攻为受伤最重队友回复{heal:%v%%}', de: 'Basisangriffe heilen den verwundetsten Verbündeten um {heal:%v%%}', fr: 'les attaques de base soignent l’allié le plus blessé de {heal:%v%%}' },
  basicMagic: { en: 'basic attacks deal {magic:%v%%} magic damage', vi: 'đòn thường gây {magic:%v%%} sát thương phép', es: 'los básicos hacen {magic:%v%%} de daño mágico', pt: 'básicos causam {magic:%v%%} de dano mágico', ja: '通常攻撃は{magic:%v%%}魔法ダメージ', ko: '기본 공격 {magic:%v%%} 마법 피해', zh: '普攻造成{magic:%v%%}魔法伤害', de: 'Basisangriffe verursachen {magic:%v%%} Magieschaden', fr: 'les attaques de base infligent {magic:%v%%} de dégâts magiques' },
  aura: { en: 'allies nearby: +{buff:%v%%} attack speed, +{buff:%w%%} damage', vi: 'đồng đội quanh: +{buff:%v%%} tốc đánh, +{buff:%w%%} sát thương', es: 'aliados cercanos: +{buff:%v%%} velocidad, +{buff:%w%%} daño', pt: 'aliados próximos: +{buff:%v%%} velocidade, +{buff:%w%%} dano', ja: '周囲の味方：攻撃速度+{buff:%v%%}、ダメージ+{buff:%w%%}', ko: '주변 아군: 공격 속도 +{buff:%v%%}, 피해 +{buff:%w%%}', zh: '周围队友：攻速+{buff:%v%%}，伤害+{buff:%w%%}', de: 'Verbündete in der Nähe: +{buff:%v%%} Tempo, +{buff:%w%%} Schaden', fr: 'alliés proches : +{buff:%v%%} vitesse, +{buff:%w%%} dégâts' },
  deathStun: { en: 'on death, nearby allies are stunned {debuff:%v%s}', vi: 'khi ngã, đồng đội quanh bị choáng {debuff:%v%s}', es: 'al morir, los aliados cercanos quedan aturdidos {debuff:%v%s}', pt: 'ao cair, aliados próximos ficam atordoados {debuff:%v%s}', ja: '倒れると周囲の味方が{debuff:%v%s}スタン', ko: '쓰러지면 주변 아군 {debuff:%v%s} 기절', zh: '倒下时周围队友眩晕{debuff:%v%s}', de: 'beim Tod werden Verbündete {debuff:%v%s} betäubt', fr: 'à sa mort, les alliés proches sont étourdis {debuff:%v%s}' },
  disguise: { en: 'untargetable for the first {buff:%v%s}; first hit ×{dmg:%w%}', vi: 'không bị đánh trong {buff:%v%s} đầu; đòn đầu ×{dmg:%w%}', es: 'intocable los primeros {buff:%v%s}; primer golpe ×{dmg:%w%}', pt: 'intocável nos primeiros {buff:%v%s}; primeiro golpe ×{dmg:%w%}', ja: '最初の{buff:%v%s}は無敵。初撃×{dmg:%w%}', ko: '처음 {buff:%v%s}간 공격 불가. 첫 타격 ×{dmg:%w%}', zh: '最初{buff:%v%s}不可被攻击；首击×{dmg:%w%}', de: 'erste {buff:%v%s} nicht angreifbar; erster Treffer ×{dmg:%w%}', fr: 'inciblable les {buff:%v%s} premières ; premier coup ×{dmg:%w%}' },
  bossPhases: { en: 'every {hp:%v%%} HP lost: +{buff:%w%%} damage and summons {buff:%x%} Tax Officers', vi: 'mỗi {hp:%v%%} máu mất: +{buff:%w%%} sát thương và gọi {buff:%x%} Nhân Viên Thuế', es: 'cada {hp:%v%%} de salud perdida: +{buff:%w%%} daño y convoca {buff:%x%} recaudadores', pt: 'a cada {hp:%v%%} de vida perdida: +{buff:%w%%} dano e convoca {buff:%x%} fiscais', ja: 'HP{hp:%v%%}失うごとにダメージ+{buff:%w%%}、税務員{buff:%x%}人召喚', ko: '체력 {hp:%v%%} 잃을 때마다 피해 +{buff:%w%%}, 세무 직원 {buff:%x%}명 소환', zh: '每损失{hp:%v%%}生命：伤害+{buff:%w%%}并召唤{buff:%x%}名税务员', de: 'alle {hp:%v%%} verlorene HP: +{buff:%w%%} Schaden und {buff:%x%} Steuerbeamte', fr: 'tous les {hp:%v%%} PV perdus : +{buff:%w%%} dégâts et {buff:%x%} percepteurs' },
  bossBurn: { en: 'below {hp:%v%%} HP, attacks burn for +{magic:%w%%} magic damage', vi: 'máu dưới {hp:%v%%}, đòn đánh cháy thêm {magic:%w%%} sát thương phép', es: 'bajo {hp:%v%%} de salud, quema +{magic:%w%%} de daño mágico', pt: 'abaixo de {hp:%v%%} de vida, queima +{magic:%w%%} de dano mágico', ja: 'HP{hp:%v%%}未満で攻撃に炎上+{magic:%w%%}魔法ダメージ', ko: '체력 {hp:%v%%} 미만 시 공격에 화염 +{magic:%w%%} 마법 피해', zh: '生命低于{hp:%v%%}时攻击附带{magic:%w%%}魔法燃烧伤害', de: 'unter {hp:%v%%} HP brennen Angriffe für +{magic:%w%%} Magieschaden', fr: 'sous {hp:%v%%} PV, les attaques brûlent +{magic:%w%%} dégâts magiques' },
  revive: { en: 'once per wave, escapes at 0 HP and returns at full HP after {buff:%v%s}', vi: 'mỗi đợt 1 lần: máu về 0 thì trốn {buff:%v%s} rồi quay lại đầy máu', es: 'una vez por oleada escapa con 0 de salud y vuelve lleno tras {buff:%v%s}', pt: 'uma vez por onda escapa com 0 de vida e volta cheio após {buff:%v%s}', ja: 'ウェーブごとに1回、HP0で逃げ{buff:%v%s}後に全回復で復帰', ko: '웨이브당 1회, 체력 0에서 도망 후 {buff:%v%s} 뒤 풀피 복귀', zh: '每波一次：生命归零时逃走，{buff:%v%s}后满血返回', de: 'einmal pro Welle flieht es bei 0 HP und kehrt nach {buff:%v%s} voll zurück', fr: 'une fois par vague, fuit à 0 PV et revient plein après {buff:%v%s}' },
  stacksToCast: { en: 'also casts at {buff:%v%} stacks', vi: 'đủ {buff:%v%} cộng dồn cũng tung chiêu', es: 'también se lanza con {buff:%v%} acumulaciones', pt: 'também lança com {buff:%v%} acúmulos', ja: '{buff:%v%}スタックでも発動', ko: '{buff:%v%} 중첩 시에도 발동', zh: '达到{buff:%v%}层时也可释放', de: 'wirkt auch bei {buff:%v%} Stapeln', fr: 'se lance aussi à {buff:%v%} cumuls' },
  nthSlow: { en: 'every {buff:%v%}rd basic attack slows by {debuff:%w%%} for {debuff:%x%s}', vi: 'đòn thứ {buff:%v%} làm chậm {debuff:%w%%} trong {debuff:%x%s}', es: 'cada {buff:%v%}º básico ralentiza {debuff:%w%%} por {debuff:%x%s}', pt: 'cada {buff:%v%}º básico reduz {debuff:%w%%} por {debuff:%x%s}', ja: '{buff:%v%}回目の通常攻撃で{debuff:%w%%}スロウ{debuff:%x%s}', ko: '{buff:%v%}번째 기본 공격 {debuff:%w%%} 감속 {debuff:%x%s}', zh: '每第{buff:%v%}次普攻减速{debuff:%w%%}持续{debuff:%x%s}', de: 'jeder {buff:%v%}. Basisangriff verlangsamt um {debuff:%w%%} für {debuff:%x%s}', fr: 'chaque {buff:%v%}e attaque de base ralentit de {debuff:%w%%} pendant {debuff:%x%s}' },
  basicSlowChance: { en: 'basic attacks have a {buff:%v%%} chance to slow by {debuff:%w%%} for {debuff:%x%s}', vi: 'đòn thường có {buff:%v%%} làm chậm {debuff:%w%%} trong {debuff:%x%s}', es: 'los básicos tienen {buff:%v%%} de ralentizar {debuff:%w%%} por {debuff:%x%s}', pt: 'básicos têm {buff:%v%%} de reduzir {debuff:%w%%} por {debuff:%x%s}', ja: '通常攻撃に{buff:%v%%}で{debuff:%w%%}スロウ{debuff:%x%s}', ko: '기본 공격 {buff:%v%%} 확률로 {debuff:%w%%} 감속 {debuff:%x%s}', zh: '普攻有{buff:%v%%}几率减速{debuff:%w%%}持续{debuff:%x%s}', de: 'Basisangriffe verlangsamen mit {buff:%v%%} Chance um {debuff:%w%%} für {debuff:%x%s}', fr: 'les attaques de base ont {buff:%v%%} de ralentir de {debuff:%w%%} pendant {debuff:%x%s}' },
  healStacks: { en: 'each heal grants the healed ally +{buff:%v%%} attack speed for {buff:%w%s} (max {buff:%x%} stacks)', vi: 'mỗi lần hồi máu: đồng đội được hồi +{buff:%v%%} tốc đánh trong {buff:%w%s} (tối đa {buff:%x%} tầng)', es: 'cada curación da +{buff:%v%%} velocidad de ataque por {buff:%w%s} (máx. {buff:%x%})', pt: 'cada cura dá +{buff:%v%%} velocidade de ataque por {buff:%w%s} (máx. {buff:%x%})', ja: '回復ごとに味方の攻撃速度+{buff:%v%%}（{buff:%w%s}、最大{buff:%x%}）', ko: '회복마다 아군 공격 속도 +{buff:%v%%} ({buff:%w%s}, 최대 {buff:%x%})', zh: '每次治疗使队友攻速+{buff:%v%%}持续{buff:%w%s}（最多{buff:%x%}层）', de: 'jede Heilung gibt +{buff:%v%%} Angriffstempo für {buff:%w%s} (max. {buff:%x%})', fr: 'chaque soin donne +{buff:%v%%} vitesse d’attaque pendant {buff:%w%s} (max {buff:%x%})' },
  hitShield: { en: 'every {buff:%v%} hits taken grants a shield of {shield:%w%%} max HP for {shield:%x%s}', vi: 'cứ chịu {buff:%v%} đòn: nhận khiên {shield:%w%%} máu tối đa trong {shield:%x%s}', es: 'cada {buff:%v%} golpes recibidos: escudo de {shield:%w%%} de salud máxima por {shield:%x%s}', pt: 'a cada {buff:%v%} golpes recebidos: escudo de {shield:%w%%} da vida máxima por {shield:%x%s}', ja: '{buff:%v%}回被弾ごとに最大HP{shield:%w%%}シールド{shield:%x%s}', ko: '{buff:%v%}회 피격마다 최대 체력 {shield:%w%%} 보호막 {shield:%x%s}', zh: '每受{buff:%v%}次攻击获得{shield:%w%%}最大生命护盾持续{shield:%x%s}', de: 'alle {buff:%v%} erlittenen Treffer: Schild von {shield:%w%%} max. HP für {shield:%x%s}', fr: 'tous les {buff:%v%} coups subis : bouclier de {shield:%w%%} PV max pendant {shield:%x%s}' },
  intervalHeal: { en: 'heals the most wounded ally for {heal:%v%%} max HP', vi: 'hồi {heal:%v%%} máu tối đa cho đồng đội yếu máu nhất', es: 'cura {heal:%v%%} de salud máxima al aliado más herido', pt: 'cura {heal:%v%%} da vida máxima do aliado mais ferido', ja: '最も傷ついた味方を最大HP{heal:%v%%}回復', ko: '가장 다친 아군 최대 체력 {heal:%v%%} 회복', zh: '为受伤最重队友回复{heal:%v%%}最大生命', de: 'heilt den verwundetsten Verbündeten um {heal:%v%%} max. HP', fr: 'soigne l’allié le plus blessé de {heal:%v%%} PV max' },
  intervalHealAspd: { en: 'and grants +{buff:%v%%} attack speed for {buff:%w%s}', vi: 'và +{buff:%v%%} tốc đánh trong {buff:%w%s}', es: 'y da +{buff:%v%%} velocidad de ataque por {buff:%w%s}', pt: 'e dá +{buff:%v%%} velocidade de ataque por {buff:%w%s}', ja: 'さらに攻撃速度+{buff:%v%%}（{buff:%w%s}）', ko: '공격 속도 +{buff:%v%%} ({buff:%w%s})', zh: '并使攻速+{buff:%v%%}持续{buff:%w%s}', de: 'und gibt +{buff:%v%%} Angriffstempo für {buff:%w%s}', fr: 'et donne +{buff:%v%%} vitesse d’attaque pendant {buff:%w%s}' },
  allyLowHpAspd: { en: 'allies below {hp:%v%%} HP gain +{buff:%w%%} attack speed', vi: 'đồng đội dưới {hp:%v%%} máu: +{buff:%w%%} tốc đánh', es: 'los aliados bajo {hp:%v%%} de salud ganan +{buff:%w%%} velocidad de ataque', pt: 'aliados abaixo de {hp:%v%%} de vida ganham +{buff:%w%%} velocidade de ataque', ja: 'HP{hp:%v%%}未満の味方は攻撃速度+{buff:%w%%}', ko: '체력 {hp:%v%%} 미만 아군 공격 속도 +{buff:%w%%}', zh: '生命低于{hp:%v%%}的队友攻速+{buff:%w%%}', de: 'Verbündete unter {hp:%v%%} HP erhalten +{buff:%w%%} Angriffstempo', fr: 'les alliés sous {hp:%v%%} PV gagnent +{buff:%w%%} vitesse d’attaque' },
  dmgDown: { en: 'enemies deal −{debuff:%v%%} damage for {debuff:%w%s}', vi: 'địch gây −{debuff:%v%%} sát thương trong {debuff:%w%s}', es: 'los enemigos hacen −{debuff:%v%%} daño por {debuff:%w%s}', pt: 'inimigos causam −{debuff:%v%%} dano por {debuff:%w%s}', ja: '敵の与ダメージ−{debuff:%v%%}（{debuff:%w%s}）', ko: '적 피해 −{debuff:%v%%} ({debuff:%w%s})', zh: '敌人伤害−{debuff:%v%%}持续{debuff:%w%s}', de: 'Gegner verursachen −{debuff:%v%%} Schaden für {debuff:%w%s}', fr: 'les ennemis infligent −{debuff:%v%%} dégâts pendant {debuff:%w%s}' },
  allyAspd: { en: 'allies +{buff:%v%%} attack speed for {buff:%w%s}', vi: 'đồng đội +{buff:%v%%} tốc đánh trong {buff:%w%s}', es: 'aliados +{buff:%v%%} velocidad de ataque por {buff:%w%s}', pt: 'aliados +{buff:%v%%} velocidade de ataque por {buff:%w%s}', ja: '味方の攻撃速度+{buff:%v%%}（{buff:%w%s}）', ko: '아군 공격 속도 +{buff:%v%%} ({buff:%w%s})', zh: '队友攻速+{buff:%v%%}持续{buff:%w%s}', de: 'Verbündete +{buff:%v%%} Angriffstempo für {buff:%w%s}', fr: 'alliés +{buff:%v%%} vitesse d’attaque pendant {buff:%w%s}' },
  healTargets: { en: 'heals the {buff:%v%} most wounded allies', vi: 'hồi cho {buff:%v%} đồng đội yếu máu nhất', es: 'cura a los {buff:%v%} aliados más heridos', pt: 'cura os {buff:%v%} aliados mais feridos', ja: '最も傷ついた味方{buff:%v%}人を回復', ko: '가장 다친 아군 {buff:%v%}명 회복', zh: '治疗受伤最重的{buff:%v%}名队友', de: 'heilt die {buff:%v%} verwundetsten Verbündeten', fr: 'soigne les {buff:%v%} alliés les plus blessés' },
  cleanse: { en: 'cleanses slows', vi: 'giải làm chậm', es: 'limpia ralentizaciones', pt: 'remove reduções', ja: 'スロウ解除', ko: '감속 해제', zh: '解除减速', de: 'entfernt Verlangsamungen', fr: 'dissipe les ralentissements' },
  healOnKill: { en: 'a kill heals {heal:%v%%} max HP', vi: 'hạ địch hồi {heal:%v%%} máu tối đa', es: 'matar cura {heal:%v%%} de salud máxima', pt: 'abater cura {heal:%v%%} da vida máxima', ja: '撃破で最大HP{heal:%v%%}回復', ko: '처치 시 최대 체력 {heal:%v%%} 회복', zh: '击杀回复{heal:%v%%}最大生命', de: 'ein Kill heilt {heal:%v%%} max. HP', fr: 'un kill soigne {heal:%v%%} PV max' },
  auraAspdOnly: { en: 'allies in the room: +{buff:%v%%} attack speed', vi: 'đồng đội cùng phòng: +{buff:%v%%} tốc đánh', es: 'aliados en la sala: +{buff:%v%%} velocidad de ataque', pt: 'aliados na sala: +{buff:%v%%} velocidade de ataque', ja: '同室の味方：攻撃速度+{buff:%v%%}', ko: '같은 방 아군: 공격 속도 +{buff:%v%%}', zh: '同房间队友：攻速+{buff:%v%%}', de: 'Verbündete im Raum: +{buff:%v%%} Angriffstempo', fr: 'alliés dans la salle : +{buff:%v%%} vitesse d’attaque' },
  manaNote: { en: 'Costs {mana:%v%} mana (≈{mana:%w%s} to charge).', vi: 'Tốn {mana:%v%} mana (tích khoảng {mana:%w%s}).', es: 'Cuesta {mana:%v%} de maná (≈{mana:%w%s} de carga).', pt: 'Custa {mana:%v%} de mana (≈{mana:%w%s} para carregar).', ja: 'マナ{mana:%v%}消費（約{mana:%w%s}で溜まる）。', ko: '마나 {mana:%v%} 소모 (약 {mana:%w%s} 충전).', zh: '消耗{mana:%v%}法力（约{mana:%w%s}蓄满）。', de: 'Kostet {mana:%v%} Mana (≈{mana:%w%s} Ladezeit).', fr: 'Coûte {mana:%v%} de mana (≈{mana:%w%s} de charge).' },
};

function fill(tpl: string, v?: number | string, w?: number | string, x?: number | string, y?: number | string): string {
  return tpl
    .replace('%v%', String(v ?? ''))
    .replace('%w%', String(w ?? ''))
    .replace('%x%', String(x ?? ''))
    .replace('%y%', String(y ?? ''));
}

function clause(key: ClauseKey, lang: Language, v?: number | string, w?: number | string, x?: number | string, y?: number | string): string {
  return fill(C[key][lang] ?? C[key].en, v, w, x, y);
}

export function describeSkill(skill: SkillDef, manaCap: number, lang: Language): string {
  const parts: string[] = [];
  if (skill.coins && skill.dmgPctAtk) {
    parts.push(clause('coins', lang, skill.coins, skill.dmgPctAtk));
    if (skill.stunCoinThreshold && skill.stunSec) parts.push(clause('coinStun', lang, skill.stunCoinThreshold, skill.stunSec));
  } else {
    if (skill.dmgPctAtk) parts.push(clause('dmgAtk', lang, skill.dmgPctAtk));
    if (skill.dmgPctMatk) parts.push(clause('dmgMatk', lang, skill.dmgPctMatk));
    if (skill.hits && skill.hits > 1) parts.push(clause('hits', lang, skill.hits));
    if (skill.lastHitMult) parts.push(clause('lastHit', lang, skill.lastHitMult));
    if (skill.guaranteedCrit) parts.push(clause('guaranteedCrit', lang));
    if (skill.radius) parts.push(clause('radius', lang, skill.radius));
    if (skill.tickPctAtk && skill.tickSec) parts.push(clause('tick', lang, skill.tickPctAtk, skill.tickSec));
    if (skill.tickPctMatk && skill.tickSec) parts.push(clause('tick', lang, skill.tickPctMatk, skill.tickSec).replace('{dmg:', '{magic:'));
  }
  if (skill.durationSec) parts.push(clause('duration', lang, skill.durationSec));
  if (skill.healPctMatk) parts.push(clause('healMatk', lang, skill.healPctMatk));
  if (skill.healPctMaxHp) parts.push(clause('healMaxHp', lang, skill.healPctMaxHp));
  if (skill.healPctMissingHp) parts.push(clause('healMissing', lang, skill.healPctMissingHp));
  if (skill.shieldFlatBase) parts.push(clause('shieldFlat', lang, skill.shieldFlatBase, skill.shieldSec ?? 0));
  if (skill.shieldPctMaxHp) parts.push(clause('shieldPct', lang, skill.shieldPctMaxHp, skill.shieldSec ?? 0));
  if (skill.selfAspdBuffPct) parts.push(clause('selfAspd', lang, skill.selfAspdBuffPct, skill.selfAspdBuffSec ?? 0));
  if (skill.allyDmgBuffPct) parts.push(clause('allyBuff', lang, skill.allyDmgBuffPct, skill.allyCritBuffPct ?? 0));
  if (skill.enemyArmorShredPct) parts.push(clause('shred', lang, skill.enemyArmorShredPct));
  if (skill.markDmgTakenPct) parts.push(clause('mark', lang, skill.markDmgTakenPct, skill.markSec ?? 0));
  if (skill.slowPct) parts.push(clause('slow', lang, skill.slowPct, skill.slowSec ?? skill.durationSec ?? 0));
  if (skill.stunSec && !skill.coins) parts.push(clause('stun', lang, skill.stunSec));
  if (skill.manaRefundPctOnKill) parts.push(clause('refund', lang, skill.manaRefundPctOnKill));
  if (skill.healOnKillPctMaxHp) parts.push(clause('healOnKill', lang, skill.healOnKillPctMaxHp));
  if (skill.healTargets) parts.push(clause('healTargets', lang, skill.healTargets));
  if (skill.allyAspdBuffPct) parts.push(clause('allyAspd', lang, skill.allyAspdBuffPct, skill.allyAspdBuffSec ?? 0));
  if (skill.enemyDmgDownPct) parts.push(clause('dmgDown', lang, skill.enemyDmgDownPct, skill.enemyDmgDownSec ?? 0));
  if (skill.cleanseSlow) parts.push(clause('cleanse', lang));
  if (skill.stacksToCast) parts.push(clause('stacksToCast', lang, skill.stacksToCast));
  const body = parts.filter(Boolean).join(', ');
  const note = clause('manaNote', lang, manaCap, manaCap);
  return (body ? body.charAt(0).toUpperCase() + body.slice(1) + '. ' : '') + note;
}

export function describePassive(p: PassiveDef, lang: Language): string {
  const parts: string[] = [];
  const prefix = p.intervalSec ? clause('everySec', lang, p.intervalSec) : '';
  if (p.aspdBuffPct && p.healPctMaxHp && p.intervalSec) {
    parts.push(clause('selfAspd', lang, p.aspdBuffPct, p.aspdBuffSec ?? 0) + ', ' + clause('healMaxHp', lang, p.healPctMaxHp));
  } else if (p.shieldPctMaxHp && p.intervalSec) {
    parts.push(clause('shieldPct', lang, p.shieldPctMaxHp, p.intervalSec));
  }
  if (p.allyRegenPctMaxHpPerSec) parts.push(clause('regen', lang, p.allyRegenPctMaxHpPerSec));
  if (p.allyLowHpAspdPct) parts.push(clause('allyLowHpAspd', lang, p.allyLowHpThresholdPct ?? 30, p.allyLowHpAspdPct));
  if (p.healPctMaxHp && p.intervalSec && !p.aspdBuffPct) {
    parts.push(clause('intervalHeal', lang, p.healPctMaxHp));
    if (p.intervalHealAspdPct) parts.push(clause('intervalHealAspd', lang, p.intervalHealAspdPct, p.intervalHealAspdSec ?? 0));
    if (p.cleanseSlow) parts.push(clause('cleanse', lang));
  }
  if (p.nthSlowPct) parts.push(clause('nthSlow', lang, p.everyNthHitN ?? 3, p.nthSlowPct, p.nthSlowSec ?? 0) + (p.nthShredPct ? ', ' + clause('shred', lang, p.nthShredPct) : ''));
  if (p.basicSlowChancePct) parts.push(clause('basicSlowChance', lang, p.basicSlowChancePct, p.basicSlowPct ?? 0, p.basicSlowSec ?? 0));
  if (p.healAspdStackPct) parts.push(clause('healStacks', lang, p.healAspdStackPct, p.healAspdStackSec ?? 0, p.healAspdStackMax ?? 0));
  if (p.hitShieldN) parts.push(clause('hitShield', lang, p.hitShieldN, p.hitShieldPct ?? 0, p.hitShieldSec ?? 0));
  if (p.basicHealPctMatk) parts.push(clause('basicHeal', lang, p.basicHealPctMatk));
  if (p.basicDmgPctMatk) parts.push(clause('basicMagic', lang, p.basicDmgPctMatk));
  else if (p.basicMagic) parts.push(clause('basicMagic', lang, 100));
  if (p.killRoomDmgBuffPct) parts.push(clause('killRoomBuff', lang, p.killRoomDmgBuffPct, p.killRoomDmgBuffSec ?? 0, p.killRoomDmgBuffStacks ?? 0));
  if (p.lowHpDmgBuffPct) parts.push(clause('lowHp', lang, p.lowHpThresholdPct ?? 0, p.lowHpDmgBuffPct));
  if (p.lifestealPct) parts.push(clause('lifesteal', lang, p.lifestealPct));
  if (p.killHealPctMaxHp) parts.push(clause('killHeal', lang, p.killHealPctMaxHp));
  if (p.everyNthHitN) parts.push(clause('nthHit', lang, p.everyNthHitN, p.everyNthHitMult ?? 2));
  if (p.markStacks) parts.push(clause('marks', lang, p.markStacks, p.markDetonatePctAtk ?? 0, p.markSlowPct ?? 0, p.markSlowSec ?? 0));
  if (p.executeBonusPct) parts.push(clause('execute', lang, p.executeBonusPct, p.executeThresholdPct ?? 0));
  if (p.killMoveBuffPct) parts.push(clause('killMove', lang, p.killMoveBuffPct, p.killMoveBuffSec ?? 0));
  if (p.hitAspdStackPct) parts.push(clause('hitStacks', lang, p.hitAspdStackPct, p.hitAspdStackMax ?? 0));
  if (p.bugStacks) parts.push(clause('bugs', lang, p.bugStacks, p.bugStunSec ?? 0, p.bugDmgPctMatk ?? 0));
  if (p.armorShredPct) parts.push(clause('foresight', lang, p.armorShredPct, p.armorShredSec ?? 0, p.markDmgTakenPct ?? 10, p.markSec ?? 3));
  if (p.killDmgStackPct) parts.push(clause('compound', lang, p.killDmgStackPct, p.killDmgStackMaxPct ?? 0));
  if (p.bouncePct) parts.push(clause('bounce', lang, p.bouncePct));
  if (p.coinDropChance) parts.push(clause('coinDrop', lang, p.coinDropChance));
  if (p.stackDmgPct) parts.push(clause('viralStacks', lang, p.stackDmgPct, p.stackMax ?? 0, p.stackDashPctAtk ?? 0));
  if (p.empoweredNextPct) parts.push(clause('ghost', lang, p.empoweredNextPct, p.empoweredHealPctMaxHp ?? 0));
  if (p.stealthSec) parts.push(clause('stealthKill', lang, p.stealthSec));
  if (p.behindBonusPct) parts.push(clause('behind', lang, p.behindBonusPct));
  if (p.basicStunSec) parts.push(clause('basicStun', lang, p.basicStunSec));
  if (p.basicSlowPct) parts.push(clause('basicSlow', lang, p.basicSlowPct, p.basicSlowSec ?? 0));
  if (p.auraAspdPct && p.auraDmgPct) parts.push(clause('aura', lang, p.auraAspdPct, p.auraDmgPct));
  else if (p.auraAspdPct) parts.push(clause('auraAspdOnly', lang, p.auraAspdPct));
  if (p.deathStunAlliesSec) parts.push(clause('deathStun', lang, p.deathStunAlliesSec));
  if (p.stealthEntrySec) parts.push(clause('disguise', lang, p.stealthEntrySec, p.firstHitMult ?? 2));
  if (p.bossPhaseHpStepPct) parts.push(clause('bossPhases', lang, p.bossPhaseHpStepPct, p.bossPhaseDmgPct ?? 0, p.bossSummonCount ?? 0));
  if (p.bossBurnPct) parts.push(clause('bossBurn', lang, p.bossBurnThresholdPct ?? 0, p.bossBurnPct));
  if (p.reviveOnce) parts.push(clause('revive', lang, 3));
  const body = parts.filter(Boolean).join('; ');
  if (!body) return '';
  return prefix + body.charAt(0).toUpperCase() + body.slice(1) + '.';
}

// Skill / passive display names (9 languages). English names double as the
// fallback for any language not listed.
const PET_NAMES = {
  coin_collect: { en: 'Coin Collector', vi: 'Nhặt Xu', es: 'Recolectora', pt: 'Coletor', ja: 'コイン回収', ko: '동전 수집', zh: '拾币', de: 'Münzsammler', fr: 'Ramasse-Pièces' },
  nine_lives: { en: 'Nine Lives', vi: 'Chín Mạng', es: 'Nueve Vidas', pt: 'Nove Vidas', ja: '九つの命', ko: '아홉 목숨', zh: '九条命', de: 'Neun Leben', fr: 'Neuf Vies' },
};
export const SKILL_NAMES: Record<string, Partial<Record<Language, string>>> = {
  gate_heal: { en: 'Gate Rally', vi: 'Tiếp Sức Cổng', es: 'Impulso de Puerta', pt: 'Impulso do Portão', ja: 'ゲートラリー', ko: '게이트 랠리', zh: '大门鼓舞', de: 'Tor-Rallye', fr: 'Ralliement du Portail' },
  steel_bastion: { en: 'Steel Bastion', vi: 'Thành Thép', es: 'Bastión de Acero', pt: 'Bastião de Aço', ja: '鋼の城壁', ko: '강철 성벽', zh: '钢铁堡垒', de: 'Stahlbastion', fr: 'Bastion d’Acier' },
  welcome_aura: { en: 'Welcome Aura', vi: 'Hào Quang Chào Đón', es: 'Aura de Bienvenida', pt: 'Aura de Boas-Vindas', ja: '歓迎オーラ', ko: '환영 오라', zh: '迎宾光环', de: 'Willkommens-Aura', fr: 'Aura d’Accueil' },
  morale_boost: { en: 'Morale Boost', vi: 'Lên Tinh Thần', es: 'Subidón de Moral', pt: 'Impulso de Moral', ja: '士気高揚', ko: '사기 진작', zh: '士气高涨', de: 'Moral-Boost', fr: 'Boost de Moral' },
  total_counter: { en: 'Total Counter', vi: 'Phản Công Tổng Lực', es: 'Contraataque Total', pt: 'Contra-Ataque Total', ja: '総反撃', ko: '총반격', zh: '总反击', de: 'Totaler Konter', fr: 'Contre-Attaque Totale' },
  paper_storm: { en: 'Paper Storm', vi: 'Bão Giấy', es: 'Tormenta de Papel', pt: 'Tempestade de Papel', ja: '紙の嵐', ko: '종이 폭풍', zh: '纸张风暴', de: 'Papiersturm', fr: 'Tempête de Papier' },
  charm_deal: { en: 'Charm Deal', vi: 'Bắt Tay Vàng', es: 'Trato Dorado', pt: 'Acordo Dourado', ja: '黄金の握手', ko: '황금 악수', zh: '黄金握手', de: 'Goldener Handschlag', fr: 'Poignée d’Or' },
  closing_call: { en: 'Closing Call', vi: 'Cuộc Gọi Chốt', es: 'Llamada Final', pt: 'Ligação Final', ja: 'クロージングコール', ko: '클로징 콜', zh: '成交电话', de: 'Abschluss-Anruf', fr: 'Appel Final' },
  firewall: { en: 'Firewall', vi: 'Tường Lửa', es: 'Cortafuegos', pt: 'Firewall', ja: 'ファイアウォール', ko: '방화벽', zh: '防火墙', de: 'Firewall', fr: 'Pare-feu' },
  master_plan: { en: 'Master Plan', vi: 'Kế Hoạch Tổng', es: 'Plan Maestro', pt: 'Plano Mestre', ja: 'マスタープラン', ko: '마스터 플랜', zh: '总体计划', de: 'Masterplan', fr: 'Plan Directeur' },
  golden_ledger: { en: 'Golden Ledger', vi: 'Sổ Vàng', es: 'Libro Dorado', pt: 'Livro Dourado', ja: '黄金の台帳', ko: '황금 장부', zh: '黄金账本', de: 'Goldenes Hauptbuch', fr: 'Grand Livre d’Or' },
  viral_wave: { en: 'Viral Wave', vi: 'Sóng Viral', es: 'Ola Viral', pt: 'Onda Viral', ja: 'バイラルウェーブ', ko: '바이럴 웨이브', zh: '病毒浪潮', de: 'Virale Welle', fr: 'Vague Virale' },
  silent_order: { en: 'Silent Order', vi: 'Lệnh Ngầm', es: 'Orden Silenciosa', pt: 'Ordem Silenciosa', ja: 'サイレントオーダー', ko: '사일런트 오더', zh: '密令', de: 'Stiller Befehl', fr: 'Ordre Silencieux' },
  shredder_vortex: { en: 'Shredder Vortex', vi: 'Lốc Máy Hủy Giấy', es: 'Vórtice Triturador', pt: 'Vórtice Triturador', ja: 'シュレッダー渦', ko: '파쇄 소용돌이', zh: '碎纸漩涡', de: 'Schredder-Wirbel', fr: 'Vortex Broyeur' },
  slam_latch: { en: 'Slam the Latch', vi: 'Sập Chốt', es: 'Portazo', pt: 'Batida do Trinco', ja: 'ラッチ叩き', ko: '걸쇠 내리찍기', zh: '拍门闩', de: 'Riegelhieb', fr: 'Coup de Verrou' },
  badge_rain: { en: 'Badge Rain', vi: 'Mưa Thẻ Khách', es: 'Lluvia de Credenciales', pt: 'Chuva de Crachás', ja: '来客証の雨', ko: '방문증 비', zh: '访客牌雨', de: 'Ausweisregen', fr: 'Pluie de Badges' },
  slam_safe: { en: 'Slam the Safe', vi: 'Đóng Két', es: 'Cierre de Caja', pt: 'Fecha Cofre', ja: '金庫閉め', ko: '금고 닫기', zh: '关保险箱', de: 'Tresor zu', fr: 'Ferme le Coffre' },
  balance_books: { en: 'Balance the Books', vi: 'Cân Đối Sổ', es: 'Cuadre de Cuentas', pt: 'Fecha as Contas', ja: '帳尻合わせ', ko: '장부 맞추기', zh: '对账', de: 'Bilanz', fr: 'Équilibre des Comptes' },
  chair_spin: { en: 'Chair Spin', vi: 'Quay Ghế', es: 'Giro de Silla', pt: 'Giro da Cadeira', ja: '椅子回し', ko: '의자 돌리기', zh: '转椅旋风', de: 'Stuhldreh', fr: 'Tour de Chaise' },
  quick_aid: { en: 'Quick Aid', vi: 'Sơ Cứu Nhanh', es: 'Auxilio Rápido', pt: 'Socorro Rápido', ja: '応急手当', ko: '응급처치', zh: '快速急救', de: 'Erste Hilfe', fr: 'Secours Rapide' },
  clearance_slam: { en: 'Clearance Slam', vi: 'Xả Hàng', es: 'Liquidación', pt: 'Liquidação', ja: '在庫一掃', ko: '재고 정리', zh: '清仓拍', de: 'Ausverkauf', fr: 'Déstockage' },
  cable_sweep: { en: 'Cable Sweep', vi: 'Quật Cáp', es: 'Latigazo de Cable', pt: 'Chicotada de Cabo', ja: 'ケーブル薙ぎ', ko: '케이블 휘두르기', zh: '网线横扫', de: 'Kabelhieb', fr: 'Coup de Câble' },
  cool_breeze: { en: 'Cool Breeze', vi: 'Gió Mát', es: 'Brisa Fresca', pt: 'Brisa Fresca', ja: '涼風', ko: '시원한 바람', zh: '凉风', de: 'Kühle Brise', fr: 'Brise Fraîche' },
  plant_billboard: { en: 'Plant the Billboard', vi: 'Dựng Biển', es: 'Levanta el Cartel', pt: 'Levanta o Outdoor', ja: '看板立て', ko: '광고판 세우기', zh: '立广告牌', de: 'Tafel aufstellen', fr: 'Pose le Panneau' },
  tea_service: { en: 'Tea Service', vi: 'Mời Trà', es: 'Servicio de Té', pt: 'Serviço de Chá', ja: 'お茶どうぞ', ko: '차 대접', zh: '请喝茶', de: 'Teezeit', fr: 'Service du Thé' },
  audit_hammer: { en: 'AUDIT Hammer', vi: 'Búa AUDIT', es: 'Martillo AUDIT', pt: 'Martelo AUDIT', ja: 'AUDITハンマー', ko: 'AUDIT 해머', zh: 'AUDIT之锤', de: 'AUDIT-Hammer', fr: 'Marteau AUDIT' },
};

export const PASSIVE_NAMES: Record<string, Partial<Record<Language, string>>> = {
  coffee: { en: 'Coffee Lover', vi: 'Hay Uống Cà Phê', es: 'Amante del Café', pt: 'Amante de Café', ja: 'コーヒー好き', ko: '커피 애호가', zh: '爱喝咖啡', de: 'Kaffeeliebhaber', fr: 'Amateur de Café' },
  steel_body: { en: 'Steel Body', vi: 'Thân Cửa Thép', es: 'Cuerpo de Acero', pt: 'Corpo de Aço', ja: '鋼の体', ko: '강철 몸', zh: '钢铁之躯', de: 'Stahlkörper', fr: 'Corps d’Acier' },
  warm_aura: { en: 'Warm Aura', vi: 'Tỏa Ấm', es: 'Aura Cálida', pt: 'Aura Quente', ja: '暖かいオーラ', ko: '따뜻한 오라', zh: '温暖光环', de: 'Warme Aura', fr: 'Aura Chaleureuse' },
  morale: { en: 'Team Morale', vi: 'Khí Thế', es: 'Moral de Equipo', pt: 'Moral da Equipe', ja: 'チームの士気', ko: '팀 사기', zh: '团队士气', de: 'Team-Moral', fr: 'Moral d’Équipe' },
  indomitable: { en: 'Indomitable', vi: 'Bất Khuất', es: 'Indomable', pt: 'Indomável', ja: '不屈', ko: '불굴', zh: '不屈', de: 'Unbezwingbar', fr: 'Indomptable' },
  ink_marks: { en: 'Stacking Stamps', vi: 'Dấu Chồng Dấu', es: 'Sellos Acumulados', pt: 'Carimbos Empilhados', ja: '重ね印', ko: '겹겹 도장', zh: '层层盖章', de: 'Stapel-Stempel', fr: 'Tampons Empilés' },
  closer: { en: 'The Closer', vi: 'Chốt Hạ', es: 'El Cerrador', pt: 'O Fechador', ja: 'クローザー', ko: '클로저', zh: '终结者', de: 'Der Abschließer', fr: 'Le Finisseur' },
  rapid_calls: { en: 'Rapid Calls', vi: 'Gọi Liên Tục', es: 'Llamadas Rápidas', pt: 'Chamadas Rápidas', ja: '連続コール', ko: '연속 콜', zh: '连环呼叫', de: 'Daueranrufe', fr: 'Appels en Chaîne' },
  overload: { en: 'Overload', vi: 'Quá Tải', es: 'Sobrecarga', pt: 'Sobrecarga', ja: 'オーバーロード', ko: '과부하', zh: '过载', de: 'Überlastung', fr: 'Surcharge' },
  foresight: { en: 'Foresight', vi: 'Nhìn Xa', es: 'Previsión', pt: 'Previsão', ja: '先見', ko: '선견', zh: '远见', de: 'Weitsicht', fr: 'Prévoyance' },
  compound: { en: 'Compound Interest', vi: 'Lãi Kép', es: 'Interés Compuesto', pt: 'Juros Compostos', ja: '複利', ko: '복리', zh: '复利', de: 'Zinseszins', fr: 'Intérêts Composés' },
  viral_stacks: { en: 'Viral Spread', vi: 'Lan Truyền', es: 'Propagación Viral', pt: 'Propagação Viral', ja: '拡散', ko: '바이럴 확산', zh: '病毒传播', de: 'Virale Ausbreitung', fr: 'Propagation Virale' },
  ghost: { en: 'Ghost', vi: 'Bóng Ma', es: 'Fantasma', pt: 'Fantasma', ja: 'ゴースト', ko: '고스트', zh: '幽灵', de: 'Geist', fr: 'Fantôme' },
  rule_board: { en: 'Rule Board', vi: 'Bảng Quy Định', es: 'Tabla de Normas', pt: 'Quadro de Regras', ja: '規則ボード', ko: '규정판', zh: '规定牌', de: 'Regelbrett', fr: 'Panneau des Règles' },
  ink_throw: { en: 'Ink Throw', vi: 'Ném Dấu Mực', es: 'Tinta Voladora', pt: 'Tinta Voadora', ja: '墨投げ', ko: '잉크 투척', zh: '掷墨', de: 'Tintenwurf', fr: 'Jet d’Encre' },
  disguise: { en: 'Disguise', vi: 'Ngụy Trang', es: 'Disfraz', pt: 'Disfarce', ja: '変装', ko: '위장', zh: '伪装', de: 'Tarnung', fr: 'Déguisement' },
  command_antenna: { en: 'Command Antenna', vi: 'Ăng-ten Chỉ Huy', es: 'Antena de Mando', pt: 'Antena de Comando', ja: '指揮アンテナ', ko: '지휘 안테나', zh: '指挥天线', de: 'Kommandantenne', fr: 'Antenne de Commande' },
  lock_tight: { en: 'Lock Tight', vi: 'Khóa Chặt', es: 'Cierre Firme', pt: 'Tranca Firme', ja: 'しっかり施錠', ko: '단단히 잠금', zh: '锁紧', de: 'Fest verriegelt', fr: 'Verrouillé' },
  sticky_badge: { en: 'Sticky Badge', vi: 'Dán Thẻ', es: 'Credencial Pegajosa', pt: 'Crachá Grudento', ja: '貼る来客証', ko: '붙는 방문증', zh: '粘贴访客牌', de: 'Klebeausweis', fr: 'Badge Collant' },
  heavy_safe: { en: 'Heavy Safe', vi: 'Két Nặng', es: 'Caja Pesada', pt: 'Cofre Pesado', ja: '重い金庫', ko: '무거운 금고', zh: '沉重保险箱', de: 'Schwerer Tresor', fr: 'Coffre Lourd' },
  carry_sum: { en: 'Carry the Sum', vi: 'Cộng Dồn', es: 'Suma Acumulada', pt: 'Soma Acumulada', ja: '繰り上がり', ko: '누적 합산', zh: '累加', de: 'Übertrag', fr: 'Report' },
  sticky_wheels: { en: 'Sticky Wheels', vi: 'Kẹt Bánh', es: 'Ruedas Pegadas', pt: 'Rodinhas Presas', ja: '引っかかる車輪', ko: '걸리는 바퀴', zh: '卡轮', de: 'Klemmende Rollen', fr: 'Roulettes Coincées' },
  bandage_up: { en: 'Bandage Up', vi: 'Băng Bó', es: 'Vendaje', pt: 'Curativo', ja: '包帯', ko: '붕대 감기', zh: '包扎', de: 'Verbinden', fr: 'Pansement' },
  shock_price: { en: 'Shock Price', vi: 'Giá Sốc', es: 'Precio de Choque', pt: 'Preço de Choque', ja: '衝撃価格', ko: '충격 가격', zh: '惊爆价', de: 'Schockpreis', fr: 'Prix Choc' },
  tangled_cable: { en: 'Tangled Cable', vi: 'Rối Dây', es: 'Cable Enredado', pt: 'Cabo Emaranhado', ja: '絡まるケーブル', ko: '엉킨 케이블', zh: '缠绕网线', de: 'Verknotetes Kabel', fr: 'Câble Emmêlé' },
  cooling: { en: 'Cooling', vi: 'Làm Mát', es: 'Enfriamiento', pt: 'Resfriamento', ja: '冷却', ko: '냉각', zh: '散热', de: 'Kühlung', fr: 'Refroidissement' },
  sun_shade: { en: 'Sun Shade', vi: 'Che Nắng', es: 'Sombra', pt: 'Sombra', ja: '日よけ', ko: '그늘', zh: '遮阳', de: 'Sonnenschutz', fr: 'Ombre' },
  hot_tea: { en: 'Hot Tea', vi: 'Trà Nóng', es: 'Té Caliente', pt: 'Chá Quente', ja: '熱いお茶', ko: '뜨거운 차', zh: '热茶', de: 'Heißer Tee', fr: 'Thé Chaud' },
  authority: { en: 'Authority', vi: 'Uy Quyền', es: 'Autoridad', pt: 'Autoridade', ja: '威厳', ko: '위엄', zh: '威严', de: 'Autorität', fr: 'Autorité' },
};

export function skillName(skillId: string, lang: Language): string {
  const n = SKILL_NAMES[skillId] ?? PET_NAMES[skillId as keyof typeof PET_NAMES];
  return n?.[lang] ?? n?.en ?? skillId;
}

export function passiveName(passiveId: string, lang: Language): string {
  const n = PASSIVE_NAMES[passiveId] ?? PET_NAMES[passiveId as keyof typeof PET_NAMES];
  return n?.[lang] ?? n?.en ?? passiveId;
}
