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
from collections import deque
from copy import deepcopy
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRS = ('docs/specification', 'docs/decisions', 'docs/design/references', 'fixtures/schemas',
        'fixtures/golden', 'fixtures/levels', 'docs/legal', 'bootstrap')
SENSORS = ('rockFront', 'rockLeft', 'rockRight', 'bonsaiFront', 'onBlossom', 'blossomKind')
# Answers per sensor; "Bambus?" (blossomKind) has three (PD-012).
DOMAINS = {s: (True, False) for s in SENSORS}
DOMAINS['blossomKind'] = ('none', 'pink', 'white')
# Stored stages of acceptors (ADR-133): `classic` is the level rule „Ohne Falle“, every other stage
# „Mit Falle“ (PD-076). decide: an open end is an error; silent: a missing rule says „Nein“.
WITH_TRAP = {'decide': True, 'silent': False}
STAGES = {
    'explicit': WITH_TRAP,
    'readsForward': WITH_TRAP,
    'acceptingStates': WITH_TRAP,
    'classic': {'decide': False, 'silent': True},
}
ACTIONS = ('move', 'turnLeft', 'turnRight', 'pickBlossom', 'placeBlossom')
DIRECTIONS = ('north', 'east', 'south', 'west')
VECTORS = {'north': (0, -1), 'east': (1, 0), 'south': (0, 1), 'west': (-1, 0)}
STOP = 'STOP'
SCHEMA_BASE = 'https://pandomat.invalid/schemas/'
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


def validate_automaton(a, alphabet=('none', 'pink'), stage='explicit', max_actions=None, structure_only=False,
                       allowed_sensors=None, nondeterminism=None):
    """Two-phase validation per diagnostics-and-run-status.md §3. Returns (errors, warnings) as sorted code sets.
    With structure_only, only phase 1 runs (structure, references, conditions, limits). allowed_sensors: the
    sensors a level offers (allowedSensors, ADR-105); None means every sensor. nondeterminism (PD-079):
    'nextStates' allows several rules for one symbol, 'jumps' also jumps; both are always „Ohne Falle“."""
    errors, warnings_ = set(), set()
    acceptor = a.get('kind') == 'acceptor'
    if nondeterminism is not None:
        stage = 'classic'
    if acceptor:
        for s in a['states']:
            if s['selectedSensors'] != ['blossomKind']:
                errors.add('ACCEPTOR_SENSOR_NOT_ALLOWED')
        for t in a['transitions']:
            if t['to'] == STOP:
                errors.add('ACCEPTOR_STOP_NOT_ALLOWED')
            if t['actions'] != ['move'] and not is_jump(t):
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
    if errors or structure_only:
        return sorted(errors), []
    # Phase 2
    for sid, s in states.items():
        sel = s['selectedSensors']
        outgoing = [t for t in a['transitions'] if t['from'] == sid]
        if acceptor:
            # Jumps read nothing: they neither overlap a rule nor cover a symbol (PD-079).
            if nondeterminism != 'jumps' and any(is_jump(t) for t in outgoing):
                errors.add('JUMP_NOT_ALLOWED')
            outgoing = [t for t in outgoing if not is_jump(t)]
        for t1, t2 in itertools.combinations(outgoing, 2):
            if overlaps(t1, t2, sel) and not (acceptor and nondeterminism is not None):
                errors.add('OVERLAPPING_TRANSITIONS')
        # PD-011: a level may allow fewer actions per rule (maxActionsPerRule), usually one
        if max_actions is not None and any(len(t['actions']) > max_actions for t in outgoing):
            errors.add('MULTIPLE_ACTIONS')
        # ADR-105: a level may withhold sensors (allowedSensors)
        if allowed_sensors is not None and set(sel) - set(allowed_sensors):
            errors.add('SENSOR_NOT_AVAILABLE')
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


def configuration(state, w):
    """State plus world without decoration, independent of list order and of the default kind (ADR-098)."""
    p = w['panda']
    cells = lambda layer: tuple(sorted(at(c) for c in w[layer]))  # noqa: E731
    blossoms = tuple(sorted((b['x'], b['y'], b.get('kind', 'pink')) for b in w['blossoms']))
    return state, (p['x'], p['y'], p['direction']), cells('rocks'), cells('bonsais'), blossoms


def run(world, program, max_steps, detect_cycles=False):
    """Runs a validated automaton per PD-005. Returns a result dict.
    detect_cycles: a repeated configuration proves an endless run; it ends there with
    stepLimitExceeded and 'cycle' {from, length} (ADR-098)."""
    states = {s['id']: s for s in program['states']}
    state = program['startStateId']
    curr = deepcopy(world)
    steps = 0
    seen = {} if detect_cycles else None
    while True:
        if state == STOP:
            return {'status': 'haltedNormally', 'world': curr, 'steps': steps, 'stateId': STOP}
        if seen is not None:
            key = configuration(state, curr)
            if key in seen:
                return {'status': 'stepLimitExceeded', 'world': curr, 'steps': steps, 'stateId': state,
                        'cycle': {'from': seen[key], 'length': steps - seen[key]}}
            seen[key] = steps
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


# ------------------------------------------------------------- several runs (PD-079)

def is_jump(t):
    """A jump of an acceptor: no action and no symbol read."""
    return t['actions'] == [] and t['conditions'].get('blossomKind', 'any') == 'any'


def in_program_order(a, ids):
    return [s['id'] for s in a['states'] if s['id'] in set(ids)]


def outgoing_of(a, state):
    return [t for t in a['transitions'] if t['from'] == state]


def reading_rules(a, state, symbol):
    return [t for t in outgoing_of(a, state)
            if not is_jump(t) and matches(t, ['blossomKind'], {'blossomKind': symbol})]


def jump_closure(a, states):
    """(set, predecessors): every state reachable by jumps alone, and for each newly reached state the
    first jump that reached it, searching breadth-first from the states in program order."""
    reached, todo, via = set(states), in_program_order(a, states), {}
    for frm in todo:  # the loop also visits the states appended while it runs
        for t in outgoing_of(a, frm):
            if is_jump(t) and t['to'] not in reached:
                reached.add(t['to'])
                via[t['to']] = (frm, t['id'])
                todo.append(t['to'])
    return in_program_order(a, reached), via


def nfa_sets(a, word):
    """[(set, predecessors)] for the start and after each symbol (game-semantics §5b); stops after the
    first empty set. A state's predecessor is the first rule that reached it in program order, else the
    first jump."""
    start, via = jump_closure(a, [a['startStateId']])
    out = [(start, via)]
    for symbol in word:
        current = out[-1][0]
        if not current:
            break
        moves = [(s, t) for s in current for t in reading_rules(a, s, symbol)]
        closed, jumps = jump_closure(a, [t['to'] for _, t in moves])
        firsts = {}
        for s, t in moves:
            firsts.setdefault(t['to'], (s, t['id']))
        out.append((closed, {**jumps, **firsts}))
    return out


STATE_TABLE_ROWS_MAX = 8


# „Finde alle Läufe“ (PD-088): two to six runs per word (src/core/nfa.ts).
FIND_ALL_RUNS_MAX = 6

# „Mitlaufen“ (PD-085): at most 8 symbols per word and 48 answers per level (src/core/follow-run.ts).
FOLLOW_WORD_MAX = 8
FOLLOW_ANSWERS_MAX = 48


def table_columns(alphabet):
    """The columns of a state table: bamboo first, the gap last, like the rule table (PD-095)."""
    return [s for s in alphabet if s != 'none'] + [s for s in alphabet if s == 'none']


