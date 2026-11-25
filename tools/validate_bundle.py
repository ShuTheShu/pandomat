#!/usr/bin/env python3
"""Validate this specification bundle and independently sanity-check seed fixtures.

This does NOT validate any future React/TypeScript/Android implementation.
"""
from __future__ import annotations
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import json, sys

ROOT = Path(__file__).resolve().parents[1]
DIRS = ('docs/specification', 'docs/decisions', 'docs/design/references', 'fixtures/schemas', 'fixtures/golden', 'fixtures/levels', 'docs/legal', 'bootstrap')
SENSORS = {'rockFront','rockLeft','rockRight','bonsaiFront','onBlossom'}
ACTIONS = {'move','turnLeft','turnRight','pickBlossom','placeBlossom'}
DIRECTIONS = ('north','east','south','west')
VECTORS = {'north':(0,-1), 'east':(1,0), 'south':(0,1), 'west':(-1,0)}

def read(name): return json.loads((ROOT / name).read_text(encoding='utf-8'))
def assert_true(cond, message):
    if not cond: raise AssertionError(message)
def at(c): return (c['x'],c['y'])
def valid_world(w):
    assert_true(w['topology']=='torus' and w['width']>=3 and w['height']>=3,'world dimensions/topology')
    arrays=[w['rocks'],w['bonsais'],w['blossoms']]
    for elements in arrays:
        assert_true(len({at(c) for c in elements})==len(elements),'duplicate objects in layer')
        for c in elements: assert_true(0<=c['x']<w['width'] and 0<=c['y']<w['height'],'object outside world')
    panda=w['panda']; assert_true(panda['direction'] in DIRECTIONS and 0<=panda['x']<w['width'] and 0<=panda['y']<w['height'],'bad panda')
    r,b,fl=map(lambda es:set(map(at,es)),arrays)
    assert_true(not (r&b or r&fl or at(panda) in r or at(panda) in b),'invalid overlapping objects')

def neigh(w,pos,heading):
    dx,dy=VECTORS[heading];return ((pos[0]+dx)%w['width'],(pos[1]+dy)%w['height'])
def sense(w,k):
    panda=w['panda'];pos=at(panda);direction=panda['direction'];i=DIRECTIONS.index(direction)
    rocks=set(map(at,w['rocks'])); bonsais=set(map(at,w['bonsais']));blossoms=set(map(at,w['blossoms']))
    if k=='onBlossom':return pos in blossoms
    if k=='rockFront':return neigh(w,pos,direction) in rocks
    if k=='rockLeft':return neigh(w,pos,DIRECTIONS[(i-1)%4]) in rocks
    if k=='rockRight':return neigh(w,pos,DIRECTIONS[(i+1)%4]) in rocks
    if k=='bonsaiFront':return neigh(w,pos,direction) in bonsais
    raise ValueError('unknown sensor '+k)

class ActionError(Exception):pass

def action(w,name):
    p=w['panda'];cur=at(p)
    if name=='turnLeft':p['direction']=DIRECTIONS[(DIRECTIONS.index(p['direction'])-1)%4];return
    if name=='turnRight':p['direction']=DIRECTIONS[(DIRECTIONS.index(p['direction'])+1)%4];return
    if name=='pickBlossom':
        if cur not in set(map(at,w['blossoms'])):raise ActionError('NO_BLOSSOM_HERE')
        w['blossoms']=[c for c in w['blossoms'] if at(c)!=cur];return
    if name=='placeBlossom':
        if cur in set(map(at,w['blossoms'])):raise ActionError('BLOSSOM_ALREADY_PRESENT')
        w['blossoms'].append({'x':cur[0],'y':cur[1]});return
    if name=='move':
        dest=neigh(w,cur,p['direction'])
        if dest in set(map(at,w['rocks'])):raise ActionError('BLOCKED_BY_ROCK')
        bonsais=set(map(at,w['bonsais']))
        if dest in bonsais:
            after=neigh(w,dest,p['direction'])
            if after in set(map(at,w['rocks'])) or after in bonsais or after==cur:raise ActionError('CANNOT_PUSH_BONSAI')
            for b in w['bonsais']:
                if at(b)==dest:b['x'],b['y']=after;break
        p['x'],p['y']=dest;return
    raise ValueError('unknown action '+name)

def actions_atomic(w,acts):
    working=deepcopy(w)
    try:
        for a in acts:action(working,a)
        return 'success',working,None
    except ActionError as ex:return 'error',deepcopy(w),str(ex)

def normalize(w):
    x=deepcopy(w)
    for layer in ('rocks','bonsais','blossoms'):x[layer].sort(key=lambda c:(c['x'],c['y']))
    return x

