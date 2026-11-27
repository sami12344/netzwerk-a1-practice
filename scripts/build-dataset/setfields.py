import sys, glob, json
FIELDS=['id','pron','bn','ctx','ex','en','spoken','note']
patch=json.load(open(sys.argv[1],encoding='utf-8'))
patch={int(k):v for k,v in patch.items()}
done=set()
for fn in sorted(glob.glob('content/c_*.txt')):
    lines=open(fn,encoding='utf-8').read().split('\n')
    for i,l in enumerate(lines):
        if not l.strip(): continue
        p=l.split('|'); n=int(p[0])
        if n in patch:
            p+=['']*(8-len(p))
            for f,v in patch[n].items(): p[FIELDS.index(f)]=v
            while len(p)>5 and p[-1]=='': p.pop()
            lines[i]='|'.join(p); done.add(n)
    open(fn,'w',encoding='utf-8').write('\n'.join(lines))
print('patched',sorted(done))