def state_table(a, alphabet, rows_max=STATE_TABLE_ROWS_MAX):
    """„Zustandstabelle“ (PD-083): [(set, [next row per symbol], accepting)] in breadth-first order from
    the start set, or None beyond rows_max rows. Columns: bamboo first, the gap last (PD-095)."""
    alphabet = table_columns(alphabet)
    sets = [jump_closure(a, [a['startStateId']])[0]]
    rows = []
    i = 0
    while i < len(sets):
        nxt = []
        for symbol in alphabet:
            moved = [t['to'] for s in sets[i] for t in reading_rules(a, s, symbol)]
            to = jump_closure(a, moved)[0]
            if to not in sets:
                sets.append(to)
            nxt.append(sets.index(to))
        accepting = any(s.get('accepting') is True for s in a['states'] if s['id'] in sets[i])
        rows.append((sets[i], nxt, accepting))
        if len(sets) > rows_max:
            return None
        i += 1
    return rows


def jump_table(a, alphabet, rows_max=STATE_TABLE_ROWS_MAX):
    """„Sprungtabelle“ (PD-098): [(state, reach, [targets per symbol], accepting)], one row per state,
    or None beyond rows_max states. reach: the states reachable without reading; the targets are those
    of the reading rules of reach, without the jumps after reading (src/core/state-table.ts)."""
    if len(a['states']) > rows_max:
        return None
    rows = []
    for s in a['states']:
        reach = jump_closure(a, [s['id']])[0]
        nxt = [in_program_order(a, [t['to'] for r in reach for t in reading_rules(a, r, symbol)])
               for symbol in table_columns(alphabet)]
        accepting = any(x.get('accepting') is True for x in a['states'] if x['id'] in reach)
        rows.append((s['id'], reach, nxt, accepting))
    return rows


def has_jumps(a):
    return any(is_jump(t) for t in a['transitions'])


def nfa_outcome(a, word):
    """(verdict, haltReason, steps) of all runs at once."""
    sets = nfa_sets(a, word)
    steps, last = len(sets) - 1, sets[-1][0]
    if steps < len(word):
        return 'reject', 'noStateLeft', steps
    accepting = any(s.get('accepting') is True for s in a['states'] if s['id'] in last)
    return ('accept' if accepting else 'reject'), 'endOfWord', steps


def nfa_accepting_run(a, word):
    """The run shown after Ja: back from the first Ja-state of the last set along the predecessors."""
    sets = nfa_sets(a, word)
    if len(sets) - 1 < len(word):
        return None
    end = next((sid for sid in sets[-1][0] if any(s['id'] == sid and s.get('accepting') is True
                                                    for s in a['states'])), None)
    if end is None:
        return None
    jumps = {t['id'] for t in a['transitions'] if is_jump(t)}
    path, k = [end], len(sets) - 1
    while path[0] in sets[k][1]:
        frm, tid = sets[k][1][path[0]]
        path.insert(0, frm)
        if tid not in jumps:
            k -= 1
    return path


def nfa_run_count(a, word, limit=100_000):
    """Number of runs (the Lauf-Tabelle): each choice in program order; a run ends after the whole word
    or when nothing is left to do; within one position a run never jumps back to a state it visited."""
    count = 0

    def go(state, pos, here):
        nonlocal count
        assert_true(count < limit, 'too many runs for a golden case')
        symbol = word[pos] if pos < len(word) else None
        reading = [] if symbol is None else reading_rules(a, state, symbol)
        jumps = [t for t in outgoing_of(a, state) if is_jump(t) and t['to'] not in here]
        if symbol is None or not (reading or jumps):
            count += 1
        for t in outgoing_of(a, state):
            if t in jumps:
                go(t['to'], pos, here | {t['to']})
            elif t in reading:
                go(t['to'], pos + 1, {t['to']})

    go(a['startStateId'], 0, {a['startStateId']})
    return count


RUN_LIST_MAX = 16  # runs the Lauf-Tabelle lists (RUN_LIST_MAX in core/nfa.ts)


def nfa_run_ends(a, word, limit=RUN_LIST_MAX + 1):
    """Whether each run (in the order of nfa_run_count, at most `limit`) read the whole word and ends in a
    Ja-state; a run that is over early never does."""
    ends = []

    def go(state, pos, here):
        if len(ends) >= limit:
            return
        symbol = word[pos] if pos < len(word) else None
        reading = [] if symbol is None else reading_rules(a, state, symbol)
        jumps = [t for t in outgoing_of(a, state) if is_jump(t) and t['to'] not in here]
        if symbol is None:
            ends.append(next(s for s in a['states'] if s['id'] == state).get('accepting') is True)
        elif not (reading or jumps):
            ends.append(False)
        for t in outgoing_of(a, state):
            if t in jumps:
                go(t['to'], pos, here | {t['to']})
            elif t in reading:
                go(t['to'], pos + 1, {t['to']})

    go(a['startStateId'], 0, {a['startStateId']})
    return ends


def why_answer(a, word):
    """„Warum?“ (PD-089): someYes or noneYes, defined only for two to 16 runs and, for a Ja-word, a run that
    does not end in a Ja-state."""
    ends = nfa_run_ends(a, word)
    if len(ends) > RUN_LIST_MAX:
        return 'undefined', 'tooManyRuns'
    if len(ends) < 2:
        return 'undefined', 'oneRun'
    if all(ends):
        return 'undefined', 'everyRunYes'
    return 'ok', 'someYes' if any(ends) else 'noneYes'


def chosen_run(a, word, choices):
    """„Selbst wählen“: (states, verdict, haltReason) of the run that the choices pick. With one candidate
    the step needs no choice; at the end of the word the run may also end ('end')."""
    states, pos, choices = [a['startStateId']], 0, list(choices)
    while True:
        state = states[-1]
        symbol = word[pos] if pos < len(word) else None
        options = [t for t in outgoing_of(a, state)
                   if is_jump(t) or (symbol is not None and t in reading_rules(a, state, symbol))]
        if symbol is None and options:
            options.append('end')
        if not options:
            accepting = next(s for s in a['states'] if s['id'] == state).get('accepting') is True
            if symbol is None:
                return states, 'accept' if accepting else 'reject', 'endOfWord'
            return states, 'reject', 'runOver'
        if len(options) == 1:
            pick = options[0]
        else:
            wanted = choices.pop(0)
            pick = next(o for o in options if (o == 'end' and wanted == 'end')
                        or (o != 'end' and o['id'] == wanted))
        if pick == 'end':
            accepting = next(s for s in a['states'] if s['id'] == state).get('accepting') is True
            assert_true(not choices, 'unused choices')
            return states, 'accept' if accepting else 'reject', 'endOfWord'
        states.append(pick['to'])
        if not is_jump(pick):
            pos += 1


def acceptor_verdict(word, a, stage, nondeterminism=None):
    """The verdict of a deterministic or a nondeterministic acceptor."""
    return run_acceptor(word, a, stage) if nondeterminism is None else nfa_outcome(a, word)[0]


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
    if typ == 'noBlossomAt':
        return all(at(b) != (c['x'], c['y']) for b in w['blossoms'])
    raise ValueError('unknown criterion ' + typ)


WORD_SYMBOLS = ('none', 'pink', 'white')
STATES_MAX, TEST_CASES_MAX, WORDS_MAX, WORD_LENGTH_MAX, MAX_STEPS_MAX = 50, 10, 63, 40, 100_000


def level_mode(lvl):
    return lvl.get('mode', 'program')


def task_type(lvl):
    return lvl.get('task', {}).get('type', 'build')


def level_errors(lvl):
    """Error codes of level validation (diagnostics §5), including the task-type fields (PD-034)."""
    return sorted(set(base_level_errors(lvl) + task_errors(lvl)))


