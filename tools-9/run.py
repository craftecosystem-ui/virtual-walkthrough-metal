import json, os, subprocess, sys
from pathlib import Path
H = Path(__file__).resolve().parent
T = H / 'tools'
WORKS, OUT, ids = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), sys.argv[3:]
ROOT = WORKS.parent
W = json.loads(WORKS.read_text('utf-8'))['works']
MEMORY = os.environ.get('GB', '6')
steps = (('far', '.far'), ('near', ''), ('full', '.full'))


def call(program, args, **env):
    e = {**os.environ, 'ROOT': ROOT.as_posix(), 'WORKS': WORKS.as_posix(), 'OUT': OUT.as_posix(), 'PIECES': OUT.as_posix(), 'GB': MEMORY, **{k: str(v) for k, v in env.items()}}
    return subprocess.run([*program, *map(str, args)], cwd=T, env=e).returncode


def node(name, *args, **env):
    return call(['node', f'--max-old-space-size={int(float(MEMORY) * 800)}', str(T / name)], args, **env)


def python(name, *args, **env):
    return call([sys.executable, '-X', 'utf8', '-B', str(T / name)], args, **env)


def triangles(f):
    import struct
    d = f.read_bytes()
    g = json.loads(d[20:20 + struct.unpack('<I', d[12:16])[0]])
    return sum(g['accessors'][p['indices']]['count'] // 3 for m in g['meshes'] for p in m['primitives'])


def one(i, w, out, name):
    out.mkdir(parents=True, exist_ok=True)
    f = out / f'{name}.works.json'
    f.write_text(json.dumps({'works': {i: w}}, ensure_ascii=False), 'utf-8')
    return f


def build(i, w, out):
    out.mkdir(parents=True, exist_ok=True)
    f = one(i, w, out / '.work', i)
    place = dict(WORKS=f.as_posix(), OUT=out.as_posix(), PIECES=out.as_posix())
    if w['source'].endswith(('.ply', '.obj', '.stl')) or python('kind.py', i, **place):
        if node('make.mjs', 'mesh', i, **place) or node('make.mjs', 'build', i, **place):
            sys.exit(f'{i}: not built')
        r = node('make.mjs', 'check', i, **place)
        for t in (4800,):
            if r != 3:
                break
            node('make.mjs', 'far', i, FAR_TRIS=t, **place)
            r = node('make.mjs', 'check', i, **place)
        python('roughpic.py', i, **place)
        return
    s = out / '.work' / 'split'
    python('sgsplit.py', i, ROOT / w['source'], s / 'src')
    for k in 'ab':
        v = {**w, 'source': Path(os.path.relpath(s / f'src/{i}-{k}.gltf.zip', ROOT)).as_posix()}
        q = one(i, v, s / k, 'one')
        if node('make.mjs', 'build', i, WORKS=q.as_posix(), OUT=(s / k).as_posix()):
            sys.exit(f'{i}: part {k} not built')
    python('roughpic.py', i, PIECES=(s / 'a').as_posix())
    python('specmerge.py', i, s / 'a', s / 'b', s / f'src/{i}.k.json', out, SPECMAX=w.get('fullMap', 2048))
    (out / 'made').mkdir(exist_ok=True)
    (out / f'made/{i}.json').write_bytes((s / f'a/made/{i}.json').read_bytes())


for i in ids:
    w = W[i]
    print('==', i, flush=True)
    build(i, w, OUT)
    full = OUT / f'{i}.full.glb'
    if triangles(full) > 300000:
        v = json.loads(json.dumps(w))
        v.setdefault('more', {})['near'] = dict(tris=w.get('fullTris', 290000), map=4096, nrm=4096, orm=w.get('fullMap', 2048), q=92)
        build(i, v, OUT / '.work' / 'light')
        full.write_bytes((OUT / f'.work/light/{i}.glb').read_bytes())
    python('zero.py', OUT, i)
    (OUT / 'seen').mkdir(exist_ok=True)
    (OUT / 'seen').mkdir(exist_ok=True)

lines, faults = [], 0
for i in ids:
    w = W[i]
    raw = OUT / f'.work/{i}.glb' if w['source'].endswith(('.ply', '.obj', '.stl')) else ROOT / w['source']
    made = OUT / f'made/{i}.json'
    turn = json.dumps(json.loads(made.read_text('utf-8')).get('turn') or [])
    crumbs = w.get('more', {}).get('crumbs', 0)
    for s, e in steps:
        f, m = OUT / f'{i}{e}.glb', OUT / f'made/{i}{e}.moved.json'
        node('measure.mjs', i, raw.as_posix(), f.as_posix(), made.as_posix(), m.as_posix(), CRUMBS=crumbs, FAR='1' if s == 'far' else '', FARMM=4)
        p = OUT / f'seen/{i}{e}.pair.jpg'
        p.unlink(missing_ok=True)
        if node('shade.mjs', 'pair', i, raw.as_posix(), f.as_posix(), p.as_posix(), turn) or not p.exists():
            sys.exit(f'{i} {s}: no picture beside the scan')
        if s == 'near':
            import hashlib
            (OUT / f'seen/{i}.pair.jpg.sha').write_text(hashlib.sha256(f.read_bytes()).hexdigest() + '\n')
        r, n = json.loads(m.read_text('utf-8')), triangles(f)
        good = r['good'] and n <= dict(far=5000, near=1e9, full=300000)[s]
        faults += not good
        lines.append(f"{i} {s}: {n} triangles, {r['worstMm']} mm of {r['limitMm']}, {'good' if good else 'NOT GOOD'}")
faults += python('redtest.py', OUT, *ids) != 0
python('matcheck.py', *ids)
node('facts.mjs', *ids)
pairs = OUT / '.work' / 'pairs.json'
pairs.write_text(json.dumps([[i, (OUT / f'{i}.glb').as_posix(), (OUT / f'{i}.far.glb').as_posix()] for i in ids]))
node('torn.mjs', pairs.as_posix(), (OUT / 'made/torn.json').as_posix())
for r in json.loads((OUT / 'made/torn.json').read_text('utf-8')):
    look = r.get('look') or r.get('failed')
    lines.append(f"{r['name']} tear check: {'LOOK ' + str(look) if look else 'ok'}, worst {r.get('worst')} %")
print(*lines, sep='\n')
sys.exit(1 if faults else 0)