def run_reference(w,program,max_steps):
    byid={s['id']:s for s in program['states']};state=program['startStateId'];curr=deepcopy(w)
    assert_true(state in byid,'start not present')
    for step in range(max_steps+1):
        if state=='STOP':return {'outcome':'haltedNormally','world':curr,'steps':step}
        if step==max_steps:break
        s=byid[state]; sensors={k:sense(curr,k) for k in s['selectedSensors']}
        matched=[]
        for t in program['transitions']:
            if t['from']!=state:continue
            if all(t['conditions'].get(k,'any')=='any' or t['conditions'][k]==v for k,v in sensors.items()):matched.append(t)
        if len(matched)!=1:return {'outcome':'error','world':curr,'steps':step}
        chosen=matched[0];status,nextw,err=actions_atomic(curr,chosen['actions'])
        if status!='success':return {'outcome':'error','world':curr,'steps':step,'errorCode':err}
        curr=nextw;state=chosen['to']
    return {'outcome':'stepLimitExceeded','world':curr,'steps':max_steps}

def check_criterion(result,c):
    w=result['world'];p=w['panda']; typ=c['type']
    if typ=='haltedNormally':return result['outcome']=='haltedNormally'
    if typ=='noBlossomsRemaining':return not w['blossoms']
    if typ=='pandaAt':return p['x']==c['x'] and p['y']==c['y']
    if typ=='pandaFacing':return p['direction']==c['direction']
    if typ=='blossomAt':return (c['x'],c['y']) in set(map(at,w['blossoms']))
    if typ=='bonsaiAt':return (c['x'],c['y']) in set(map(at,w['bonsais']))
    raise ValueError('unknown criterion')

def main():
    for d in DIRS:assert_true((ROOT/d).is_dir(),f'missing dir {d}')
    assert_true((ROOT/'AGENTS.md').is_file(),'no AGENTS.md')
    assert_true((ROOT/'BOOTSTRAP_AGENT_PROMPT.md').is_file(),'no bootstrap prompt')
    adr=list((ROOT/'docs/decisions').glob('ADR-*.md'))
    assert_true(len(adr)>=18,f'expect at least 18 ADRs, got {len(adr)}')
    adr_index=(ROOT/'docs/decisions/README.md').read_text(encoding='utf-8')
    for i in range(1,len(adr)+1):
        assert_true(len(list((ROOT/'docs/decisions').glob(f'ADR-{i:03d}-*.md')))==1,f'ADR numbering must be contiguous: missing ADR {i:03d}')
        assert_true(f'| {i:03d} |' in adr_index,f'ADR {i:03d} missing in docs/decisions/README.md')
    assert_true(not (ROOT/'LICENSE').exists(),'project license must remain undecided')
    images=read('assets-manifest.json')['assets']
    for a in images:
        p=ROOT/a['path'];assert_true(p.is_file(),f'missing asset {p}')
        assert_true(sha256(p.read_bytes()).hexdigest()==a['sha256'],f'hash mismatch {p}')
    for filename in (ROOT/'fixtures/schemas').glob('*.json'):json.loads(filename.read_text(encoding='utf-8'))
    g=read('fixtures/golden/engine-cases.json');tested=0
    for c in g['cases']:
        valid_world(c['initial']); expected=c['expected']; op=c['operation']
        if op['type']=='readSensors':
            for sensor,v in expected['values'].items():assert_true(sense(c['initial'],sensor)==v,f'sensor mismatch {c["id"]}/{sensor}')
        else:
            status,res,error=actions_atomic(c['initial'],op['actions']);assert_true(status==expected['outcome'],f'outcome mismatch {c["id"]}')
            assert_true(normalize(res)==normalize(expected['world']),f'world mismatch {c["id"]}')
            if 'errorCode' in expected:assert_true(error==expected['errorCode'],f'error mismatch {c["id"]}')
        tested+=1
    seed=read('fixtures/levels/seed-levels.json')['levels'];refs=read('fixtures/levels/seed-reference-automata.json')['solutions'];index={(r['levelId'],r['revision']):r['automaton'] for r in refs}
    assert_true(len(seed)==6,'expected six level seed designs')
    total=0
    for lvl in seed:
        a=index[(lvl['id'],lvl['revision'])]
        assert_true(sum(t['role']=='main' for t in lvl['testCases'])==1,'must have one main')
        for test in lvl['testCases']:
            valid_world(test['world']);result=run_reference(test['world'],a,test['maxSteps'])
            assert_true(all(check_criterion(result,c) for c in test['successCriteria']['all']),f'seed reference does not pass: {lvl["id"]}/{test["id"]}: {result}')
            total+=1
    print(f'OK: {len(adr)} ADRs, {len(images)} referenced graphics, {tested} golden cases, {len(seed)} seed levels, {total} seed-world reference checks')
    print('IMPORTANT: Only a Python fixture sanity-check. No TypeScript application or Android emulator tested.')

if __name__=='__main__':
    try:main()
    except Exception as ex:
        print(f'FAIL: {ex}',file=sys.stderr);sys.exit(1)