def base_level_errors(lvl):
    errors = []
    spec = lvl.get('acceptor')
    if (level_mode(lvl) == 'acceptor') != (spec is not None):
        return ['ACCEPTOR_SPEC_MISMATCH']
    if spec is not None:
        alphabet = [s for s in WORD_SYMBOLS if s in spec['alphabet']]
        if (lvl['testCases'] or 'none' not in alphabet or len(alphabet) < 2
                or len(alphabet) != len(spec['alphabet'])):
            errors.append('ACCEPTOR_SPEC_MISMATCH')
        words = spec['words']
        if len(words) > WORDS_MAX:
            errors.append('LIMIT_EXCEEDED')
        # A distinguish level has no example words: the learner finds the word (ADR-099); a state
        # table replaces them (PD-083).
        if not words and task_type(lvl) not in ('distinguish', 'stateTable'):
            errors.append('NO_MAIN_TEST_CASE')
        if len({w['id'] for w in words}) != len(words):
            errors.append('DUPLICATE_TEST_CASE_ID')
        keys = [','.join(w['word']) for w in words]
        if len(set(keys)) != len(keys):
            errors.append('DUPLICATE_WORD')
        if any(len(w['word']) > WORD_LENGTH_MAX for w in words):
            errors.append('LIMIT_EXCEEDED')
        if any(s not in alphabet for w in words for s in w['word']):
            errors.append('WORD_SYMBOL_NOT_IN_ALPHABET')
        # PD-079: several runs only „Ohne Falle“; a run view only with several runs
        # „Läufe probieren“ while answering only in a „Was passiert?“ level with several runs
        try_runs = 'tryRuns' in spec and ('nondeterminism' not in spec
                                          or (lvl.get('task') or {}).get('type') != 'predict')
        if ('nondeterminism' in spec and spec['stage'] != 'classic') or ('runView' in spec and 'nondeterminism' not in spec) or try_runs:
            errors.append('ACCEPTOR_SPEC_MISMATCH')
        # An automaton shown beside the task may use several next states and jumps.
        given = spec.get('given')
        if given is not None and (not is_acceptor(given)
                                  or validate_automaton(given, alphabet, 'classic', nondeterminism='jumps')[0]):
            errors.append('TASK_SPEC_MISMATCH')
        # The given automaton as its state table (PD-083): needs the automaton, and must fit on a screen.
        if 'givenTable' in spec and (given is None or (
                not has_jumps(given) or jump_table(given, alphabet) is None
                if spec['givenTable'] == 'jumps' else state_table(given, alphabet) is None)):
            errors.append('TASK_SPEC_MISMATCH')
        return errors
    tcs = lvl['testCases']
    if len(tcs) > TEST_CASES_MAX:
        errors.append('LIMIT_EXCEEDED')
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
        if not (isinstance(t['maxSteps'], int) and 1 <= t['maxSteps'] <= MAX_STEPS_MAX):
            errors.append('LIMIT_EXCEEDED')
        errors += world_errors(w)
    return errors


# ------------------------------------------------------------- task types (PD-034)

QUESTION_STEP_MAX, QUESTIONS_MAX = 30, 10
ACCEPTOR_QUESTIONS = ('verdict', 'belongs', 'statesAfter', 'runCount', 'why')
# Questions about several runs (PD-079): only in nondeterministic levels.
NONDETERMINISTIC_QUESTIONS = ('statesAfter', 'runCount', 'why')
NO_STATE = '-'


def context_of(lvl):
    """(alphabet, stage) an automaton of this level is validated and run with."""
    spec = lvl.get('acceptor')
    return (spec['alphabet'], spec['stage']) if spec else (('none', 'pink'), 'explicit')


def nondeterminism_of(lvl):
    """'nextStates', 'jumps' or None (a DFA) – the level rule of PD-079."""
    return (lvl.get('acceptor') or {}).get('nondeterminism')


def is_acceptor(a):
    return a.get('kind') == 'acceptor'


def given_program_errors(lvl, program, must_run):
    """A given program must run (predict, distinguish); a start program only needs a valid structure."""
    if (level_mode(lvl) == 'acceptor') != is_acceptor(program):
        return ['START_KIND_MISMATCH']
    alphabet, stage = context_of(lvl)
    errors, _ = validate_automaton(program, alphabet, stage, lvl.get('maxActionsPerRule'),
                                   structure_only=not must_run, allowed_sensors=lvl.get('allowedSensors'),
                                   nondeterminism=nondeterminism_of(lvl))
    return ['TASK_SPEC_MISMATCH'] if errors else []


def world_ids(lvl):
    """Ids a question may name: the test worlds, or the example words of an acceptor level."""
    spec = lvl.get('acceptor')
    return [w['id'] for w in spec['words']] if spec else [t['id'] for t in lvl['testCases']]


def question_errors(lvl, questions):
    errors = []
    acceptor = level_mode(lvl) == 'acceptor'
    ids = set(world_ids(lvl))
    if not 1 <= len(questions) <= QUESTIONS_MAX:
        errors.append('TASK_SPEC_MISMATCH')
    if len({q['id'] for q in questions}) != len(questions):
        errors.append('TASK_SPEC_MISMATCH')
    for q in questions:
        if ((q['kind'] in ACCEPTOR_QUESTIONS) != acceptor
                or (q['kind'] in NONDETERMINISTIC_QUESTIONS and nondeterminism_of(lvl) is None)
                # „Warum?“ asks about the runs of an automaton, which a pattern level does not show (PD-089).
                or (q['kind'] == 'why' and 'pattern' in lvl.get('task', {}))):
            errors.append('TASK_SPEC_MISMATCH')
        if q['kind'] == 'failingWorld':
            world_ok = 'testCaseId' not in q
        else:
            world_ok = q.get('testCaseId') in ids
        step = q.get('step')
        if q['kind'] == 'stateAfter':
            step_ok = isinstance(step, int) and 1 <= step <= QUESTION_STEP_MAX
        elif q['kind'] == 'statesAfter':  # the set after 0 … n symbols of the word
            word = next((w['word'] for w in lvl['acceptor']['words'] if w['id'] == q.get('testCaseId')), []) \
                if 'acceptor' in lvl else []
            step_ok = isinstance(step, int) and 0 <= step <= len(word)
        else:
            step_ok = step is None
        if not (world_ok and step_ok):
            errors.append('QUESTION_TARGET_MISSING')
    return errors


def missing_lock_targets(start, locks):
    states = {s['id'] for s in start['states']}
    rules = {t['id'] for t in start['transitions']}
    return ([i for i in locks.get('lockedStates', []) if i not in states]
            + [i for i in locks.get('lockedRules', []) if i not in rules])


