#!/usr/bin/env python3
"""Revisa el catálogo (wines.json). montar.py lo llama solo: si hay errores, la versión no se monta.
ERROR  = hay que arreglarlo antes de publicar.   OJO = conviene mirarlo, pero deja seguir.
Uso: python3 tools/revisar.py [otro.json]"""
import collections, datetime, difflib, json, os, re, subprocess, sys, unicodedata
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NIVEL = ['joven', 'roble', 'crianza', 'reserva', 'gran reserva']
VACIAS = {'de', 'del', 'la', 'el', 'los', 'las', 'y', 'tinto', 'vino', 'bodega', 'bodegas'}
# Parejas ya miradas que se parecen pero son vinos distintos (id corto | id largo)
DISTINTOS = set()
try: DISTINTOS = {l.strip() for l in open(os.path.join(RAIZ, 'tools/distintos.txt'), encoding='utf-8') if l.strip() and l[0] != '#'}
except FileNotFoundError: pass


def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFD', str(s).lower()) if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def partes(nombre):
    """('muga', 3) para «Muga Reserva»; nivel None si no lo lleva al final"""
    s = norm(nombre)
    for i in range(len(NIVEL) - 1, -1, -1):
        if s.endswith(' ' + NIVEL[i]): return s[:-len(NIVEL[i]) - 1], i
    return s, None


def alias(txt):
    m = re.search(r'const ALIAS = \{(.*?)\}, ali', txt, re.S)
    return dict(re.findall(r"'([^']+)': '([^']+)'", m[1])) if m else None


