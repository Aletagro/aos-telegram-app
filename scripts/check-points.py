"""npm run fix_prices -- [profiles.pdf] [--apply]. Requires pdfplumber."""
import argparse
import collections
import csv
import json
import os
import platform
import re
import subprocess
import sys
from pathlib import Path

parser = argparse.ArgumentParser(description='Сверить цены AoS с английским Battle Profiles.')
parser.add_argument('pdf', nargs='?', type=Path, help='По умолчанию последний PDF Battle Profiles из Downloads')
parser.add_argument('--apply', action='store_true', help='Исправить однозначные цены юнитов и полков')
args = parser.parse_args()

try:
    import pdfplumber
except ImportError as error:
    # На Apple Silicon зависимости Python могут быть установлены для Intel.
    if platform.system() == 'Darwin' and platform.machine() == 'arm64' and 'incompatible architecture' in str(error):
        os.execvp('arch', ['arch', '-x86_64', sys.executable, *sys.argv])
    parser.error(f'{error}. Установите зависимости: python3 -m pip install pdfplumber')

pdf_path = args.pdf
if not pdf_path:
    files = (Path.home() / 'Downloads').glob('eng_aos_battle_profiles*.pdf')
    pdf_path = max(files, key=lambda path: path.stat().st_mtime, default=None)
if not pdf_path or not pdf_path.is_file():
    parser.error('PDF не найден. Укажите путь: npm run fix_prices -- "/путь/к/файлу.pdf"')

root = Path(__file__).resolve().parents[1]
database = root / 'src/dataBase.json'
source = json.loads(database.read_text())
print(f"База {source['metadata']['data_version']} · {pdf_path}", flush=True)
D = source['data']
with pdfplumber.open(pdf_path) as pdf:
    P = [[(round(w['x0']), round(w['top']), w['text']) for w in page.extract_words()]
         for page in pdf.pages]

def norm(s):
    return re.sub('[^a-z0-9]', '', s.lower().replace('ﬁ','fi').replace('ﬂ','fl').replace('æ','ae').replace('&','and'))

# Known spelling differences between the English PDF and the app.
aliases = {norm(k): norm(v) for k,v in {
    'The Iron March Immolator Cogfort': 'Immolator Cogfort',
    'The Iron March Linebreaker Cogfort': 'Linebreaker Cogfort',
    'Valayan Guardians with Rune Axes and Shields': 'Valayan Guardians with Rune Axe and Shields',
    'Scourge of Aqshy Infernal Enrapturess': 'Scourge of Aqshy: Infernal Enrapturess, Herald of Slaanesh',
    'Hobgrot Vandalz': 'Hobgrotz Vandalz',
    'Gelgus Pust, the Prince of Sores': 'Gelgus Pust',
    'Big Drogg Fort-kicker': 'Big Drogg Fort-Kicka',
    'The Scions of the Necropolis': 'Scions of the Necropolis',
    'The Knives of the Crone': 'Knives of the Crone',
}.items()}

index = collections.defaultdict(list)
factions = {f['id']: norm(f['name']) for f in D['faction_keyword']}
links = collections.defaultdict(set)
for link in D['warscroll_faction_keyword']:
    links[link['warscrollId']].add(factions[link['factionKeywordId']])
for item in D['warscroll']:
    if not item['isSpearhead']:
        kind = 'legends' if item['isLegends'] else 'unit'
        index[kind, norm(item['name'])].append((item, item['points']))
for item in D['ability_group']:
    if item['regimentOfRenownPointsCost'] is not None:
        index['regiment', norm(item['name'])].append((item, item['regimentOfRenownPointsCost']))
for table in ['ability', 'battle_formation', 'lore', 'warscroll']:
    for item in D[table]:
        if not item.get('isSpearhead'):
            index['extra', norm(item['name'])].append((item, item['points']))