def task_errors(lvl):
    """Start program, locks and state limit only in build levels; questions only in predict levels;
    two acceptors only in distinguish levels (ADR-100)."""
    errors = []
    build = task_type(lvl) == 'build' and level_mode(lvl) != 'direct'
    if not build and any(k in lvl for k in ('start', 'maxStates', 'offerSplit')):
        errors.append('TASK_SPEC_MISMATCH')
    if 'locks' in lvl and 'start' not in lvl:
        errors.append('TASK_SPEC_MISMATCH')
    # ADR-105: only program levels withhold sensors; acceptors always read „Bambus?“
    sensors = lvl.get('allowedSensors')
    if sensors is not None and (level_mode(lvl) != 'program' or len(set(sensors)) != len(sensors)):
        errors.append('TASK_SPEC_MISMATCH')
    if 'maxStates' in lvl and not (isinstance(lvl['maxStates'], int) and 1 <= lvl['maxStates'] <= STATES_MAX):
        errors.append('TASK_SPEC_MISMATCH')
    start = lvl.get('start')
    if start is not None:
        errors += given_program_errors(lvl, start['automaton'], must_run=False)
        if (start['purpose'] == 'continue') != ('fromLevel' in start) or start.get('fromLevel') == lvl['id']:
            errors.append('TASK_SPEC_MISMATCH')
        if 'locks' in lvl and missing_lock_targets(start['automaton'], lvl['locks']):
            errors.append('LOCK_TARGET_MISSING')
    task = lvl.get('task')
    if task is not None and task['type'] == 'predict':
        if level_mode(lvl) == 'direct':
            errors.append('TASK_SPEC_MISMATCH')
        if 'program' in task:
            errors += given_program_errors(lvl, task['program'], must_run=True)
        elif any(q['kind'] != 'belongs' for q in task['questions']):
            errors.append('TASK_SPEC_MISMATCH')
        errors += question_errors(lvl, task['questions'])
    if task is not None and task['type'] == 'distinguish':
        if level_mode(lvl) != 'acceptor' or lvl.get('acceptor', {}).get('words'):
            errors.append('TASK_SPEC_MISMATCH')
        for program in task['programs']:
            errors += given_program_errors(lvl, program, must_run=True)
            # „Mit Falle“: no open case, so every word gets two verdicts (ADR-099).
            spec = lvl.get('acceptor')
            if spec is not None and spec['stage'] != 'classic' and is_acceptor(program):
                _, warns = validate_automaton(program, spec['alphabet'], spec['stage'])
                if {'ACCEPTOR_INCOMPLETE', 'END_OF_WORD_UNDECIDED'} & set(warns):
                    errors.append('TASK_SPEC_MISMATCH')
        if any(not n.strip() or len(n) > 40 for n in task['names']):
            errors.append('TASK_SPEC_MISMATCH')
    if task is not None and task['type'] == 'findRun':
        # „Lauf finden“ (PD-079): a nondeterministic program with a run to Ja for every word;
        # „Finde alle Läufe“ (PD-088): words that say what the program says, with two to six runs each
        if level_mode(lvl) != 'acceptor' or nondeterminism_of(lvl) is None:
            errors.append('TASK_SPEC_MISMATCH')
        program_errors = given_program_errors(lvl, task['program'], must_run=True)
        errors += program_errors
        words = lvl.get('acceptor', {}).get('words', [])
        find_all = task.get('all') is True
        if not program_errors and any(
                (w['expected'] != nfa_outcome(task['program'], w['word'])[0]) if find_all
                else (w['expected'] != 'accept' or nfa_outcome(task['program'], w['word'])[0] != 'accept')
                for w in words):
            errors.append('TASK_SPEC_MISMATCH')
        if find_all and not program_errors and any(
                not 2 <= nfa_run_count(task['program'], w['word']) <= FIND_ALL_RUNS_MAX for w in words):
            errors.append('TASK_SPEC_MISMATCH')
        # The runs are written into a table by hand (PD-097): short words and few rows in all.
        rows = (sum(nfa_run_count(task['program'], w['word']) for w in words) if not program_errors else 0)             if find_all else len(words)
        if any(len(w['word']) > FOLLOW_WORD_MAX for w in words) or rows > FOLLOW_ANSWERS_MAX:
            errors.append('TASK_SPEC_MISMATCH')
    if task is not None and task['type'] == 'followRun':
        # „Mitlaufen“ (PD-085): all runs at once, words that say what the program says, a short table
        spec = lvl.get('acceptor')
        if level_mode(lvl) != 'acceptor' or spec is None or spec.get('runView') == 'choose':
            errors.append('TASK_SPEC_MISMATCH')
        if task.get('showRuns') is True and nondeterminism_of(lvl) is None:
            errors.append('TASK_SPEC_MISMATCH')
        program_errors = given_program_errors(lvl, task['program'], must_run=True)
        errors += program_errors
        words = (spec or {}).get('words', [])
        if not program_errors and any(w['expected'] != nfa_outcome(task['program'], w['word'])[0] for w in words):
            errors.append('TASK_SPEC_MISMATCH')
        if any(len(w['word']) > FOLLOW_WORD_MAX for w in words) or sum(len(w['word']) + 1 for w in words) > FOLLOW_ANSWERS_MAX:
            errors.append('TASK_SPEC_MISMATCH')
    if task is not None and task['type'] == 'stateTable':
        # „Zustandstabelle“ (PD-083, PD-087): a program whose table fits; no example words
        if level_mode(lvl) != 'acceptor':
            errors.append('TASK_SPEC_MISMATCH')
        program_errors = given_program_errors(lvl, task['program'], must_run=True)
        errors += program_errors
        spec = lvl.get('acceptor', {})
        if spec.get('words'):
            errors.append('TASK_SPEC_MISMATCH')
        jumps = task.get('table') == 'jumps'
        table_of = jump_table if jumps else state_table
        if not program_errors and 'alphabet' in spec and table_of(task['program'], spec['alphabet']) is None:
            errors.append('TASK_SPEC_MISMATCH')
        # „Sprungtabelle“ (PD-098): a program with jumps, at a level with jumps
        if jumps and (spec.get('nondeterminism') != 'jumps' or not has_jumps(task['program'])):
            errors.append('TASK_SPEC_MISMATCH')
    return errors


def check_state_table(program, alphabet, where):
    """The table, read as an automaton with one rule per symbol, says what the NFA says on every word
    up to length 6 (PD-083): the rows are the right sets."""
    rows = state_table(program, alphabet)
    assert_true(rows is not None, f'{where}: state table too big')
    columns = table_columns(alphabet)
    for word in words_up_to(alphabet, 6):
        row = 0
        for symbol in word:
            row = rows[row][1][columns.index(symbol)]
        verdict = 'accept' if rows[row][2] else 'reject'
        assert_true(verdict == nfa_outcome(program, word)[0], f'{where}: state table differs on {word}')
    return len(rows)


def check_jump_table(program, alphabet, where):
    """The jump table, read as an automaton without jumps (each row a state, each cell its rules),
    says what the program says on every word up to length 6 (PD-098)."""
    rows = jump_table(program, alphabet)
    assert_true(rows is not None, f'{where}: jump table too big')
    columns = table_columns(alphabet)
    table = {state: (nxt, accepting) for state, _, nxt, accepting in rows}
    for word in words_up_to(alphabet, 6):
        current = [program['startStateId']]
        for symbol in word:
            current = sorted({to for s in current for to in table[s][0][columns.index(symbol)]})
        verdict = 'accept' if any(table[s][1] for s in current) else 'reject'
        assert_true(verdict == nfa_outcome(program, word)[0], f'{where}: jump table differs on {word}')
    return len(rows)


def sorted_sensors(state):
    return [s for s in SENSORS if s in state['selectedSensors']]


def same_conditions(a, b, sensors=None):
    """Same conditions on `sensors`; by default on every sensor either rule mentions."""
    if sensors is None:
        sensors = [k for k in SENSORS if k in a['conditions'] or k in b['conditions']]
    return all(a['conditions'].get(k) == b['conditions'].get(k) for k in sensors)


def program_changes(start, current):
    """Every change from start to current as 'kind target', compared by state and rule id (ADR-096)."""
    out = []
    before = {s['id']: s for s in start['states']}
    now = {s['id']: s for s in current['states']}
    out += [f'addStates state:{i}' for i in now if i not in before]
    for i, s in before.items():
        if i not in now:
            out.append(f'removeStates state:{i}')
            continue
        if sorted_sensors(s) != sorted_sensors(now[i]):
            out.append(f'sensors state:{i}')
        if s.get('accepting') != now[i].get('accepting'):
            out.append(f'accepting state:{i}')
    # A new start state changes where every run begins: a change of targets.
    if start['startStateId'] != current['startStateId']:
        out.append('targets automaton')
    rules_before = {t['id']: t for t in start['transitions']}
    rules_now = {t['id']: t for t in current['transitions']}
    # An acceptor's jump is a kind of change of its own (PD-096).
    acceptor = 'acceptor' in (start.get('kind'), current.get('kind'))

    def jump_rule(t):
        return acceptor and is_jump(t)
    out += [f"{'jumps' if jump_rule(t) else 'addRules'} transition:{i}" for i, t in rules_now.items()
            if i not in rules_before]
    for i, t in rules_before.items():
        n = rules_now.get(i)
        removed = 'jumps' if jump_rule(t) else 'removeRules'
        if n is None:
            out.append(f'{removed} transition:{i}')
            continue
        if n['from'] != t['from']:
            # A rule that moved to another state is a different rule: one change, nothing more.
            out.append(f'{removed} transition:{i}')
            continue
        # Conditions on a sensor that was added or removed belong to the change of sensors.
        selected_before = before[t['from']]['selectedSensors'] if t['from'] in before else []
        selected_now = now[t['from']]['selectedSensors'] if t['from'] in now else []
        common = [k for k in SENSORS if k in selected_before and k in selected_now]
        if not same_conditions(t, n, common):
            out.append(f'conditions transition:{i}')
        if t['actions'] != n['actions']:
            out.append(f'actions transition:{i}')
        if t['to'] != n['to']:
            out.append(f"{'jumps' if jump_rule(t) and jump_rule(n) else 'targets'} transition:{i}")
    return out


