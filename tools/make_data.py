#!/usr/bin/env python3
"""Turns the checked road data into the two files the apps read:
   shared/roads.txt  (Android service, plain text, one record per line)
   web/data.js       (web app and the app's own screens)
   To add a town: put it in tools/roads/places_and_roads.json with its roads and their length in km, then run this."""
import json, os
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'roads','')
d=json.load(open(B+'places_and_roads.json',encoding='utf-8')); sh={tuple(k.split('|')):v for k,v in json.load(open(B+'shapes.json')).items()}
ids=[p[0] for p in d['places']]
def enc(pts):
    out='';la=lo=0
    for y,x in pts:
        for v,o in ((round(y*1e4),la),(round(x*1e4),lo)):
            n=v-o; n=~(n<<1) if n<0 else n<<1
            while n>=32: out+=chr((32|(n&31))+63); n>>=5
            out+=chr(n+63)
        la,lo=round(y*1e4),round(x*1e4)
    return out
# Trunk highways that big night buses run on. Every other road still works, but counts as longer
# when guessing which way a big bus goes (so Kathmandu to the east is drawn via Mugling, not the BP Highway).
TRUNK=[x.split() for x in (
 'kakarbhitta charali birtamod surunga damak urlabari pathari belbari biratchok itahari inaruwa bhardaha kanchanpur rupani lahan golbazar mirchaiya dhalkebar bardibas lalbandi nawalpur hariwan bagmati chapur nijgadh pathlaiya amlekhganj hetauda manahari lothar bhandara ratnanagar narayangadh gaindakot rajahar daldale kawasoti chormara arunkhola dumkibas bardaghat bhumahi sunwal butwal saljhandi gorusinge chandrauta bhalubang lamahi amiliya agaiya kohalpur bansgadhi lamki attariya mahendranagar',
 'gongabu kalanki thankot naubise galchhi gajuri malekhu kurintar mugling aabukhaireni dumre damauli khairenitar kotre pokhara','narayangadh mugling',
 'belahiya bhairahawa manigram butwal tansen galyang waling syangja pokhara kusma baglung beni','birgunj simara pathlaiya','biratnagar duhabi itahari dharan dhankuta hile',
 'nepalgunj kohalpur surkhet','attariya dhangadhi','attariya dadeldhura','kalanki koteshwor bhaktapur banepa dhulikhel','bhadrapur birtamod','dhalkebar janakpur')]
FAST={tuple(sorted(e)) for t in TRUNK for e in zip(t,t[1:])}
roads=[]
for a,b,km in d['roads']:
    e=tuple(sorted((ids[a],ids[b]))); pts=sh.get(e,[])
    if pts:
        if ids[a]!=e[0]: pts=pts[::-1]
        pts=pts[1:-1]
    roads.append([a,b,km,1 if e in FAST else 1.9,enc(pts)])
h=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(h+'/shared/roads.txt','w',encoding='utf-8') as f:
    f.write('# '+d['src']+'\n')
    for p in d['places']: f.write('P\t'+'\t'.join(map(str,p))+'\n')
    for r in roads: f.write('R\t'+'\t'.join(map(str,r))+'\n')
with open(h+'/web/data.js','w',encoding='utf-8') as f:
    f.write('// '+d['src']+'\nconst ROADS='+json.dumps({'places':d['places'],'roads':roads},ensure_ascii=False,separators=(',',':'))+';\nif(typeof module!=="undefined")module.exports=ROADS;\n')
print(len(d['places']),'places',len(roads),'roads',os.path.getsize(h+'/shared/roads.txt'),os.path.getsize(h+'/web/data.js'),'bytes')
