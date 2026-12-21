import json, re, unicodedata, sys
src, out = sys.argv[1], sys.argv[2]
def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+','-',s).strip('-')
rows, seen = [], set()
for line in open(src, encoding='utf-8'):
    line=line.strip()
    if not line or line.startswith('#'): continue
    parts = [x.strip() for x in line.split('|')]
    r,c,b,n = parts[:4]
    # 5.º campo opcional: id fijo, para no perder notas si se renombra la bodega
    i = parts[4] if len(parts) > 4 and parts[4] else slug(b+'-'+n)[:80]
    assert i not in seen, i
    seen.add(i)
    rows.append({"id":i,"r":r,"c":c,"b":b,"n":n})
# conserva el precio orientativo (campo "e") que ya tuviera cada vino
try:
    old = {x['id']: x.get('e') for x in json.load(open(out, encoding='utf-8'))}
    for x in rows:
        if old.get(x['id']) is not None: x['e'] = old[x['id']]
except FileNotFoundError: pass
with open(out,'w',encoding='utf-8') as f:
    f.write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in rows)+'\n]\n')
from collections import Counter
print(len(rows), Counter(x['r'] for x in rows).most_common(), Counter(x['c'] for x in rows))