def same_rule(a, b):
    return (b is not None and a['from'] == b['from'] and a['to'] == b['to'] and a['actions'] == b['actions']
            and same_conditions(a, b))


def locks_respected(start, current, locks):
    """Every broken lock as 'LOCKED_PART_CHANGED <target> lock=<kind|state|rule>' (ADR-096)."""
    if locks is None:
        return []
    out = []
    editable = locks.get('editable')
    if editable is not None:
        for change in program_changes(start, current):
            kind, target = change.split(' ')
            if kind not in editable:
                out.append(f'LOCKED_PART_CHANGED {target} lock={kind}')
    states_now = {s['id']: s for s in current['states']}
    for i in locks.get('lockedStates', []):
        before = next((s for s in start['states'] if s['id'] == i), None)
        if before is None:
            continue
        now = states_now.get(i)
        rules_before = [t for t in start['transitions'] if t['from'] == i]
        rules_now = [t for t in current['transitions'] if t['from'] == i]
        by_id = {t['id']: t for t in rules_now}
        same = (now is not None and sorted_sensors(before) == sorted_sensors(now)
                and before.get('accepting') == now.get('accepting') and len(rules_before) == len(rules_now)
                and all(same_rule(t, by_id.get(t['id'])) for t in rules_before))
        if not same:
            out.append(f'LOCKED_PART_CHANGED state:{i} lock=state')
    rules_now = {t['id']: t for t in current['transitions']}
    for i in locks.get('lockedRules', []):
        before = next((t for t in start['transitions'] if t['id'] == i), None)
        if before is not None and not same_rule(before, rules_now.get(i)):
            out.append(f'LOCKED_PART_CHANGED transition:{i} lock=rule')
    return out


def level_requirements(lvl, automaton, start=None):
    """Requirements that block completion but not runs (diagnostics §5a): locks and the state limit."""
    base = start or lvl.get('start', {}).get('automaton')
    out = locks_respected(base, automaton, lvl.get('locks')) if base is not None else []
    if 'maxStates' in lvl and len(automaton['states']) > lvl['maxStates']:
        out.append(f'TOO_MANY_STATES automaton actual={len(automaton["states"])} max={lvl["maxStates"]}')
    return out


def test_outcome(program, tc):
    """Result of one test world (diagnostics §8) without cycle detection."""
    res = run(tc['world'], program, tc['maxSteps'])
    if res['status'] != 'haltedNormally':
        return res['status']
    return 'pass' if all(check_criterion(res, c) for c in tc['successCriteria']['all']) else 'fail'


def expected_answer(lvl, q):
    """('ok', answer) or ('undefined', reason) of a predict question (ADR-098); answers are never stored."""
    spec = lvl.get('acceptor')
    entry = next((w for w in spec['words'] if w['id'] == q.get('testCaseId')), None) if spec else None
    if q['kind'] == 'belongs':
        return ('ok', entry['expected']) if entry else ('undefined', 'world')
    program = lvl['task'].get('program') if task_type(lvl) == 'predict' else None
    if program is None:
        return 'undefined', 'program'
    if q['kind'] == 'failingWorld':
        return 'ok', ','.join(t['id'] for t in lvl['testCases'] if test_outcome(program, t) != 'pass')
    if q['kind'] == 'verdict':
        if entry is None:
            return 'undefined', 'world'
        verdict = acceptor_verdict(entry['word'], program, spec['stage'], nondeterminism_of(lvl))
        return ('ok', verdict) if verdict in ('accept', 'reject') else ('undefined', 'noVerdict')
    if q['kind'] in NONDETERMINISTIC_QUESTIONS:
        if entry is None:
            return 'undefined', 'world'
        if q['kind'] == 'runCount':
            return 'ok', str(nfa_run_count(program, entry['word']))
        if q['kind'] == 'why':
            return why_answer(program, entry['word'])
        sets = nfa_sets(program, entry['word'][:q['step']])
        states = sets[-1][0] if len(sets) - 1 == q['step'] else []
        return 'ok', ','.join(states) or NO_STATE
    tc = next((t for t in lvl['testCases'] if t['id'] == q.get('testCaseId')), None)
    if tc is None:
        return 'undefined', 'world'
    if q['kind'] == 'stateAfter':
        k = q.get('step', 0)
        # The learner's run stops at the world's step limit: later steps are never shown.
        if k > tc['maxSteps']:
            return 'undefined', 'stepLimit'
        res = run(tc['world'], program, k)
        if res['steps'] == k and res['status'] != 'error':
            return 'ok', res['stateId']
        return 'undefined', 'tooShort'
    res = run(tc['world'], program, tc['maxSteps'], detect_cycles=True)
    ended = res['status'] in ('haltedNormally', 'error')
    halted = res['status'] == 'haltedNormally'
    p = res['world']['panda']
    if q['kind'] == 'outcome':
        if ended:
            return 'ok', 'halts' if halted else 'error'
        # "Never stops" only with a proven cycle; reaching the step limit proves nothing.
        return ('ok', 'neverStops') if 'cycle' in res else ('undefined', 'stepLimit')
    answers = {
        'endCell': (ended, 'neverEnds', lambda: f'{p["x"]},{p["y"]}'),
        'endFacing': (ended, 'neverEnds', lambda: p['direction']),
        'endState': (ended, 'neverEnds', lambda: res['stateId']),
        'steps': (halted, 'notHalting', lambda: str(res['steps'])),
        'blossomsLeft': (halted, 'notHalting', lambda: str(len(res['world']['blossoms']))),
    }
    defined, reason, value = answers[q['kind']]
    return ('ok', value()) if defined else ('undefined', reason)


def acceptors_equivalent(a, b, alphabet, stage, nondeterminism=None):
    """None if both acceptors give the same outcome on every word, else the shortest word with different
    outcomes, the first in alphabet order among those (ADR-099). A position is ('state', id),
    ('sink', 'reject') for „Nein“ „Ohne Falle“ (stage classic) or ('sink', 'error') for a failed run; the search is
    breadth-first over pairs of positions. With nondeterminism (PD-079) a position is ('set', states)."""
    symbols = [s for s in WORD_SYMBOLS if s in alphabet]

    def step(m, pos, symbol):
        if pos[0] == 'sink':
            return pos
        if pos[0] == 'set':
            moved = [t['to'] for sid in pos[1] for t in reading_rules(m, sid, symbol)]
            return 'set', tuple(jump_closure(m, moved)[0])
        for t in m['transitions']:
            if t['from'] == pos[1] and matches(t, ['blossomKind'], {'blossomKind': symbol}):
                return 'state', t['to']
        return 'sink', 'reject' if STAGES[stage]['silent'] else 'error'

    def end(m, pos):
        if pos[0] == 'sink':
            return pos[1]
        if pos[0] == 'set':
            return 'accept' if any(s.get('accepting') is True for s in m['states'] if s['id'] in pos[1]) else 'reject'
        acc = next((s for s in m['states'] if s['id'] == pos[1]), {}).get('accepting')
        if acc is None:
            return 'error' if STAGES[stage]['decide'] else 'reject'
        return 'accept' if acc else 'reject'

    def begin(m):
        if nondeterminism is None:
            return 'state', m['startStateId']
        return 'set', tuple(jump_closure(m, [m['startStateId']])[0])

    first = (begin(a), begin(b))
    seen, queue = {first}, deque([(first, [])])
    while queue:
        (pa, pb), word = queue.popleft()
        if end(a, pa) != end(b, pb):
            return word
        for symbol in symbols:
            pair = (step(a, pa, symbol), step(b, pb, symbol))
            if pair not in seen:
                seen.add(pair)
                queue.append((pair, word + [symbol]))
    return None


