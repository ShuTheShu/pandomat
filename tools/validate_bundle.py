#!/usr/bin/env python3
"""Validate this specification bundle and independently sanity-check its fixtures.

This is an independent Python reference of the normative rules in
docs/specification/game-semantics.md and diagnostics-and-run-status.md.
It does NOT validate the React/TypeScript/Android implementation.
Run: python3 tools/validate_bundle.py   (Windows: python tools/validate_bundle.py)
"""
from __future__ import annotations

import itertools
import json
import re
import sys
import warnings
from copy import deepcopy
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRS = ('docs/specification', 'docs/decisions', 'docs/design/references', 'fixtures/schemas',
        'fixtures/golden', 'fixtures/levels', 'docs/legal', 'bootstrap')
SENSORS = ('rockFront', 'rockLeft', 'rockRight', 'bonsaiFront', 'onBlossom', 'blossomKind')
# Answers per sensor; "Blüte?" (blossomKind) has three (PD-012).
DOMAINS = {s: (True, False) for s in SENSORS}
DOMAINS['blossomKind'] = ('none', 'pink', 'white')
# Help stages of acceptors (PD-012): open end allowed / missing rule = silent no / complete to finish.
STAGES = {
    'explicit': {'decide': True, 'silent': False},
    'readsForward': {'decide': True, 'silent': False},
    'acceptingStates': {'decide': False, 'silent': False},
    'classic': {'decide': False, 'silent': True},
}
ACTIONS = ('move', 'turnLeft', 'turnRight', 'pickBlossom', 'placeBlossom')
DIRECTIONS = ('north', 'east', 'south', 'west')
VECTORS = {'north': (0, -1), 'east': (1, 0), 'south': (0, 1), 'west': (-1, 0)}
STOP = 'STOP'
SCHEMA_BASE = 'https://panda-garden.invalid/schemas/'
ID_PATTERN = re.compile(r'^(?!(?:constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|toLocaleString|toString|valueOf)$)[A-Za-z0-9][A-Za-z0-9._-]{0,63}$')


