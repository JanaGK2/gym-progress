"""Makes the private muscle data file for the gym app. Never put the result in a public place.

This is a copy for reference. The exercise dataset it reads, and `lookup`, which finds exercises by name, are private and not in this repository.

Run from the dataset folder:
  PYTHONPATH=server python gym_app/make_file.py OUT.json [--app APP.js] [--log LOG.csv] [--own OWN.json]
--app and --log are read for exercise names only, so that names used there are recognised.
--own says what you mean by a name in your log: {"gym|my name": ["Exercise name in the dataset", ...]}. The app averages several exercises.
The file holds names, muscle groups and roles: no sources, no confidence levels, no training log.
"""
import argparse, csv, datetime, glob, json, re
from pathlib import Path
from lookup import Data

# Dataset term -> muscle groups in the app. The longest matching start wins. An empty list means the app has no group for it.
# A source that names only a wide area, such as the arms, does not count for one muscle in it.
UB, BK, AR, GH = 'Upper Back and Shoulders', 'Lats, Mid-Back and Lower Back', 'Upper Arms and Forearms', 'Glutes and Hips'
TERMS = {
    UB: [], UB + ' > Shoulders': ['Shoulders'], UB + ' > Rotator cuff': ['Shoulders'],
    UB + ' > Traps': ['Upper back'], UB + ' > Rhomboids': ['Upper back'], UB + ' > Levator scapulae': ['Upper back'], UB + ' > Teres major': ['Upper back'],
    BK: [], BK + ' > Lats': ['Upper back'], BK + ' > Spinal erectors': ['Lower back'],
    BK + ' > Deep spine stabilizers (multifidus)': ['Lower back'], BK + ' > QL (quadratus lumborum)': ['Lower back'], BK + ' > Serratus posterior': [],
    'Chest': ['Chest'], 'Chest > Serratus anterior': [],
    AR: [], AR + ' > Biceps': ['Biceps'], AR + ' > Brachialis': ['Biceps'], AR + ' > Coracobrachialis': ['Biceps'],
    AR + ' > Triceps': ['Triceps'], AR + ' > Anconeus': ['Triceps'], AR + ' > Forearms': [],
    'Core and Abdomen': ['Core'], 'Neck': [], 'Breathing': [],
    GH: [], GH + ' > Glutes': ['Glutes'], GH + ' > Glutes > Glute med': ['Hip abductors'], GH + ' > Glutes > Glute min': ['Hip abductors'],
    GH + ' > TFL (tensor fasciae latae)': ['Hip abductors'], GH + ' > Hip flexors (iliopsoas)': [], GH + ' > Deep hip rotators': [],
    'Legs': [], 'Legs > Quads': ['Quadriceps'], 'Legs > Sartorius': [], 'Legs > Inner thigh': ['Hip adductors'],
    'Legs > Hamstrings': ['Hamstrings'], 'Legs > Calves': ['Calves'], 'Legs > Shins (tibialis anterior)': [],
    'Legs > Outer lower leg (peroneals)': [], 'Legs > Toe and deep lower-leg muscles': [],
}
ROLES = [('primary_strength', 'main'), ('secondary_strength', 'helper'), ('stabilisers', 'steady')]  # strongest first
KIND = {'gym strength': 'gym', 'yoga': 'yoga', 'reformer Pilates': 'reformer', 'mat Pilates': 'mat'}


def simple(name):
    """The same as simp() in the app, so that names compare equal."""
    return ' '.join(re.sub(r"[-'’()]", ' ', name.lower()).split())


def groups_for(term):
    parts = term.split(' > ')
    for n in range(len(parts), 0, -1):
        key = ' > '.join(parts[:n])
        if key in TERMS:
            return TERMS[key]
    raise SystemExit(f'No muscle group decided for: {term}')


def muscles(record):
    out = {}
    for field, role in ROLES:
        for entry in record[field]:
            if entry['muscle'] != 'none':
                for g in groups_for(entry['term']):
                    out.setdefault(g, role)
    return out


def build(root, app=None, log=None, own=None):
    records = [json.load(open(p)) for p in sorted(glob.glob(str(root / 'drafts/records/*.json')))]
    records = [r for r in records if r['status'] in ('approved', 'machine-reviewed')]
    ids = {r['name']: r['id'] for r in records}
    names, unclear = {}, set()

    def add(kind, name, found):
        key = f'{kind}|{simple(name)}'
        if key in names and names[key] != found:
            unclear.add(key)
        names.setdefault(key, found)

    for r in records:
        for d in r['discipline']:
            kind = KIND.get(d['value'])
            if kind:
                for n in [r['name']] + [x['value'] for x in r['other_names']]:
                    add(kind, n, [r['id']])
    for key in unclear:
        del names[key]
    wanted = set()
    if app:
        seeds = re.search(r'const SEEDS = \{(.*?)\n  \};', app.read_text(), re.S).group(1)
        for part, kinds in (('Gym', ['gym']), ('Pilates', ['reformer', 'mat']), ('Yoga', ['yoga'])):
            block = re.search(part + r": \[(.*?)\]", re.sub(r'//.*', '', seeds), re.S).group(1)
            wanted |= {(k, a or b) for a, b in re.findall(r"'([^']*)'|\"([^\"]*)\"", block) for k in kinds}
    if log:
        for row in csv.DictReader(open(log)):
            kind = {'Gym': 'gym', 'Yoga': 'yoga'}.get(row['Activity']) or {'Reformer': 'reformer', 'Mat': 'mat'}.get(row['Equipment'])
            if kind and row['Activity'] != 'Cardio' and row['Exercise']:
                # A mat exercise logged during a reformer class, or the other way round, is still found.
                for k in (['reformer', 'mat'] if kind in ('reformer', 'mat') else [kind]):
                    wanted.add((k, row['Exercise']))
    data, back = Data(root), {v: k for k, v in KIND.items()}
    for kind, name in sorted(wanted):
        if f'{kind}|{simple(name)}' not in names:
            used = data.workout([{'name': name, 'discipline': back[kind]}])['exercises_used']
            if used:
                add(kind, name, [ids[u['exercise']] for u in used])
    for key, found in (json.loads(own.read_text()) if own else {}).items():
        kind, name = key.split('|')
        names[f'{kind}|{simple(name)}'] = [ids[n] for n in found]
    return {'format': 'gym-muscles', 'version': 1, 'made': datetime.date.today().isoformat(),
            'exercises': {r['id']: muscles(r) for r in records}, 'names': dict(sorted(names.items()))}


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('out', type=Path); p.add_argument('--app', type=Path); p.add_argument('--log', type=Path); p.add_argument('--own', type=Path)
    a = p.parse_args()
    result = build(Path('.').resolve(), a.app, a.log, a.own)
    a.out.write_text(json.dumps(result, indent=0, ensure_ascii=False))
    print(len(result['exercises']), 'exercises,', len(result['names']), 'names,', a.out.stat().st_size // 1024, 'KB')