# ------------------------------------------------------------- task golden cases

LEVEL_HEADER = {'format': 'pandomat-level', 'schemaVersion': 1, 'revision': 1,
                'metadata': {'title': 'Golden case', 'description': '', 'difficulty': 1}, 'testCases': []}


def golden_level(case, automata):
    """A level from a case fragment; strings in place of automata name entries of 'automata'."""
    lvl = deepcopy({**LEVEL_HEADER, 'id': case['id'], **case['level']})
    named = lambda x: deepcopy(automata[x]) if isinstance(x, str) else x  # noqa: E731
    if 'start' in lvl:
        lvl['start']['automaton'] = named(lvl['start']['automaton'])
    task = lvl.get('task')
    if task is not None and 'program' in task:
        task['program'] = named(task['program'])
    if task is not None and 'programs' in task:
        task['programs'] = [named(p) for p in task['programs']]
    if 'given' in lvl.get('acceptor', {}):
        lvl['acceptor']['given'] = named(lvl['acceptor']['given'])
    return lvl


PATTERN_LETTERS = {'none': 'L', 'pink': 'B', 'white': 'W'}


def pattern_regex(pattern):
    """A stored pattern („Muster“, PD-081) as a Python regular expression over the letters L, B, W."""
    return re.compile(re.sub(r'\*+', '*', pattern))


def pattern_fits(pattern, word):
    """Whether a pattern fits a word – Python's `re` is the independent reference."""
    return pattern_regex(pattern).fullmatch(''.join(PATTERN_LETTERS[s] for s in word)) is not None


def words_up_to(alphabet, n):
    return [list(w) for k in range(n + 1) for w in itertools.product(alphabet, repeat=k)]


def check_pattern_cases():
    """fixtures/golden/pattern-cases.json (PD-081): the words of each pattern, by Python's `re`."""
    doc = read('fixtures/golden/pattern-cases.json')
    assert_true(doc['format'] == 'pandomat-golden-pattern-cases', 'pattern cases format')
    for c in doc['cases']:
        if 'error' in c:
            continue  # the error codes are the app's own wording; TypeScript checks them
        for w in c['fits']:
            assert_true(pattern_fits(c['pattern'], w), f'pattern case {c["id"]}: should fit {w}')
        for w in c['misses']:
            assert_true(not pattern_fits(c['pattern'], w), f'pattern case {c["id"]}: should not fit {w}')
    return len(doc['cases'])


def check_pattern_level(lvl, ref):
    """Patterns of a level (PD-081): every automaton that stands for a pattern decides every word up to
    length 8 as the pattern does; the example words say what the pattern says."""
    where, spec, task = lvl['id'], lvl.get('acceptor', {}), lvl.get('task')
    words = words_up_to(spec.get('alphabet', ['none', 'pink']), 8)
    pairs = []
    if task is not None and 'pattern' in task:
        pairs.append((task['pattern'], task['program']))
    if task is not None and 'patterns' in task:
        pairs.extend(zip(task['patterns'], task['programs']))
    if 'writePattern' in spec:
        pairs.append((spec['writePattern'], ref['automaton']))
    for pattern, program in pairs:
        for w in words:
            expected = 'accept' if pattern_fits(pattern, w) else 'reject'
            assert_true(nfa_outcome(program, w)[0] == expected, f'{where}: {pattern} on {w}')
    for key in ('writePattern', 'givenPattern'):
        if key in spec:
            for w in spec['words']:
                fits = 'accept' if pattern_fits(spec[key], w['word']) else 'reject'
                assert_true(fits == w['expected'], f'{where}/{w["id"]}: {key} says {fits}')
    return len(pairs) + int('givenPattern' in spec)


def check_nfa_cases(validate):
    """fixtures/golden/nfa-cases.json (PD-079): validation, sets, runs, chosen runs and equivalence."""
    doc = read('fixtures/golden/nfa-cases.json')
    assert_true(doc['format'] == 'pandomat-golden-nfa-cases', 'nfa cases format')
    automata, alphabet, stage = doc['automata'], doc['alphabet'], doc['stage']
    if validate:
        for name, a in automata.items():
            validate('automaton-v1.schema.json', a, f'nfa automaton {name}')
    for c in doc['cases']:
        where, exp, nd = c['id'], c['expected'], c['nondeterminism']
        if c['category'] == 'equivalence':
            for x, y in ((c['a'], c['b']), (c['b'], c['a'])):
                word = acceptors_equivalent(automata[x], automata[y], alphabet, stage, nd)
                assert_true(word == exp['word'], f'{where}: shortest word {word}')
            continue
        a = automata[c['automaton']]
        errors, warns = validate_automaton(a, alphabet, stage, nondeterminism=nd)
        if c['category'] == 'validation':
            assert_true(errors == sorted(exp['errors']), f'{where}: errors {errors}')
            assert_true(warns == sorted(exp['warnings']), f'{where}: warnings {warns}')
            continue
        assert_true(not errors, f'{where}: needs a valid acceptor, got {errors}')
        if c['category'] == 'sets':
            sets = [list(states) for states, _ in nfa_sets(a, c['word'])]
            assert_true(sets == exp['sets'], f'{where}: sets {sets}')
            outcome = nfa_outcome(a, c['word'])
            assert_true(outcome == (exp['verdict'], exp['haltReason'], exp['steps']), f'{where}: {outcome}')
            count = nfa_run_count(a, c['word'])
            assert_true(count == exp['runCount'], f'{where}: {count} runs')
            shown = nfa_accepting_run(a, c['word'])
            assert_true(shown == exp['acceptingRun'], f'{where}: run shown {shown}')
            # Acceptance by runs: Ja exactly when a run reads the whole word and ends in a Ja-state.
            assert_true((shown is not None) == (exp['verdict'] == 'accept'), f'{where}: run to Ja')
        else:
            states, verdict, reason = chosen_run(a, c['word'], c['choices'])
            got = (states, len(states) - 1, verdict, reason)
            assert_true(got == (exp['states'], exp['steps'], exp['verdict'], exp['haltReason']), f'{where}: {got}')
    return len(doc['cases'])


