#!/usr/bin/env python3
"""Number guard for player-facing texts (Office Idle War).

Truth sources (post-0be0c83):
- Skill/passive numbers: src/data/skills.ts (rendered via token substitution,
  so display cannot drift; this script checks the pack prose that remains).
- Basic attacks + enemy mechanics: src/utils/combat.ts + BattleCanvas.
- Mana: MANA_CAP 100, +2/s, +8 on hit, +5 when hurt (combat.ts).

Asserts every number in the pack's hero basic texts and enemy desc/warn/skill
prose belongs to the expected set derived from code.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
pack = json.load(open(ROOT / '..' / 'text-pack' / 'text-pack.json', encoding='utf-8'))['strings']

NUM = re.compile(r'\d+(?:[.,]\d+)?')

def numbers(text: str) -> set[str]:
    return {m.replace(',', '.') for m in NUM.findall(text)}

# Expected numbers per text key, from combat.ts / BattleCanvas / skills.ts.
# Basics: 100% ATK; support basic heals weakest ally 6% of own max HP.
EXPECT = {
    'hero_gate_keeper_basic': {'100', '6'},
    'hero_iron_gate_basic': {'100'},
    'hero_warm_heart_basic': {'100', '6'},
    'hero_ledger_witch_basic': {'100'},
    'hero_shadow_executive_basic': {'100'},
    # Tax Officer Stamp Slam every 5s: 150% ATK, 0.5s stun.
    'enemy_tax_officer_desc': {'150', '5', '0.5'},
    'enemy_tax_officer_warn': {'150', '5', '0.5'},
    # Sprinter burst +60% speed 1s every 4s; slows half strength.
    'enemy_sprinter_desc': {'60', '1', '4', '50'},
    'enemy_sprinter_warn': {'60', '1', '4', '50'},
    # Senior Inspector armor: -30% above 66% HP, -15% at 33-66%.
    'enemy_senior_inspector_desc': {'30', '66', '15', '33'},
    'enemy_senior_inspector_warn': {'30', '66', '15', '33'},
    # Stamp Officer: shield 40% max HP; enrage below 30%: +40% speed/ATK.
    'enemy_stamp_officer_desc': {'40', '30'},
    'enemy_stamp_officer_warn': {'40', '30'},
    # Drone flying: no numbers.
    'enemy_drone_operator_desc': set(),
    'enemy_drone_operator_warn': set(),
    # Shredder Golem: plain high HP, no signature.
    'enemy_shredder_golem_desc': set(),
    'enemy_shredder_golem_warn': set(),
    'enemy_shredder_golem_skill': set(),
    # Undercover: stealthed until staff close (text says close range).
    'enemy_undercover_auditor_desc': set(),
    'enemy_undercover_auditor_warn': set(),
    'enemy_undercover_auditor_skill': set(),
    # Audit Robot aura: +30% attack speed, +25% ATK.
    'enemy_audit_robot_desc': {'30', '25'},
    'enemy_audit_robot_warn': {'30', '25'},
    'enemy_audit_robot_skill': {'30', '25'},
    # Chief: phase2 <66% shield 25% + summon 3; phase3 <33% slam 200%/4s/0.5s.
    'enemy_chief_inspector_desc': {'66', '25', '3', '33', '200', '4', '0.5'},
    'enemy_chief_inspector_warn': {'66', '25', '3', '33', '200', '4', '0.5'},
    'enemy_chief_inspector_skill': {'66', '25', '3', '33', '200', '4', '0.5'},
    # New types.
    'enemy_tunnel_auditor_desc': {'0.8'},
    'enemy_red_tape_officer_desc': {'3'},
    'enemy_demolition_auditor_desc': {'6'},
    'enemy_team_leader_desc': {'4'},
    # Copycat reflects marksman basics at 35%.
    'enemy_copycat_auditor_desc': {'35'},
    'enemy_copycat_auditor_warn': {'35'},
    'enemy_copycat_auditor_skill': {'35'},
    # Mana note: auto-cast at 100 Mana.
    'manaAutoCastNote': {'100'},
}

problems = []
for key, expected in EXPECT.items():
    if key not in pack:
        problems.append(f'{key}: MISSING from pack')
        continue
    for lang, text in pack[key].items():
        got = numbers(text)
        extra = got - expected
        if extra:
            problems.append(f'{key} [{lang}]: unexpected numbers {sorted(extra)} (expected subset of {sorted(expected)})')

# Skill desc tokens in skills.ts must all resolve to numeric fields.
skills = open(ROOT / 'src/data/skills.ts', encoding='utf-8').read()
tokens = set(re.findall(r'\{([a-zA-Z]+)\}', skills))
known = {'dmg', 'hits', 'radius', 'heal', 'shield', 'shieldSec', 'slow', 'slowSec', 'stun', 'taunt', 'buff', 'dot', 'dotSec'}
unknown = tokens - known
if unknown:
    problems.append(f'skills.ts: unknown desc tokens {sorted(unknown)}')

if problems:
    print('NUMBER MISMATCHES:')
    for p in problems:
        print(' -', p)
    sys.exit(1)
print('All checked description numbers match skills.ts / combat.ts truth.')
