import json, random, time, urllib.request, sys
V = json.load(open(sys.argv[1] + '/vocab.json', encoding='utf-8'))
random.seed(7)
multi = [v for v in V if ',' in v['spoken']]
special = [v for v in V if any(ch in v['spoken'] for ch in 'äöüßÄÖÜ')]
pick = {v['id']: v for v in multi}
for v in random.sample(special, 25) + random.sample(V, 45) + [V[0], V[-1], V[817], V[52]]:
    pick[v['id']] = v
res = {}
for i, v in sorted(pick.items()):
    req = urllib.request.Request(v['audio'], headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            data = r.read()
            res[i] = dict(status=r.status, ctype=r.headers.get('Content-Type'), bytes=len(data), mp3=data[:3] in (b'ID3',) or data[:2] == b'\xff\xf3' or data[:2] == b'\xff\xfb')
    except Exception as ex:
        res[i] = dict(status='error', error=str(ex)[:120])
    time.sleep(0.6)
json.dump(res, open(sys.argv[1] + '/audio_test.json', 'w'), indent=0)
ok = sum(1 for r in res.values() if r.get('status') == 200 and 'audio' in (r.get('ctype') or ''))
print('tested', len(res), 'ok', ok)
