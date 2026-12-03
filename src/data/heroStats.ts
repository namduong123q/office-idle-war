// Per-hero base stats transcribed from specs/countries.md
// (Global section 4.1; Vietnam 5.1; USA 6.1; Japan 7.1; China 8.1; Korea 9.1; Brazil 10.1).
// Table column HP/ATK/attack-speed/$-per-sec/crit copied as-is: crit % -> decimal,
// attack speed is attacks per second, income is $/s. Values are pre-rarity base
// stats (spec section 2.6); rarity/country scaling is applied elsewhere.
// Spec hero -> code hero matched by country + role (Fighter=brawler,
// Shooter=marksman); within a role, closest rarity tier, then closest unlock level.
// Heroes missing here fall back to ROLE_BASE in heroes.ts. Spec heroes with no
// same-role code counterpart (not transcribed): Home Run (USA), Castle Wall (Japan),
// Lotus Healer (China), Neon Sniper + Phantom Keys (Korea), Samba Kick + Carnival Queen (Brazil).
export interface HeroStatRow {
  hp: number;
  atk: number;
  aspd: number;
  income: number;
  crit: number;
}

export const HERO_STATS: Record<string, HeroStatRow> = {
  // === Global ===
  iron_gate: { hp: 320, atk: 9, aspd: 1.0, income: 2.2, crit: 0.05 }, // Iron Gate (Tank, Rare)
  magma_fist: { hp: 140, atk: 14, aspd: 1.25, income: 3.0, crit: 0.10 }, // Magma Fist (Fighter, Rare)
  inkjet_lady: { hp: 90, atk: 11, aspd: 1.43, income: 3.4, crit: 0.15 }, // Inkjet Lady (Shooter, Rare)
  warm_heart: { hp: 100, atk: 6, aspd: 1.0, income: 3.2, crit: 0.05 }, // Warm Heart (Support, Rare)
  iron_stapler: { hp: 155, atk: 13, aspd: 1.15, income: 3.1, crit: 0.08 }, // Iron Stapler (Fighter, Epic)
  ledger_witch: { hp: 80, atk: 18, aspd: 0.71, income: 3.8, crit: 0.10 }, // Ledger Witch (Mage, Epic)
  silent_blade: { hp: 95, atk: 16, aspd: 1.82, income: 3.6, crit: 0.30 }, // Silent Blade (Assassin, Epic)
  timber_wall: { hp: 380, atk: 10, aspd: 0.9, income: 2.4, crit: 0.06 }, // Timber Wall (Tank, Epic)
  color_rain: { hp: 88, atk: 12, aspd: 1.35, income: 3.6, crit: 0.18 }, // Color Rain (Shooter, Epic)
  tea_lady: { hp: 110, atk: 7, aspd: 0.95, income: 3.4, crit: 0.06 }, // Tea Lady (Support, Epic)
  pixel_oracle: { hp: 76, atk: 20, aspd: 0.65, income: 4.0, crit: 0.12 }, // Ink Painter (Mage, Legendary)
  neon_scissors: { hp: 92, atk: 17, aspd: 1.9, income: 3.9, crit: 0.32 }, // Neon Scissors (Assassin, Legendary)
  cold_ruler: { hp: 135, atk: 19, aspd: 1.3, income: 3.6, crit: 0.16 }, // Cold Ruler (Fighter, Legendary)
  steel_umbrella: { hp: 400, atk: 12, aspd: 0.8, income: 2.8, crit: 0.07 }, // Steel Umbrella (Tank, Legendary)
  violet_shot: { hp: 92, atk: 17, aspd: 1.3, income: 4.2, crit: 0.24 }, // Violet Shot (Shooter, Legendary)
  bright_mentor: { hp: 110, atk: 10, aspd: 0.85, income: 4.0, crit: 0.09 }, // Bright Mentor (Support, Legendary)
  coffee_storm: { hp: 88, atk: 27, aspd: 0.62, income: 4.8, crit: 0.16 }, // Coffee Storm (Mage, Heroic)
  aegis_director: { hp: 96, atk: 23, aspd: 1.85, income: 4.1, crit: 0.40 }, // Final Stroke (Assassin, Heroic)
  // === Vietnam ===
  bamboo_guard: { hp: 340, atk: 9, aspd: 1.0, income: 2.3, crit: 0.05 }, // Bamboo Wall (Tank, Rare)
  pho_striker: { hp: 146, atk: 15, aspd: 1.3, income: 3.1, crit: 0.12 }, // Bamboo Strike (Fighter, Rare)
  dragon_courier: { hp: 88, atk: 12, aspd: 1.45, income: 3.6, crit: 0.17 }, // Lotus Fan (Shooter, Rare)
  iced_coffee: { hp: 102, atk: 6, aspd: 1.0, income: 3.4, crit: 0.06 }, // Phin Lady (Support, Rare)
  lotus_scribe: { hp: 76, atk: 20, aspd: 0.7, income: 4.1, crit: 0.12 }, // Lantern Witch (Mage, Epic)
  silk_dagger: { hp: 92, atk: 17, aspd: 1.9, income: 3.8, crit: 0.34 }, // Bamboo Dart (Assassin, Epic)
  golden_buffalo: { hp: 165, atk: 20, aspd: 1.2, income: 3.9, crit: 0.16 }, // Golden Buffalo (Fighter ace, Legendary)
  jade_phoenix: { hp: 86, atk: 26, aspd: 0.62, income: 4.7, crit: 0.15 }, // Water Dragon (Mage ace, Heroic)
  // === USA ===
  wall_street_bull: { hp: 330, atk: 9, aspd: 1.0, income: 2.3, crit: 0.05 }, // Star Shield (Tank, Rare)
  donut_sheriff: { hp: 88, atk: 12, aspd: 1.4, income: 3.7, crit: 0.16 }, // Dollar Rain (Shooter, Rare)
  soda_cheer: { hp: 102, atk: 6, aspd: 1.0, income: 3.4, crit: 0.06 }, // Cheer Captain (Support, Rare)
  silicon_spark: { hp: 78, atk: 19, aspd: 0.7, income: 4.0, crit: 0.11 }, // Silicon Spark (Mage, Epic)
  night_hawk: { hp: 92, atk: 17, aspd: 1.85, income: 3.7, crit: 0.31 }, // Shadow Broker (Assassin, Epic)
  burger_brawler: { hp: 150, atk: 20, aspd: 1.25, income: 3.7, crit: 0.15 }, // Bull Rush (Fighter ace, Legendary)
  venture_titan: { hp: 420, atk: 11, aspd: 0.85, income: 2.7, crit: 0.06 }, // Liberty Bell (Tank ace, Heroic)
  // === Japan ===
  mecha_intern: { hp: 380, atk: 10, aspd: 0.85, income: 2.4, crit: 0.05 }, // Sumo Wall (Tank, Rare)
  sumo_manager: { hp: 142, atk: 15, aspd: 1.3, income: 3.0, crit: 0.13 }, // Ronin Slash (Fighter, Rare)
  shuriken_rep: { hp: 86, atk: 12, aspd: 1.5, income: 3.5, crit: 0.17 }, // Paper Shuriken (Shooter, Rare)
  matcha_monk: { hp: 98, atk: 6, aspd: 1.05, income: 3.3, crit: 0.06 }, // Shrine Bell (Support, Rare)
  origami_mage: { hp: 74, atk: 20, aspd: 0.7, income: 4.1, crit: 0.12 }, // Petal Storm (Mage, Epic)
  sushi_blade: { hp: 90, atk: 17, aspd: 1.9, income: 3.7, crit: 0.33 }, // Paper Ninja (Assassin, Epic)
  sakura_kunoichi: { hp: 94, atk: 23, aspd: 1.85, income: 4.0, crit: 0.40 }, // Moonlight Blade (Assassin ace, Heroic)
  // === China ===
  panda_bouncer: { hp: 400, atk: 10, aspd: 0.85, income: 2.5, crit: 0.05 }, // Great Wall (Tank, Rare)
  kungfu_clerk: { hp: 148, atk: 16, aspd: 1.3, income: 3.1, crit: 0.13 }, // Dragon Fist (Fighter, Rare)
  firecracker_pro: { hp: 84, atk: 12, aspd: 1.4, income: 3.6, crit: 0.16 }, // Firecracker Shot (Shooter, Rare)
  jasmine_brew: { hp: 104, atk: 6, aspd: 1.0, income: 3.4, crit: 0.06 }, // Jade Brewer (Support, Rare)
  abacus_wizard: { hp: 76, atk: 21, aspd: 0.68, income: 4.2, crit: 0.12 }, // Dragon Ink (Mage, Epic)
  jade_viper: { hp: 88, atk: 18, aspd: 1.9, income: 3.8, crit: 0.34 }, // Silk Shadow (Assassin, Epic)
  dragon_sage: { hp: 88, atk: 26, aspd: 0.6, income: 4.6, crit: 0.15 }, // Jade Dragon (Mage ace, Legendary)
  // === Korea ===
  kimchi_tank: { hp: 410, atk: 10, aspd: 0.85, income: 2.6, crit: 0.06 }, // Turtle Ship (Tank, Rare)
  taekwondo_lead: { hp: 146, atk: 16, aspd: 1.35, income: 3.2, crit: 0.14 }, // Tiger Kick (Fighter, Rare)
  esports_ace: { hp: 86, atk: 12, aspd: 1.45, income: 3.8, crit: 0.18 }, // Neon Idol (Shooter, Rare)
  idol_intern: { hp: 100, atk: 6, aspd: 1.05, income: 3.5, crit: 0.06 }, // Heart Signal (Support, Rare)
  neon_hacker: { hp: 76, atk: 21, aspd: 0.7, income: 4.3, crit: 0.12 }, // Kimchi Storm (Mage, Epic)
  ghost_runner: { hp: 94, atk: 23, aspd: 1.85, income: 4.1, crit: 0.40 }, // Seoul Shadow (Assassin ace, Heroic)
  // === Brazil ===
  goalie_wall: { hp: 420, atk: 11, aspd: 0.85, income: 2.7, crit: 0.06 }, // Rio Guardian (Tank, Rare)
  samba_striker: { hp: 150, atk: 16, aspd: 1.35, income: 3.2, crit: 0.14 }, // Capoeira Kick (Fighter, Rare)
  futsal_sniper: { hp: 88, atk: 13, aspd: 1.4, income: 3.8, crit: 0.18 }, // Golden Boot (Shooter, Rare)
  espresso_roast: { hp: 102, atk: 6, aspd: 1.05, income: 3.5, crit: 0.06 }, // Samba Heart (Support, Rare)
  carnival_mage: { hp: 78, atk: 21, aspd: 0.7, income: 4.4, crit: 0.13 }, // Confetti Witch (Mage, Epic)
  jungle_jaguar: { hp: 92, atk: 18, aspd: 1.9, income: 4.0, crit: 0.36 }, // Jungle Blade (Assassin, Epic)
  // === Aces whose heroes.ts role/rarity differs from the spec table layout.
  // Mapped to the spec ace row of the same role (numbers copied from
  // countries.md ace rows; no invented values). Pending Chu's per-country
  // detailing pass.
  star_ceo: { hp: 92, atk: 17, aspd: 1.35, income: 4.3, crit: 0.25 }, // Neon Sniper row (Shooter ace)
  shogun_desk: { hp: 160, atk: 20, aspd: 1.4, income: 3.9, crit: 0.18 }, // Samba Kick row (Fighter ace)
  monkey_exec: { hp: 165, atk: 20, aspd: 1.2, income: 3.9, crit: 0.16 }, // Golden Buffalo row (Fighter ace)
  star_producer: { hp: 110, atk: 10, aspd: 0.85, income: 4.0, crit: 0.09 }, // Bright Mentor row (Support ace)
  cyber_director: { hp: 86, atk: 27, aspd: 0.62, income: 4.9, crit: 0.16 }, // Carnival Queen row (Mage ace)
  sun_captain: { hp: 430, atk: 11, aspd: 0.85, income: 2.8, crit: 0.06 }, // Castle Wall row (Tank ace)
  emerald_king: { hp: 112, atk: 10, aspd: 0.9, income: 4.1, crit: 0.09 }, // Lotus Healer row (Support ace)
};
