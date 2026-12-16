"""Render the actual app with fictional data, offline. Never deploy this harness."""
from pathlib import Path
import json, re, shutil
root=Path(__file__).resolve().parents[1]
out=Path('/tmp/bildad-app-preview')
out.mkdir(exist_ok=True)
s=(root/'index.html').read_text()
articles=[]
for i,(name,price,unit,cat) in enumerate([
 ('Hähnchenbrust',13,'kg','Fleisch'),('Basmatireis',2.4,'kg','Trockenware'),('Paprika rot',3.2,'kg','Gemüse'),('Zucchini',2.8,'kg','Gemüse'),('Joghurt',2.6,'kg','Milchprodukte'),('Zitronen',2.9,'kg','Obst'),('Olivenöl',8.9,'l','Öle'),('Falafel',8.5,'kg','Vegetarisch'),('Feta',9.8,'kg','Milchprodukte'),('Romanasalat',3.4,'kg','Gemüse'),('Burger-Bun',.65,'St','Backwaren'),('Rindfleisch',14.5,'kg','Fleisch')],1):
 articles.append(dict(id=f'A{i:03}',name=name,ek=price,einheit=unit,e=unit,g=1,inhalt=1,lief='Frischepartner' if i%2 else 'Küchenmarkt',kategorie=cat,datum='2026-12-15',allergene=['G'] if name in ['Joghurt','Feta'] else ['A'] if name=='Burger-Bun' else [],archiv=False,mwst=7))
def rec(i,name,vk,zs,count):
 return dict(id=f'R{i:03}',name=name,vkBrutto=vk,mwst=7,anzahl=count,kategorie='Bowls',kanal='laden',archiv=False,zutaten=[dict(art=f'A{a:03}',name=articles[a-1]['name'],menge=m,einheit='g' if articles[a-1]['einheit']=='kg' else 'ml' if articles[a-1]['einheit']=='l' else 'St') for a,m in zs])
recipes=[rec(1,'Hähnchen-Bowl',10.7,[(1,150),(2,90),(3,80),(4,70),(5,60),(7,10)],180),rec(2,'Falafel-Bowl',10.2,[(8,140),(2,90),(3,80),(10,60),(5,50)],120),rec(3,'Feta-Gemüse-Bowl',10.5,[(9,100),(2,90),(3,100),(4,80),(7,10)],95),rec(4,'Classic Burger',11.9,[(11,1),(12,160),(10,30),(5,30)],150)]
config={'ARTICLES_SEED':articles,'RECIPES_SEED':recipes,'SUPPLIERS_SEED':[{'id':'S1','name':'Frischepartner'},{'id':'S2','name':'Küchenmarkt'}],'HACCP_SEED':[{'id':'k1','name':'Kühlung Vorbereitung','min':2,'max':7,'v':3},{'id':'k2','name':'Kühlung Ausgabe','min':2,'max':7,'v':3},{'id':'tk','name':'Tiefkühlung','min':-25,'max':-18,'v':3}]}
s=s.replace('<script src="config.js"></script>', '<script>window.KITCHEN_CONFIG='+json.dumps(config,ensure_ascii=False)+';localStorage.clear();localStorage.setItem("simple_target_we","30");localStorage.setItem("simple_target_db","6");</script>')
s=s.replace('render(<Root/>);','render(<App client={null} account={{betriebName:"Beispielküche",email:"",rolle:"inhaber",onSignOut:()=>{}}}/>);')
s=s.replace('<meta name="color-scheme" content="light dark">','<meta name="color-scheme" content="light"><meta name="robots" content="noindex,nofollow">')
# No live services are needed or used for the screenshots.
s=re.sub(r'<script src="https://cdn.jsdelivr.net/npm/@supabase[^>]+></script>','',s)
s=s.replace("const SB_URL = 'https://edtstcwavqaekjsyhtbv.supabase.co';", "const SB_URL = '';" )
s=re.sub(r"const SB_KEY = '[^']+';", "const SB_KEY = '';",s)
s=s.replace('<script type="text/babel">','<script>window.fetch=()=>Promise.reject(new Error("Offline-Vorschau mit Beispieldaten"));</script><script type="text/babel">')
(out/'index.html').write_text(s)
shutil.copytree(root/'brand',out/'brand',dirs_exist_ok=True)
print('Offline-App-Vorschau erstellt:',out)