def check_task_cases(validate):
    """fixtures/golden/task-cases.json (PD-034). Returns the number of cases per category."""
    g = read('fixtures/golden/task-cases.json')
    assert_true(g['format'] == 'pandomat-golden-task-cases', 'task cases format')
    automata = g['automata']
    for name, a in automata.items():
        if validate:
            validate('automaton-v1.schema.json', a, f'task-cases automaton {name}')
        errors, _ = validate_automaton(a, structure_only=True)
        assert_true(not errors, f'task-cases automaton {name}: structure errors {errors}')
    named = lambda x: automata[x] if isinstance(x, str) else x  # noqa: E731
    counts = {'predict': 0, 'questions': 0, 'cycle': 0, 'requirements': 0, 'equivalence': 0,
              'levelValidation': 0}
    assert_true(len({c['id'] for c in g['cases']}) == len(g['cases']), 'duplicate task case id')
    for c in g['cases']:
        where, cat, exp = c['id'], c['category'], c['expected']
        counts[cat] += 1
        lvl = golden_level(c, automata) if 'level' in c else None
        # Requirement cases carry only the fields levelRequirements reads, not a complete level.
        if lvl is not None and validate and cat != 'requirements':
            validate('level-v1.schema.json', lvl, where)
        for key in ('automaton', 'snapshot'):
            if validate and isinstance(c.get(key), dict):
                validate('automaton-v1.schema.json', c[key], f'{where} {key}')
        if cat == 'predict':
            questions = lvl['task']['questions']
            assert_true(set(exp) == {q['id'] for q in questions}, f'{where}: one expectation per question')
            for q in questions:
                want = ('ok', exp[q['id']]['answer']) if 'answer' in exp[q['id']] \
                    else ('undefined', exp[q['id']]['undefined'])
                got = expected_answer(lvl, q)
                assert_true(got == want, f'{where}/{q["id"]}: {got} != {want}')
                counts['questions'] += 1
        elif cat == 'cycle':
            a = named(c['automaton'])
            errors, _ = validate_automaton(a)
            assert_true(not errors, f'{where}: cycle case needs a valid automaton, got {errors}')
            valid_world(c['world'], where)
            res = run(c['world'], a, c['maxSteps'], detect_cycles=True)
            got = {'status': res['status'], 'steps': res['steps'], 'stateId': res['stateId'],
                   'panda': res['world']['panda'], 'cycle': res.get('cycle')}
            assert_true(got == exp, f'{where}: {got} != {exp}')
        elif cat == 'requirements':
            a, snapshot = named(c['automaton']), c.get('snapshot')
            base = snapshot or lvl.get('start', {}).get('automaton')
            if 'changes' in exp:
                got = sorted(program_changes(base, a))
                assert_true(got == sorted(exp['changes']), f'{where}: changes {got}')
            got = sorted(level_requirements(lvl, a, snapshot))
            assert_true(got == sorted(exp['requirements']), f'{where}: requirements {got}')
        elif cat == 'equivalence':
            a, b = named(c['a']), named(c['b'])
            for m in (a, b):
                errors, _ = validate_automaton(m, c['alphabet'], c['stage'])
                assert_true(not errors, f'{where}: equivalence needs valid acceptors, got {errors}')
            want = None if exp['equivalent'] else exp['shortest']
            for x, y in ((a, b), (b, a)):  # the search is symmetric
                got = acceptors_equivalent(x, y, c['alphabet'], c['stage'])
                assert_true(got == want, f'{where}: shortest word {got} != {want}')
        elif cat == 'levelValidation':
            got = level_errors(lvl)
            assert_true(got == sorted(exp['errors']), f'{where}: level errors {got}')
        else:
            raise AssertionError(f'{where}: unknown category {cat}')
    return counts


# ------------------------------------------------------------- built-in levels

def solves(lvl, a):
    """True if `a` passes every required test world (or judges every example word) of the level,
    without looking at requirements (diagnostics §8)."""
    alphabet, stage = context_of(lvl)
    nd = nondeterminism_of(lvl)
    errors, warns = validate_automaton(a, alphabet, stage, lvl.get('maxActionsPerRule'),
                                       allowed_sensors=lvl.get('allowedSensors'), nondeterminism=nd)
    if errors or (level_mode(lvl) == 'acceptor') != is_acceptor(a):
        return False
    if level_mode(lvl) == 'acceptor':
        if {'ACCEPTOR_INCOMPLETE', 'END_OF_WORD_UNDECIDED'} & set(warns):
            return False
        return all(acceptor_verdict(w['word'], a, stage, nd) == w['expected'] for w in lvl['acceptor']['words'])
    return all(test_outcome(a, t) == 'pass' for t in lvl['testCases'] if t['required'])


def check_start(lvl, by_id):
    """Start programs (ADR-096, ADR-097): fix and complete must not solve the level already; the example
    program of continue is a passing program of the predecessor."""
    start, where = lvl['start'], lvl['id']
    if start['purpose'] in ('fix', 'complete'):
        assert_true(not solves(lvl, start['automaton']),
                    f'{where}: the start program already passes every required world (START_ALREADY_SOLVES)')
        return
    source = by_id.get(start['fromLevel'])
    assert_true(source is not None, f'{where}: fromLevel {start["fromLevel"]} is not a built-in level')
    assert_true(level_mode(source) == level_mode(lvl), f'{where}: fromLevel {source["id"]} has another mode')
    assert_true(solves(source, start['automaton']) and not level_requirements(source, start['automaton']),
                f'{where}: the example program does not pass its predecessor {source["id"]}')


def check_predict(lvl):
    """Every question of a predict level has a defined answer (ADR-098). Returns the number of questions."""
    for q in lvl['task']['questions']:
        status, value = expected_answer(lvl, q)
        assert_true(status == 'ok', f'{lvl["id"]}/{q["id"]}: QUESTION_UNDEFINED (reason {value})')
    return len(lvl['task']['questions'])


def check_distinguish(lvl, ref):
    """The stored answer equals the shortest distinguishing word or 'same' (ADR-099), and a word answer is
    one on which both acceptors give different verdicts."""
    where = lvl['id']
    assert_true(ref is not None and 'answer' in ref, f'{where}: no stored answer for revision {lvl["revision"]}')
    a, b = lvl['task']['programs']
    alphabet, stage = context_of(lvl)
    nd = nondeterminism_of(lvl)
    word = acceptors_equivalent(a, b, alphabet, stage, nd)
    want = {'kind': 'same'} if word is None else {'kind': 'word', 'word': word}
    assert_true(ref['answer'] == want, f'{where}: stored answer {ref["answer"]} != computed {want}')
    if word is not None:
        verdicts = (acceptor_verdict(word, a, stage, nd), acceptor_verdict(word, b, stage, nd))
        assert_true(all(v in ('accept', 'reject') for v in verdicts) and verdicts[0] != verdicts[1],
                    f'{where}: the shortest distinguishing word {word} gives {verdicts}, not two verdicts')


