// test-geo-guard.ts — Decision-matrix tests for server/geoGuard.ts.
// Run: npx tsx scripts/test-geo-guard.ts
// The diaspora cases (2, 3) are the legally important ones: they prove
// the block is territory-based and does not punish Vietnamese language
// or Vietnamese speakers living abroad.

import {
  evaluateRegionAccess,
  type GeoGuardConfig,
} from '../server/geoGuard';

const config: GeoGuardConfig = {
  devWhitelistAccountIds: new Set(['dev-bo-001']),
  reviewScoreThreshold: 2,
};

let failures = 0;
function expect(
  name: string,
  actual: string,
  wanted: string,
) {
  const ok = actual === wanted;
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: got ${actual}, want ${wanted}`);
}

// 1. Player in Vietnam: VN IP blocks even with a foreign store account.
expect('vn_ip_blocks',
  evaluateRegionAccess({ ipCountry: 'VN', storeCountry: 'US' }, 'acc-1', config).kind,
  'block');

// 2. Vietnamese diaspora in the US: US IP + US store + Vietnamese
//    language selected MUST be allowed. Language is not a criterion.
expect('diaspora_us_vi_language_allowed',
  evaluateRegionAccess(
    { ipCountry: 'US', storeCountry: 'US', selectedLanguage: 'vi', deviceLocale: 'vi-VN' },
    'acc-2', config).kind,
  'allow');

// 3. Diaspora in Germany keeping home timezone AND vi locale: weak
//    signals reach the threshold -> review (verify), never block.
expect('diaspora_de_weak_signals_review',
  evaluateRegionAccess(
    { ipCountry: 'DE', storeCountry: 'DE', deviceTimezone: 'Asia/Saigon', deviceLocale: 'vi-VN' },
    'acc-3', config).kind,
  'review');

// 4. Registration with a +84 phone number blocks (territory tie),
//    even from a foreign IP (e.g. VPN exit node abroad).
expect('phone_plus84_blocks',
  evaluateRegionAccess({ ipCountry: 'SG', phoneNumber: '+84 912 345 678' }, 'acc-4', config).kind,
  'block');

// 5. VN store country blocks even on a foreign IP.
expect('store_country_vn_blocks',
  evaluateRegionAccess({ ipCountry: 'JP', storeCountry: 'VN' }, 'acc-5', config).kind,
  'block');

// 6. Developer whitelist: Bố's own test account in Vietnam is allowed
//    so he can playtest via Internal Testing. Individual account only.
expect('dev_whitelist_allowed',
  evaluateRegionAccess({ ipCountry: 'VN', storeCountry: 'VN' }, 'dev-bo-001', config).kind,
  'allow');

// 7. A different account from the same VN IP is NOT covered by the
//    developer's whitelist entry.
expect('non_whitelist_same_ip_blocks',
  evaluateRegionAccess({ ipCountry: 'VN', storeCountry: 'VN' }, 'acc-7', config).kind,
  'block');

// 8. No territory signal at all: review, not allow — online features
//    never unlock on an unknown territory.
expect('unknown_territory_review',
  evaluateRegionAccess({}, 'acc-8', config).kind,
  'review');

// 9. Ordinary foreign player, no weak signals: allow.
expect('foreign_player_allowed',
  evaluateRegionAccess({ ipCountry: 'KR', storeCountry: 'KR', deviceLocale: 'ko-KR' }, 'acc-9', config).kind,
  'allow');

if (failures > 0) {
  console.error(`\n${failures} geo-guard test(s) FAILED`);
  process.exit(1);
}
console.log('\nAll geo-guard tests passed.');
