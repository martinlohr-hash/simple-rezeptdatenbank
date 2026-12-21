"""Build immutable, route-specific website assets without a frontend framework.

Run python3 scripts/build-website-assets.py after editing website CSS/JS.
Add --images after changing screenshots (requires the cwebp CLI).
Generated files use content hashes and can be cached permanently.
"""
from pathlib import Path
import hashlib, re, subprocess, shutil, sys
root=Path(__file__).resolve().parents[1]/'website'
dynamic={'campaign-success','is-active','is-before','is-instant','on','is-mobile','bump'}
def prune_css(source,page):
    used=dynamic|{c for value in re.findall(r'class="([^"]*)"',page) for c in value.split()}
    def process(part):
        result=[];pos=0
        while pos<len(part):
            while pos<len(part) and part[pos].isspace():pos+=1
            if part.startswith('/*',pos):
                pos=part.index('*/',pos)+2;continue
            if pos>=len(part):break
            start=pos;quote=None;parens=0
            while pos<len(part):
                ch=part[pos]
                if quote:
                    if ch==quote and part[pos-1]!='\\':quote=None
                elif ch in '\"\'':quote=ch
                elif ch=='(':parens+=1
                elif ch==')':parens-=1
                elif ch=='{' and parens==0:break
                pos+=1
            if pos==len(part):break
            prelude=part[start:pos].strip();pos+=1;body_start=pos;depth=1;quote=None
            while pos<len(part) and depth:
                ch=part[pos]
                if quote:
                    if ch==quote and part[pos-1]!='\\':quote=None
                elif ch in '\"\'':quote=ch
                elif ch=='{':depth+=1
                elif ch=='}':depth-=1
                pos+=1
            body=part[body_start:pos-1]
            if prelude.startswith('@media') or prelude.startswith('@supports'):
                child=process(body)
                if child:result.append(prelude+'{'+child+'}')
            elif prelude.startswith('@'):
                result.append(prelude+'{'+body+'}')
            else:
                selectors=[sel.strip() for sel in prelude.split(',') if set(re.findall(r'\.([a-zA-Z_][\w-]*)',sel))<=used]
                if selectors:result.append(','.join(selectors)+'{'+body.strip()+'}')
        return ''.join(result)
    return process(source)


if '--images' in sys.argv:
    codec=shutil.which('cwebp')
    if not codec:raise SystemExit('Install cwebp to rebuild optimized screenshots.')
    target=root/'media/optimized';target.mkdir(exist_ok=True)
    images={}
    for name in ['app-dashboard','app-artikel','app-rezept','app-haccp']:
        images[name]={}
        for width in ([390] if name=='app-haccp' else [720,1080,1440]):
            temp=target/(name+'-'+str(width)+'.webp')
            subprocess.run([codec,'-quiet','-q','85','-m','6','-sharp_yuv','-resize',str(width),'0',str(root/'media'/(name+'.jpg')),'-o',str(temp)],check=True)
            digest=hashlib.sha256(temp.read_bytes()).hexdigest()[:10]
            dest=temp.with_name(temp.stem+'.'+digest+'.webp');temp.rename(dest)
            images[name][width]='/media/optimized/'+dest.name
    for page in [root/'index.html',root/'funktionen.html']:
        text=page.read_text()
        def replace(m):
            tag=m.group();name=re.search(r'app-(dashboard|artikel|rezept|haccp)',tag).group()
            options=images[name];tag=re.sub(r' src="[^"]*"',' src="'+options[max(options)]+'"',tag,count=1)
            tag=re.sub(r' srcset="[^"]*"','',tag)
            if len(options)>1:
                value=', '.join(url+' '+str(width)+'w' for width,url in options.items())
                tag=tag.replace('<img ','<img srcset="'+value+'" ',1)
            return tag
        text=re.sub(r'<img\b[^>]*src="/media/(?:optimized/)?app-[^"]*"[^>]*>',replace,text)
        for name,options in images.items():
            text=re.sub(r'data-zoom="/media/(?:optimized/)?'+name+r'[^"]*"','data-zoom="'+options[max(options)]+'"',text)
        page.write_text(text)
assets=root/'assets';assets.mkdir(exist_ok=True)
def write(name,extension,content):
    content=content.strip()+'\n'
    digest=hashlib.sha256(content.encode()).hexdigest()[:10]
    path=assets/(name+'.'+digest+'.'+extension);path.write_text(content)
    return '/assets/'+path.name
common=(root/'campaign.js').read_text()+'\n'+(root/'viewer.js').read_text()+'\n'+(root/'navigation.js').read_text()
(root/'common.js').write_text(common)
paths={}
for name,source in [('common',common),('home',(root/'home.js').read_text()),('galerie',(root/'galerie.js').read_text()),('rechner',(root/'rechner.js').read_text())]:
    paths[(name,'js')]=write(name,'js',source)
css=(root/'landing.css').read_text()
paths[('funktionen','css')]=write('funktionen','css',prune_css(css,(root/'funktionen.html').read_text()))
# Startseite: eigenes Stylesheet, ungekürzt
paths[('home','css')]=write('home','css',(root/'home.css').read_text())
for name in ['index.html','funktionen.html','preise.html']:
    page=root/name;text=page.read_text()
    for (stem,ext),path in paths.items():
        text=re.sub(r'/assets/'+stem+r'\.[0-9a-f]{10}\.'+ext,path,text)
    page.write_text(text)
for path in paths.values():print(path)