report = root / 'prices.csv'
output = report.open('w', newline='', encoding='utf-8-sig')
writer = csv.writer(output)
prices_by_id = collections.defaultdict(set)
changes = {}
writer.writerow(['status','page','type','PDF name','PDF points','DB name','DB points','DB id'])
stats = collections.Counter()
seen = set()
legends = False
for page, words in enumerate(P, 1):
    title = norm(''.join(t for x,y,t in words if 130 <= y <= 145))
    legends = legends or 'warhammerlegends' in title
    heads = [(y,x) for x,y,t in words if t == 'POINTS' and y > 150]
    for (top,x),(end,_) in zip(heads, heads[1:]+[(800,0)]):
        # The name and points columns differ for units, regiments and other options.
        if 210 <= x <= 218:
            kind, left, right = ('legends' if legends else 'unit'), 32, 151
        elif 248 <= x <= 255:
            kind, left, right = 'regiment', 32, 119
        elif 278 <= x <= 284:
            kind, left, right = 'extra', (30 if x == 282 else 150), 270
        else:
            raise ValueError(f'Unknown POINTS column on page {page}: {x}')
        prices = [(y,int(t)) for a,y,t in words if top+5 < y < end-5 and x-5 <= a < x+20 and t.isdigit()]
        if not prices:
            raise ValueError(f'Empty table on page {page}')
        for y,cost in prices:
            gap = min([abs(y-z) for z,v in prices if z != y]+[50])
            radius = 5.5 if kind == 'extra' else min(19,gap/2)
            name = ' '.join(t for a,b,t in words if left <= a < right and top+5 < b < end-5
                            and abs(y-b) < radius and t != '✹')
            key = norm(re.sub(r'Issue \d+|^NEW ', '', name))
            matches = index.get((kind, aliases.get(key,key)), [])
            if len(matches) > 1 and kind == 'unit':
                local = [(r,v) for r,v in matches if title in links[r['id']]]
                matches = local or matches
            values = {v for r,v in matches}
            if not matches:
                status = 'unmatched'
            elif len(values) > 1:
                status = 'ambiguous'
            elif None in values:
                status = 'no DB price'
            else:
                status = 'match' if cost in values else 'difference'
            if kind != 'extra':
                for item, _ in matches:
                    prices_by_id[item['id']].add(cost)
            if status == 'difference':
                automatic = kind != 'extra' and len(matches) == 1
                if automatic:
                    item, old = matches[0]
                    changes[item['id']] = (item, kind, cost)
                print(f"  Стр. {page} · {matches[0][0]['name']} · {next(iter(values))} → {cost}"
                      + ('' if automatic else ' (проверить вручную)'))
            stats[kind,status] += 1
            seen.update(r['id'] for r,v in matches)
            writer.writerow([status,page,kind,name,cost,' | '.join(r['name'] for r,v in matches),
                             ' | '.join(str(v) for r,v in matches),' | '.join(r['id'] for r,v in matches)])
if not stats:
    raise ValueError('No Battle Profiles tables found')
for (kind,key), entries in index.items():
    if kind != 'extra':
        for item, cost in entries:
            if cost is not None and item['id'] not in seen:
                writer.writerow(['DB only','',kind,'','',item['name'],cost,item['id']])
output.close()
pending = sum(total for (_, status), total in stats.items() if status not in ('match', 'difference'))
safe = [change for key, change in changes.items() if len(prices_by_id[key]) == 1]
print(f'К исправлению: {len(safe)}. Без однозначного сравнения: {pending}. Отчёт: {report}')
if safe and args.apply:
    for item, kind, cost in safe:
        field = 'regimentOfRenownPointsCost' if kind == 'regiment' else 'points'
        item[field] = cost
    temporary = database.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(source, indent=2, ensure_ascii=False))
    temporary.replace(database)
    print(f'Исправлено записей: {len(safe)}')
    subprocess.run(['node', root / 'scripts/build-db.js'], check=True)
elif safe:
    print(f'Для применения: npm run fix_prices -- "{pdf_path}" --apply')