def read(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8'))


def assert_true(cond, message):
    if not cond:
        raise AssertionError(message)


def at(c):
    return (c['x'], c['y'])


# --------------------------------------------------------------------------- world

def world_errors(w):
    errors = []
    if not (3 <= w['width'] <= 20 and 3 <= w['height'] <= 20):
        errors.append('WORLD_SIZE_OUT_OF_RANGE')
    layers = {k: [at(c) for c in w[k]] for k in ('rocks', 'bonsais', 'blossoms')}
    for cells in layers.values():
        if len(set(cells)) != len(cells):
            errors.append('DUPLICATE_OBJECT')
        if any(not (0 <= x < w['width'] and 0 <= y < w['height']) for x, y in cells):
            errors.append('OBJECT_OUT_OF_BOUNDS')
    p = w['panda']
    if not (0 <= p['x'] < w['width'] and 0 <= p['y'] < w['height']):
        errors.append('OBJECT_OUT_OF_BOUNDS')
    r, b, f = (set(layers[k]) for k in ('rocks', 'bonsais', 'blossoms'))
    if at(p) in r:
        errors.append('OVERLAP_PANDA_ROCK')
    if at(p) in b:
        errors.append('OVERLAP_PANDA_BONSAI')
    if r & b:
        errors.append('OVERLAP_ROCK_BONSAI')
    if r & f:
        errors.append('OVERLAP_ROCK_BLOSSOM')
    return sorted(set(errors))


def valid_world(w, where):
    assert_true(w['topology'] == 'torus', f'{where}: topology must be torus')
    errs = world_errors(w)
    assert_true(not errs, f'{where}: invalid world {errs}')


def neigh(w, pos, heading):
    dx, dy = VECTORS[heading]
    return ((pos[0] + dx) % w['width'], (pos[1] + dy) % w['height'])


def sense(w, k):
    panda = w['panda']
    pos = at(panda)
    direction = panda['direction']
    i = DIRECTIONS.index(direction)
    rocks = set(map(at, w['rocks']))
    if k == 'onBlossom':
        return pos in set(map(at, w['blossoms']))
    if k == 'blossomKind':
        here = [b for b in w['blossoms'] if at(b) == pos]
        return here[0].get('kind', 'pink') if here else 'none'
    if k == 'rockFront':
        return neigh(w, pos, direction) in rocks
    if k == 'rockLeft':
        return neigh(w, pos, DIRECTIONS[(i - 1) % 4]) in rocks
    if k == 'rockRight':
        return neigh(w, pos, DIRECTIONS[(i + 1) % 4]) in rocks
    if k == 'bonsaiFront':
        return neigh(w, pos, direction) in set(map(at, w['bonsais']))
    raise ValueError('unknown sensor ' + k)


class ActionError(Exception):
    pass


def action(w, name):
    p = w['panda']
    cur = at(p)
    if name == 'turnLeft':
        p['direction'] = DIRECTIONS[(DIRECTIONS.index(p['direction']) - 1) % 4]
        return
    if name == 'turnRight':
        p['direction'] = DIRECTIONS[(DIRECTIONS.index(p['direction']) + 1) % 4]
        return
    if name == 'pickBlossom':
        if cur not in set(map(at, w['blossoms'])):
            raise ActionError('NO_BLOSSOM_HERE')
        w['blossoms'] = [c for c in w['blossoms'] if at(c) != cur]
        return
    if name == 'placeBlossom':
        if cur in set(map(at, w['blossoms'])):
            raise ActionError('BLOSSOM_ALREADY_PRESENT')
        w['blossoms'].append({'x': cur[0], 'y': cur[1]})
        return
    if name == 'move':
        dest = neigh(w, cur, p['direction'])
        if dest in set(map(at, w['rocks'])):
            raise ActionError('BLOCKED_BY_ROCK')
        bonsais = set(map(at, w['bonsais']))
        if dest in bonsais:
            after = neigh(w, dest, p['direction'])
            if after in set(map(at, w['rocks'])) or after in bonsais or after == cur:
                raise ActionError('CANNOT_PUSH_BONSAI')
            for b in w['bonsais']:
                if at(b) == dest:
                    b['x'], b['y'] = after
                    break
        p['x'], p['y'] = dest
        return
    raise ValueError('unknown action ' + name)


def actions_atomic(w, acts):
    """Returns (status, world, errorCode, failedActionIndex)."""
    working = deepcopy(w)
    for index, a in enumerate(acts):
        try:
            action(working, a)
        except ActionError as ex:
            return 'error', deepcopy(w), str(ex), index
    return 'success', working, None, None


def normalize(w):
    x = deepcopy(w)
    for layer in ('rocks', 'bonsais', 'blossoms'):
        x[layer].sort(key=lambda c: (c['y'], c['x']))
    return x


# ----------------------------------------------------------------------- automaton

def overlaps(t1, t2, sensors):
    return all(t1['conditions'].get(k, 'any') == 'any' or t2['conditions'].get(k, 'any') == 'any'
               or t1['conditions'][k] == t2['conditions'][k] for k in sensors)


def matches(t, sensors, values):
    return all(t['conditions'].get(k, 'any') in ('any', values[k]) for k in sensors)


def validate_automaton(a, alphabet=('none', 'pink'), stage='explicit', max_actions=None):
    """Two-phase validation per diagnostics-and-run-status.md §3. Returns (errors, warnings) as sorted code sets."""
    errors, warnings_ = set(), set()
    acceptor = a.get('kind') == 'acceptor'
    if acceptor:
        for s in a['states']:
            if s['selectedSensors'] != ['blossomKind']:
                errors.add('ACCEPTOR_SENSOR_NOT_ALLOWED')
        for t in a['transitions']:
            if t['to'] == STOP:
                errors.add('ACCEPTOR_STOP_NOT_ALLOWED')
            if t['actions'] != ['move']:
                errors.add('ACCEPTOR_ACTION_NOT_ALLOWED')
    elif any('accepting' in s for s in a['states']):
        errors.add('ACCEPTING_ON_MEALY')
    ids = [s['id'] for s in a['states']]
    states = {s['id']: s for s in a['states']}
    per_state = [t['from'] for t in a['transitions']]
    if (len(a['states']) > 50 or any(len(t['actions']) > 20 for t in a['transitions'])
            or any(per_state.count(s) > 32 for s in set(per_state))):
        errors.add('LIMIT_EXCEEDED')
    if a['startStateId'] not in states or a['startStateId'] == STOP:
        errors.add('START_STATE_UNKNOWN')
    if STOP in states:
        errors.add('RESERVED_STATE_ID')
    if len(set(ids)) != len(ids):
        errors.add('DUPLICATE_STATE_ID')
    tids = [t['id'] for t in a['transitions']]
    if len(set(tids)) != len(tids):
        errors.add('DUPLICATE_TRANSITION_ID')
    for s in a['states']:
        sel = s['selectedSensors']
        if 'onBlossom' in sel and 'blossomKind' in sel:  # never together (owner decision 2026-11-26)
            errors.add('EXCLUSIVE_SENSORS')
        if len(set(sel)) != len(sel):
            errors.add('DUPLICATE_SENSOR')
    for t in a['transitions']:
        if t['from'] == STOP:
            errors.add('TRANSITION_FROM_STOP')
            continue
        if t['from'] not in states:
            errors.add('TRANSITION_FROM_UNKNOWN')
            continue
        if t['to'] != STOP and t['to'] not in states:
            errors.add('TRANSITION_TO_UNKNOWN')
        selected = set(states[t['from']]['selectedSensors'])
        if set(t['conditions']) - selected:
            errors.add('CONDITION_ON_UNSELECTED_SENSOR')
        if selected - set(t['conditions']):
            errors.add('CONDITION_MISSING_SENSOR')
    if errors:
        return sorted(errors), []
    # Phase 2
    for sid, s in states.items():
        sel = s['selectedSensors']
        outgoing = [t for t in a['transitions'] if t['from'] == sid]
        for t1, t2 in itertools.combinations(outgoing, 2):
            if overlaps(t1, t2, sel):
                errors.add('OVERLAPPING_TRANSITIONS')
        # PD-011: a level may allow fewer actions per rule (maxActionsPerRule), usually one
        if max_actions is not None and any(len(t['actions']) > max_actions for t in outgoing):
            errors.add('MULTIPLE_ACTIONS')
        domains = [alphabet if acceptor and k == 'blossomKind' else DOMAINS[k] for k in sel]
        for combo in itertools.product(*domains):
            if not any(matches(t, sel, dict(zip(sel, combo))) for t in outgoing):
                if not acceptor:
                    warnings_.add('INCOMPLETE_COVERAGE')
                elif not STAGES[stage]['silent']:
                    warnings_.add('ACCEPTOR_INCOMPLETE')
                break
        if acceptor and STAGES[stage]['decide'] and 'accepting' not in s:
            warnings_.add('END_OF_WORD_UNDECIDED')
    reachable, todo = {a['startStateId']}, [a['startStateId']]
    while todo:
        cur = todo.pop()
        for t in a['transitions']:
            if t['from'] == cur and t['to'] not in reachable:
                reachable.add(t['to'])
                if t['to'] != STOP:
                    todo.append(t['to'])
    if set(states) - reachable:
        warnings_.add('UNREACHABLE_STATE')
    if acceptor:
        if not any(s.get('accepting') is True for s in a['states'] if s['id'] in reachable):
            warnings_.add('NO_ACCEPTING_STATE')
    elif STOP not in reachable:
        warnings_.add('STOP_UNREACHABLE')
    names = [s['name'].strip().casefold() for s in a['states']]
    if len(set(names)) != len(names):
        warnings_.add('DUPLICATE_STATE_NAME')
    return sorted(errors), sorted(warnings_)


def run(world, program, max_steps):
    """Runs a validated automaton per PD-005. Returns a result dict."""
    states = {s['id']: s for s in program['states']}
    state = program['startStateId']
    curr = deepcopy(world)
    steps = 0
    while True:
        if state == STOP:
            return {'status': 'haltedNormally', 'world': curr, 'steps': steps, 'stateId': STOP}
        if steps == max_steps:
            return {'status': 'stepLimitExceeded', 'world': curr, 'steps': steps, 'stateId': state}
        sel = states[state]['selectedSensors']
        values = {k: sense(curr, k) for k in sel}
        matched = [t for t in program['transitions'] if t['from'] == state and matches(t, sel, values)]
        if len(matched) != 1:
            code = 'NO_MATCHING_TRANSITION' if not matched else 'AMBIGUOUS_TRANSITION'
            return {'status': 'error', 'world': curr, 'steps': steps, 'stateId': state,
                    'errorCode': code, 'errorStep': steps + 1}
        chosen = matched[0]
        status, nextw, err, index = actions_atomic(curr, chosen['actions'])
        if status != 'success':
            return {'status': 'error', 'world': curr, 'steps': steps, 'stateId': state, 'errorCode': err,
                    'errorStep': steps + 1, 'errorActionIndex': index, 'transitionId': chosen['id']}
        curr, state, steps = nextw, chosen['to'], steps + 1


def word_world(word):
    """The bed of a word (concept §2.2): word in row 1, end-of-word cell, rock."""
    n = len(word)
    blossoms = [dict({'x': x, 'y': 1}, **({'kind': 'white'} if s == 'white' else {}))
                for x, s in enumerate(word) if s != 'none']
    return {'width': max(3, n + 2), 'height': 3, 'topology': 'torus',
            'panda': {'x': 0, 'y': 1, 'direction': 'east'}, 'rocks': [{'x': n + 1, 'y': 1}],
            'bonsais': [], 'blossoms': blossoms}


def run_acceptor(word, a, stage):
    """Verdict of an acceptor on a word: 'accept', 'reject' or an error code (concept §3.3)."""
    states = {s['id']: s for s in a['states']}
    state, curr = a['startStateId'], word_world(word)
    for _ in range(len(word) + 1):
        if sense(curr, 'rockFront'):
            acc = states[state].get('accepting')
            if acc is None:
                return 'reject' if not STAGES[stage]['decide'] else 'UNDECIDED_AT_END_OF_WORD'
            return 'accept' if acc else 'reject'
        symbol = sense(curr, 'blossomKind')
        matched = [t for t in a['transitions'] if t['from'] == state and matches(t, ['blossomKind'], {'blossomKind': symbol})]
        if not matched:
            return 'reject' if STAGES[stage]['silent'] else 'NO_MATCHING_TRANSITION'
        action(curr, 'move')
        state = matched[0]['to']
    raise AssertionError('acceptor read beyond the end of the word')


def check_criterion(result, c):
    w = result['world']
    p = w['panda']
    typ = c['type']
    if typ == 'haltedNormally':
        return result['status'] == 'haltedNormally'
    if typ == 'noBlossomsRemaining':
        return not [b for b in w['blossoms'] if 'kind' not in c or b.get('kind', 'pink') == c['kind']]
    if typ == 'pandaAt':
        return (p['x'], p['y']) == (c['x'], c['y'])
    if typ == 'pandaFacing':
        return p['direction'] == c['direction']
    if typ == 'blossomAt':
        return any(at(b) == (c['x'], c['y']) and ('kind' not in c or b.get('kind', 'pink') == c['kind'])
                   for b in w['blossoms'])
    if typ == 'bonsaiAt':
        return (c['x'], c['y']) in set(map(at, w['bonsais']))
    raise ValueError('unknown criterion ' + typ)


def level_errors(lvl):
    errors = []
    if lvl.get('mode') == 'acceptor':
        spec = lvl['acceptor']
        keys = [','.join(w['word']) for w in spec['words']]
        if len(set(keys)) != len(keys):
            errors.append('DUPLICATE_WORD')
        if any(s not in spec['alphabet'] for w in spec['words'] for s in w['word']):
            errors.append('WORD_SYMBOL_NOT_IN_ALPHABET')
        if lvl['testCases']:
            errors.append('ACCEPTOR_SPEC_MISMATCH')
        return errors
    tcs = lvl['testCases']
    mains = [t for t in tcs if t['role'] == 'main']
    if not mains:
        errors.append('NO_MAIN_TEST_CASE')
    if len(mains) > 1:
        errors.append('MULTIPLE_MAIN_TEST_CASES')
    if any(not t['required'] for t in mains):
        errors.append('MAIN_TEST_CASE_NOT_REQUIRED')
    if len({t['id'] for t in tcs}) != len(tcs):
        errors.append('DUPLICATE_TEST_CASE_ID')
    for t in tcs:
        crit = t['successCriteria']['all']
        if not any(c['type'] == 'haltedNormally' for c in crit):
            errors.append('MISSING_HALTED_NORMALLY')
        w = t['world']
        if any('x' in c and not (0 <= c['x'] < w['width'] and 0 <= c['y'] < w['height']) for c in crit):
            errors.append('CRITERION_OUT_OF_BOUNDS')
        errors += world_errors(w)
    return sorted(set(errors))


# ------------------------------------------------------------------------- schemas

def check_schemas():
    store = {}
    for f in sorted((ROOT / 'fixtures/schemas').glob('*.json')):
        s = json.loads(f.read_text(encoding='utf-8'))
        assert_true(s.get('$id') == SCHEMA_BASE + f.name, f'schema $id must be {SCHEMA_BASE + f.name}')
        store[s['$id']] = s
        refs = re.findall(r'"\$ref":\s*"([^"#]+)', f.read_text(encoding='utf-8'))
        for r in refs:
            assert_true((ROOT / 'fixtures/schemas' / r).is_file(), f'{f.name}: unresolvable $ref {r}')
    try:
        from jsonschema import Draft7Validator, RefResolver
    except ImportError:
        return store, None
    warnings.simplefilter('ignore', DeprecationWarning)

    def validate(name, instance, where):
        s = store[SCHEMA_BASE + name]
        v = Draft7Validator(s, resolver=RefResolver(s['$id'], s, store=store))
        errs = [e.message for e in v.iter_errors(instance)]
        assert_true(not errs, f'schema violation {where}: {errs[:3]}')
    return store, validate


# ---------------------------------------------------------------------- documentation

SKIP_PARTS = {'node_modules', '.git', 'dist', 'coverage', 'test-results', 'playwright-report', '.venv', '.vite'}


def check_diagnostic_catalog():
    """Every diagnostic code of the engine is described in the catalog (docs/development/documentation.md)."""
    source = (ROOT / 'src/core/diagnostics.ts').read_text(encoding='utf-8')
    codes = set(re.findall(r"^\s+'([A-Z][A-Z_]+)',?$", source, re.M))
    catalog = (ROOT / 'docs/specification/diagnostics-and-run-status.md').read_text(encoding='utf-8')
    missing = sorted(c for c in codes if f'`{c}`' not in catalog)
    assert_true(codes, 'no diagnostic codes found in src/core/diagnostics.ts')
    assert_true(not missing, f'diagnostic codes missing in diagnostics-and-run-status.md: {missing}')
    return len(codes)


def check_markdown_links():
    """Relative links in Markdown files point to existing files (renames must fix their links)."""
    link = re.compile(r'\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)')
    broken, count = [], 0
    for md in sorted(ROOT.rglob('*.md')):
        if SKIP_PARTS & set(md.relative_to(ROOT).parts):
            continue
        text = re.sub(r'```.*?```', '', md.read_text(encoding='utf-8'), flags=re.S)
        text = re.sub(r'`[^`\n]*`', '', text)
        for m in link.finditer(text):
            target = m.group(1)
            if re.match(r'^[a-zA-Z][a-zA-Z+.-]*:', target) or target.startswith('#'):
                continue
            path = target.split('#')[0].split('?')[0].replace('%20', ' ')
            count += 1
            if path and not (md.parent / path).exists():
                broken.append(f'{md.relative_to(ROOT).as_posix()} -> {target}')
    assert_true(not broken, 'broken relative links:\n  ' + '\n  '.join(broken))
    return count


# ---------------------------------------------------------------------------- main

def main():
    for d in DIRS:
        assert_true((ROOT / d).is_dir(), f'missing dir {d}')
    for f in ('AGENTS.md', 'BOOTSTRAP_AGENT_PROMPT.md', 'docs/development/coding-guidelines.md',
              'docs/development/glossary.md', 'docs/specification/diagnostics-and-run-status.md'):
        assert_true((ROOT / f).is_file(), f'missing {f}')

    adr = list((ROOT / 'docs/decisions').glob('ADR-*.md'))
    assert_true(len(adr) >= 18, f'expect at least 18 ADRs, got {len(adr)}')
    adr_index = (ROOT / 'docs/decisions/README.md').read_text(encoding='utf-8')
    for i in range(1, len(adr) + 1):
        assert_true(len(list((ROOT / 'docs/decisions').glob(f'ADR-{i:03d}-*.md'))) == 1,
                    f'ADR numbering must be contiguous: missing ADR {i:03d}')
        assert_true(f'| {i:03d} |' in adr_index, f'ADR {i:03d} missing in docs/decisions/README.md')
    assert_true(not (ROOT / 'LICENSE').exists(), 'project license must remain undecided')
    n_codes = check_diagnostic_catalog()
    n_links = check_markdown_links()

    images = read('assets-manifest.json')['assets']
    for a in images:
        p = ROOT / a['path']
        assert_true(p.is_file(), f'missing asset {p}')
        assert_true(sha256(p.read_bytes()).hexdigest() == a['sha256'], f'hash mismatch {p}')

    store, validate = check_schemas()

    # Engine golden cases (actions and sensors)
    g = read('fixtures/golden/engine-cases.json')
    for c in g['cases']:
        valid_world(c['initial'], c['id'])
        if validate:
            validate('world-v1.schema.json', c['initial'], c['id'])
        expected, op = c['expected'], c['operation']
        if op['type'] == 'readSensors':
            for sensor, v in expected['values'].items():
                assert_true(sense(c['initial'], sensor) == v, f'sensor mismatch {c["id"]}/{sensor}')
        else:
            status, res, error, _ = actions_atomic(c['initial'], op['actions'])
            assert_true(status == expected['outcome'], f'outcome mismatch {c["id"]}')
            assert_true(normalize(res) == normalize(expected['world']), f'world mismatch {c["id"]}')
            if 'errorCode' in expected:
                assert_true(error == expected['errorCode'], f'error mismatch {c["id"]}')

    # Automaton golden cases (validation and runs)
    ac = read('fixtures/golden/automaton-cases.json')
    assert_true(ac['format'] == 'panda-garden-golden-automaton-cases', 'automaton cases format')
    n_validation = n_runs = 0
    for c in ac['cases']:
        if validate:
            validate('automaton-v1.schema.json', c['automaton'], c['id'])
        errors, warns = validate_automaton(c['automaton'],
                                           max_actions=c.get('rules', {}).get('maxActionsPerRule'))
        if c['category'] == 'validation':
            assert_true(errors == sorted(c['expected']['errors']), f'{c["id"]}: errors {errors}')
            assert_true(warns == sorted(c['expected']['warnings']), f'{c["id"]}: warnings {warns}')
            n_validation += 1
        else:
            assert_true(not errors, f'{c["id"]}: run case needs a valid automaton, got {errors}')
            valid_world(c['world'], c['id'])
            res = run(c['world'], c['automaton'], c['maxSteps'])
            exp = c['expected']
            for key in ('status', 'steps', 'stateId', 'errorCode', 'errorStep', 'errorActionIndex'):
                if key in exp:
                    assert_true(res.get(key) == exp[key], f'{c["id"]}: {key} {res.get(key)!r} != {exp[key]!r}')
            assert_true(normalize(res['world']) == normalize(exp['world']), f'{c["id"]}: world mismatch')
            n_runs += 1

    # Acceptor golden cases (PD-012): runs per help stage and validation
    acc = read('fixtures/golden/acceptor-cases.json')
    assert_true(acc['format'] == 'panda-garden-golden-acceptor-cases', 'acceptor cases format')
    for c in acc['cases']:
        if validate:
            validate('automaton-v1.schema.json', c['automaton'], c['id'])
        errors, warns = validate_automaton(c['automaton'], c['alphabet'], c['stage'])
        exp = c['expected']
        if c['category'] == 'validation':
            assert_true(errors == exp['errors'], f'{c["id"]}: errors {errors}')
            assert_true(warns == exp['warnings'], f'{c["id"]}: warnings {warns}')
        else:
            assert_true(not errors, f'{c["id"]}: run case needs a valid acceptor, got {errors}')
            verdict = run_acceptor(c['word'], c['automaton'], c['stage'])
            assert_true(verdict == exp.get('errorCode', exp.get('verdict')), f'{c["id"]}: {verdict}')

    # Seed levels and reference automata (PD-003, PD-005, PD-008)
    seed = read('src/content/levels/builtin-levels.json')['levels']
    refs = read('fixtures/levels/seed-reference-automata.json')['solutions']
    index = {(r['levelId'], r['revision']): r['automaton'] for r in refs}
    assert_true(len(seed) >= 6, 'expected at least six seed levels')
    assert_true(len({lvl['id'] for lvl in seed}) == len(seed), 'duplicate seed level id')
    total = 0
    n_acceptor = 0
    multi_state = 0
    used_sensors, used_actions, wraps = set(), set(), False
    for lvl in seed:
        assert_true(ID_PATTERN.match(lvl['id']), f'bad level id {lvl["id"]}')
        if validate:
            validate('level-v1.schema.json', lvl, lvl['id'])
        errs = level_errors(lvl)
        assert_true(not errs, f'{lvl["id"]}: level errors {errs}')
        a = index[(lvl['id'], lvl['revision'])]
        if validate:
            validate('automaton-v1.schema.json', a, lvl['id'] + ' reference')
        if lvl.get('mode') == 'acceptor':
            spec = lvl['acceptor']
            errors, warns = validate_automaton(a, spec['alphabet'], spec['stage'])
            assert_true(not errors, f'{lvl["id"]}: reference acceptor invalid {errors}')
            open_cases = {'ACCEPTOR_INCOMPLETE', 'END_OF_WORD_UNDECIDED'} & set(warns)
            assert_true(not open_cases, f'{lvl["id"]}: reference leaves cases open {open_cases}')
            for w in spec['words']:
                verdict = run_acceptor(w['word'], a, spec['stage'])
                assert_true(verdict == w['expected'], f'{lvl["id"]}/{w["id"]}: {verdict} != {w["expected"]}')
                total += 1
            n_acceptor += 1
            continue
        errors, _ = validate_automaton(a, max_actions=lvl.get('maxActionsPerRule'))
        assert_true(not errors, f'{lvl["id"]}: reference automaton invalid {errors}')
        multi_state += len(a['states']) >= 2
        for s in a['states']:
            used_sensors.update(s['selectedSensors'])
        for t in a['transitions']:
            used_actions.update(t['actions'])
        for test in lvl['testCases']:
            res = run(test['world'], a, test['maxSteps'])
            ok = all(check_criterion(res, c) for c in test['successCriteria']['all'])
            assert_true(ok, f'seed reference does not pass: {lvl["id"]}/{test["id"]}: {res["status"]}')
            wraps = wraps or crosses_edge(test['world'], a, test['maxSteps'])
            total += 1
    assert_true(multi_state >= 2, 'PD-008: at least two levels need a reference automaton with >= 2 states')
    assert_true(used_sensors == set(SENSORS), f'PD-008: sensors unused {set(SENSORS) - used_sensors}')
    assert_true(used_actions == set(ACTIONS), f'PD-008: actions unused {set(ACTIONS) - used_actions}')
    assert_true(wraps, 'PD-008: at least one reference run must cross a torus edge')

    print(f'OK: {len(adr)} ADRs, {n_codes} diagnostic codes in the catalog, {n_links} relative links, '
          f'{len(images)} referenced graphics, {len(store)} schemas, '
          f'{len(g["cases"])} engine golden cases, {n_validation} automaton validation cases, '
          f'{n_runs} automaton run cases, {len(acc["cases"])} acceptor cases, '
          f'{len(seed)} seed levels ({n_acceptor} acceptor levels), '
          f'{total} seed-world and example-word reference checks')
    if validate:
        print('OK: fixtures validated against JSON schemas (jsonschema, Draft-7 keyword subset)')
    else:
        print('SKIPPED: JSON-schema validation of fixtures (Python package "jsonschema" not installed); '
              '$id/$ref consistency was checked')
    print('IMPORTANT: Only a Python fixture sanity-check. No TypeScript application or Android emulator tested.')


def crosses_edge(world, program, max_steps):
    """True if any move/push during the run wraps around the torus."""
    states = {s['id']: s for s in program['states']}
    state, curr, steps = program['startStateId'], deepcopy(world), 0
    while state != STOP and steps < max_steps:
        sel = states[state]['selectedSensors']
        values = {k: sense(curr, k) for k in sel}
        t = [t for t in program['transitions'] if t['from'] == state and matches(t, sel, values)][0]
        for a in t['actions']:
            before = at(curr['panda'])
            action(curr, a)
            dx, dy = VECTORS[curr['panda']['direction']]
            if a == 'move' and (before[0] + dx, before[1] + dy) != at(curr['panda']):
                return True
        state, steps = t['to'], steps + 1
    return False


if __name__ == '__main__':
    try:
        main()
    except Exception as ex:  # noqa: BLE001 - report any failure as preflight failure
        print(f'FAIL: {ex}', file=sys.stderr)
        sys.exit(1)