def revisar(W, ALIAS, antes=None, hoy=None):
    mal, ojo = [], []; hoy = hoy or (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    # 1. datos completos
    bien = []
    for i, w in enumerate(W):
        q = f'fila {i + 1} ({w.get("n") or w.get("id") or "?"})' if isinstance(w, dict) else f'fila {i + 1}'
        if not isinstance(w, dict): mal.append(q + ': no es un vino'); continue
        p = [k for k in ('id', 'r', 'c', 'b', 'n') if not isinstance(w.get(k), str) or not w[k].strip() or w[k] != w[k].strip()]
        if p: mal.append(f'{q}: falta o está mal: {", ".join(p)}'); continue
        if not re.fullmatch(r'[a-z0-9-]+', w['id']): mal.append(f'{q}: el id lleva caracteres raros')
        if w['c'] not in ('T', 'B', 'R'): mal.append(f'{q}: el color «{w["c"]}» no existe (T, B o R)')
        if type(w.get('e')) is not int or not 2 <= w['e'] <= 3000: mal.append(f'{q}: precio imposible: {w.get("e")}'); continue
        if 'f' in w:
            try: assert datetime.date.fromisoformat(w['f']).isoformat() <= hoy
            except (ValueError, TypeError, AssertionError): mal.append(f'{q}: fecha de precio imposible: {w["f"]}')
        x = set(w) - {'id', 'r', 'c', 'b', 'n', 'e', 'f'}
        if x: mal.append(f'{q}: datos que la app no conoce: {", ".join(sorted(x))}')
        bien.append(w)
    ids = collections.Counter(w['id'] for w in bien)
    mal += [f'id repetido: {k}' for k, n in ids.items() if n > 1]
    # 2. bodegas escritas de dos maneras
    bs = collections.defaultdict(set)
    for w in bien: bs[norm(w['b'])].add(w['b'])
    mal += [f'la misma bodega escrita de varias formas: {" / ".join(sorted(v))}' for v in bs.values() if len(v) > 1]
    lb = sorted(bs)
    ojo += [f'bodegas casi iguales: {min(bs[a])} / {min(bs[b])}' for i, a in enumerate(lb) for b in lb[i + 1:] if difflib.SequenceMatcher(None, a, b).ratio() > .9]
    # 3. vinos repetidos
    por = collections.defaultdict(list)
    for w in bien: por[norm(w['b'])].append(w)
    for l in por.values():
        for i, x in enumerate(l):
            for y in l[i + 1:]:
                if x['c'] != y['c'] or x['id'] == y['id']: continue
                a, b = (set(norm(z['n']).split()) - VACIAS for z in (x, y)); par = sorted((x, y), key=lambda z: len(set(norm(z['n']).split()) - VACIAS))
                if f'{par[0]["id"]} | {par[1]["id"]}' in DISTINTOS: continue
                t = f'{x["b"]}: «{par[0]["n"]}» ({par[0]["e"]} €) y «{par[1]["n"]}» ({par[1]["e"]} €)'
                if a == b: mal.append('vino repetido: ' + t)
                elif partes(par[0]['n'])[1] is not None and (a < b or b < a) and NIVEL[partes(par[0]['n'])[1]] in norm(par[1]['n']) \
                        and not (partes(par[0]['n'])[1] == 3 and 'gran reserva' in norm(par[1]['n'])): ojo.append('¿el mismo vino? ' + t)
    # 4. precios que no cuadran dentro de la misma gama
    gama = collections.defaultdict(list)
    for w in bien:
        n, k = partes(w['n'])
        if k is not None: gama[norm(w['b']), n, w['c'], w['r']].append((k, w))
    for l in gama.values():
        l.sort(key=lambda x: x[0])
        for i, (k, x) in enumerate(l):
            for k2, y in l[i + 1:]:
                if k2 > k and x['e'] > y['e']: mal.append(f'precio al revés: {x["n"]} ({x["e"]} €) cuesta más que {y["n"]} ({y["e"]} €)')
    # 5. vinos juntados y quitados
    if ALIAS is None: mal.append('no encuentro la lista ALIAS en src/01-base.js')
    for a, b in (ALIAS or {}).items():
        v = {a}
        while b in ALIAS and b not in v: v.add(b); b = ALIAS[b]
        if b in v: mal.append(f'ALIAS da vueltas sin fin: {a}')
        elif b not in ids: mal.append(f'{a} se junta con {b}, que no está en el catálogo')
        if a in ids: mal.append(f'{a} está juntado con otro, pero sigue en el catálogo')
    if antes:
        estan = {w.get('id') for w in W if isinstance(w, dict)}
        viejo = {w['id']: w for w in antes}
        mal += [f'se ha quitado «{w["n"]}» sin decir con cuál se junta: se perderían sus notas y fotos (ALIAS en src/01-base.js)' for k, w in viejo.items() if k not in estan and k not in (ALIAS or {})]
        for w in bien:
            o = viejo.get(w['id'], {}).get('e')
            if o and max(o, w['e']) >= 3 * min(o, w['e']) and abs(o - w['e']) >= 15: ojo.append(f'cambio de precio muy grande: {w["n"]} de {o} a {w["e"]} €')
    return mal, ojo


def main(f=None):
    os.chdir(RAIZ)
    try: W = json.load(open(f or 'wines.json', encoding='utf-8')); assert isinstance(W, list) and W
    except Exception as e: print('ERROR  wines.json no se puede leer:', e); return False
    try: antes = json.loads(subprocess.run(['git', 'show', 'HEAD:./wines.json'], capture_output=True, check=True).stdout)
    except Exception: antes = None; print('OJO    sin git: no puedo comparar con la versión anterior')
    mal, ojo = revisar(W, alias(open('src/01-base.js', encoding='utf-8').read()), antes)
    for x in ojo: print('OJO   ', x)
    for x in mal: print('ERROR ', x)
    print(f'catálogo: {len(W)} vinos, {sum(not w.get("f") for w in W if isinstance(w, dict))} con el precio sin comprobar, {len(mal)} errores, {len(ojo)} para mirar')
    return not mal


if __name__ == '__main__': sys.exit(0 if main(*sys.argv[1:2]) else 1)