def check_builtin_levels(seed, solutions, validate):
    """Built-in levels and their reference data (PD-003, PD-005, PD-008, PD-034). Returns statistics."""
    index = {(r['levelId'], r['revision']): r for r in solutions}
    assert_true(len(index) == len(solutions), 'duplicate reference entry')
    assert_true(len({lvl['id'] for lvl in seed}) == len(seed), 'duplicate seed level id')
    by_id = {lvl['id']: lvl for lvl in seed}
    stats = {'checks': 0, 'acceptor': 0, 'start': 0, 'predict': 0, 'questions': 0, 'distinguish': 0, 'findRun': 0, 'followRun': 0, 'stateTable': 0, 'conversions': 0,
             'pattern': 0}
    multi_state = 0
    used_sensors, used_actions, wraps = set(), set(), False
    for lvl in seed:
        where = lvl['id']
        assert_true(ID_PATTERN.match(where), f'bad level id {where}')
        if validate:
            validate('level-v1.schema.json', lvl, where)
        errs = level_errors(lvl)
        assert_true(not errs, f'{where}: level errors {errs}')
        ref = index.get((where, lvl['revision']))
        stats['pattern'] += check_pattern_level(lvl, ref)
        if task_type(lvl) == 'predict':
            stats['questions'] += check_predict(lvl)
            stats['predict'] += 1
            continue
        if task_type(lvl) == 'distinguish':
            check_distinguish(lvl, ref)
            stats['distinguish'] += 1
            continue
        if task_type(lvl) == 'findRun':  # level_errors proved a run to Ja for every word (PD-079)
            stats['findRun'] += 1
            continue
        if task_type(lvl) == 'followRun':  # level_errors proved every verdict against the program (PD-085)
            stats['followRun'] += 1
            continue
        if task_type(lvl) == 'stateTable':
            check_table = check_jump_table if lvl['task'].get('table') == 'jumps' else check_state_table
            check_table(lvl['task']['program'], lvl['acceptor']['alphabet'], where)
            stats['stateTable'] += 1
            continue
        if 'givenTable' in lvl.get('acceptor', {}):
            check_table = check_jump_table if lvl['acceptor']['givenTable'] == 'jumps' else check_state_table
            check_table(lvl['acceptor']['given'], lvl['acceptor']['alphabet'], where + ' given')
        assert_true(ref is not None and 'automaton' in ref, f'{where}: no reference automaton for '
                                                            f'revision {lvl["revision"]}')
        a = ref['automaton']
        if validate:
            validate('automaton-v1.schema.json', a, where + ' reference')
        if 'start' in lvl:
            check_start(lvl, by_id)
            stats['start'] += 1
        open_items = level_requirements(lvl, a)
        assert_true(not open_items, f'{where}: reference breaks requirements {open_items}')
        if level_mode(lvl) == 'acceptor':
            spec = lvl['acceptor']
            nd = nondeterminism_of(lvl)
            errors, warns = validate_automaton(a, spec['alphabet'], spec['stage'], nondeterminism=nd)
            assert_true(not errors, f'{where}: reference acceptor invalid {errors}')
            open_cases = {'ACCEPTOR_INCOMPLETE', 'END_OF_WORD_UNDECIDED'} & set(warns)
            assert_true(not open_cases, f'{where}: reference leaves cases open {open_cases}')
            for w in spec['words']:
                verdict = acceptor_verdict(w['word'], a, spec['stage'], nd)
                assert_true(verdict == w['expected'], f'{where}/{w["id"]}: {verdict} != {w["expected"]}')
                if 'given' in spec:  # the automaton beside the task decides the same words
                    given = acceptor_verdict(w['word'], spec['given'], 'classic', 'jumps')
                    assert_true(given == w['expected'], f'{where}/{w["id"]}: given says {given}')
                stats['checks'] += 1
            # A conversion (PD-084): the reference says the same as the given automaton or pattern on
            # every word, not only the listed ones (here: every word up to length 8).
            if task_type(lvl) == 'build' and 'writePattern' not in spec and ('given' in spec or 'givenPattern' in spec):
                for w in words_up_to(spec['alphabet'], 8):
                    if 'given' in spec:
                        expected = acceptor_verdict(w, spec['given'], 'classic', 'jumps')
                    else:
                        expected = 'accept' if pattern_fits(spec['givenPattern'], w) else 'reject'
                    ours = acceptor_verdict(w, a, 'classic', 'jumps')
                    assert_true(ours == expected, f'{where}: reference says {ours} to {w}, the given one {expected}')
                stats['conversions'] += 1
            stats['acceptor'] += 1
            continue
        errors, _ = validate_automaton(a, max_actions=lvl.get('maxActionsPerRule'),
                                       allowed_sensors=lvl.get('allowedSensors'))
        assert_true(not errors, f'{where}: reference automaton invalid {errors}')
        multi_state += len(a['states']) >= 2
        for s in a['states']:
            used_sensors.update(s['selectedSensors'])
        for t in a['transitions']:
            used_actions.update(t['actions'])
        for test in lvl['testCases']:
            res = run(test['world'], a, test['maxSteps'])
            ok = all(check_criterion(res, c) for c in test['successCriteria']['all'])
            assert_true(ok, f'seed reference does not pass: {where}/{test["id"]}: {res["status"]}')
            wraps = wraps or crosses_edge(test['world'], a, test['maxSteps'])
            stats['checks'] += 1
    for r in solutions:
        if 'answer' in r:
            ans = r['answer']
            ok = ans == {'kind': 'same'} or (set(ans) == {'kind', 'word'} and ans['kind'] == 'word'
                                              and all(s in WORD_SYMBOLS for s in ans['word']))
            assert_true(ok, f'{r["levelId"]}: malformed stored answer {ans}')
    return stats, multi_state, used_sensors, used_actions, wraps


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


def check_project_license():
    """PD-039: the root LICENSE is MIT, and every license REUSE.toml names has its text in LICENSES/."""
    license_text = (ROOT / 'LICENSE').read_text(encoding='utf-8')
    assert_true(license_text.startswith('MIT License'), 'LICENSE must be the MIT license (PD-039)')
    reuse = (ROOT / 'REUSE.toml').read_text(encoding='utf-8')
    ids = set(re.findall(r'^SPDX-License-Identifier = "([^"]+)"', reuse, flags=re.M))
    assert_true(ids, 'REUSE.toml names no license')
    for spdx in ids:
        assert_true((ROOT / 'LICENSES' / f'{spdx}.txt').is_file(), f'LICENSES/{spdx}.txt missing for REUSE.toml')
    texts = {p.stem for p in (ROOT / 'LICENSES').glob('*.txt')}
    assert_true(texts == ids, f'LICENSES/ and REUSE.toml differ: {sorted(texts ^ ids)}')
    return len(ids)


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
    check_project_license()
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
    assert_true(ac['format'] == 'pandomat-golden-automaton-cases', 'automaton cases format')
    n_validation = n_runs = 0
    for c in ac['cases']:
        if validate:
            validate('automaton-v1.schema.json', c['automaton'], c['id'])
        errors, warns = validate_automaton(c['automaton'],
                                           max_actions=c.get('rules', {}).get('maxActionsPerRule'),
                                           allowed_sensors=c.get('rules', {}).get('sensors'))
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

    # Acceptor golden cases (PD-012): runs per level rule and validation
    acc = read('fixtures/golden/acceptor-cases.json')
    assert_true(acc['format'] == 'pandomat-golden-acceptor-cases', 'acceptor cases format')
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

    n_nfa = check_nfa_cases(validate)
    n_pattern = check_pattern_cases()
    task_counts = check_task_cases(validate)

    # Built-in levels and reference data (PD-003, PD-005, PD-008, PD-034)
    seed = read('src/content/levels/builtin-levels.json')['levels']
    refs = read('fixtures/levels/seed-reference-automata.json')['solutions']
    assert_true(len(seed) >= 6, 'expected at least six seed levels')
    stats, multi_state, used_sensors, used_actions, wraps = check_builtin_levels(seed, refs, validate)
    assert_true(multi_state >= 2, 'PD-008: at least two levels need a reference automaton with >= 2 states')
    assert_true(used_sensors == set(SENSORS), f'PD-008: sensors unused {set(SENSORS) - used_sensors}')
    assert_true(used_actions == set(ACTIONS), f'PD-008: actions unused {set(ACTIONS) - used_actions}')
    assert_true(wraps, 'PD-008: at least one reference run must cross a torus edge')

    print(f'OK: {len(adr)} ADRs, {n_codes} diagnostic codes in the catalog, {n_links} relative links, '
          f'{len(images)} referenced graphics, {len(store)} schemas, '
          f'{len(g["cases"])} engine golden cases, {n_validation} automaton validation cases, '
          f'{n_runs} automaton run cases, {len(acc["cases"])} acceptor cases, {n_nfa} nondeterministic acceptor cases, '
          f'{n_pattern} pattern cases, '
          f'{sum(v for k, v in task_counts.items() if k != "questions")} task cases '
          f'({task_counts["predict"]} predict with {task_counts["questions"]} questions, '
          f'{task_counts["cycle"]} cycle, {task_counts["requirements"]} requirements, '
          f'{task_counts["equivalence"]} equivalence, {task_counts["levelValidation"]} level validation), '
          f'{len(seed)} seed levels ({stats["acceptor"]} acceptor build levels, {stats["start"]} with a start '
          f'program, {stats["predict"]} predict with {stats["questions"]} questions, {stats["distinguish"]} '
          f'distinguish, {stats["followRun"]} follow-along, {stats["stateTable"]} state tables, {stats["conversions"]} conversions checked on every word up to length 8, {stats["pattern"]} patterns), {stats["checks"]} seed-world and example-word reference checks')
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
