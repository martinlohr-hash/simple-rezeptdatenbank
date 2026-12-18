"""Release the app only from clean, pushed main; preserve and verify live provenance.

Use --prepare-only to inspect an artifact. First recovery from an unversioned
production release requires --expect-live-sha256 after reconciling its changes.
"""
from pathlib import Path
from datetime import datetime, timezone
import argparse, hashlib, json, shutil, subprocess, sys, tempfile, urllib.request, urllib.error, time

ROOT=Path(__file__).resolve().parents[1]
DOMAIN='https://app.getbildad.com'
FEATURES={
 'personal_greeting':'personalGreeting(userName)',
 'user_profile':'function UserNameSettings(',
 'shopping_autocomplete':'<ShoppingArticleInput articles={articles} onAdd={addManual}/>',
 'fullscreen_settings':'className="settings-screen"',
 'business_profile':'function BusinessSettings(',
 'global_variables':'function GlobalVariablesSettings(',
 'category_management':'function RecipeCategoryManager(',
 'named_invitations':'id="inv-name"',
 'styled_team_form':'className="team-invite"',
 'mobile_cards':'<MobileTodayCarousel tasks={todayTasks}',
}

def git(*args):
 return subprocess.check_output(['git',*args],cwd=ROOT,text=True).strip()

def get(url):
 request=urllib.request.Request(url,headers={'Cache-Control':'no-cache'})
 with urllib.request.urlopen(request,timeout=30) as response:return response.read()

def require_features(source):
 missing=[name for name,marker in FEATURES.items() if marker not in source]
 if missing:raise RuntimeError('Required app features missing: '+', '.join(missing))
 if source.count('personalGreeting(userName)')<2:raise RuntimeError('Personal greeting must be present in both dashboard views.')
 if any(line.startswith(('<<<<<<<','=======','>>>>>>>')) for line in source.splitlines()):raise RuntimeError('Unresolved merge markers')

def inspect_live(expected_hash,head):
 content=get(DOMAIN+'/?release-check='+head)
 digest=hashlib.sha256(content).hexdigest()
 if expected_hash:
  if digest!=expected_hash:raise RuntimeError('Live app changed since reconciliation. Stop and merge the new live changes first.')
  return digest
 try:release=json.loads(get(DOMAIN+'/release.json?release-check='+head))
 except urllib.error.HTTPError as error:
  if error.code==404:raise RuntimeError('Live release has no provenance. Reconcile its changes and supply --expect-live-sha256.') from error
  raise
 if release.get('index_sha256')!=digest:raise RuntimeError('Live HTML differs from its release manifest. Reconcile before publishing.')
 live_commit=release.get('git_commit','')
 if subprocess.run(['git','merge-base','--is-ancestor',live_commit,head],cwd=ROOT,capture_output=True).returncode:
  raise RuntimeError('Live commit is not an ancestor of main. Merge it before publishing.')
 return digest

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--prepare-only',action='store_true')
 parser.add_argument('--expect-live-sha256')
 args=parser.parse_args()
 if git('branch','--show-current')!='main':raise RuntimeError('App deployment requires main.')
 if git('status','--porcelain'):raise RuntimeError('App deployment requires a clean working tree, including untracked files.')
 subprocess.run(['git','fetch','origin','main'],cwd=ROOT,check=True)
 head=git('rev-parse','HEAD')
 if head!=git('rev-parse','origin/main'):raise RuntimeError('Local main must exactly match origin/main. Commit and push first.')
 source=(ROOT/'index.html').read_text()
 require_features(source)
 prior_hash=inspect_live(args.expect_live_sha256,head)
 tests=sorted(str(p.relative_to(ROOT)) for p in (ROOT/'scripts').glob('test-*') if p.suffix in {'.cjs','.mjs'})
 subprocess.run(['node','--test',*tests],cwd=ROOT,check=True)
 # Recheck after tests: changes in another chat must not slip into this artifact.
 subprocess.run(['git','fetch','origin','main'],cwd=ROOT,check=True)
 if git('rev-parse','origin/main')!=head:raise RuntimeError('origin/main changed during validation. Integrate it before publishing.')
 if git('status','--porcelain') or git('rev-parse','HEAD')!=head:raise RuntimeError('Working tree changed during validation.')
 stage=Path(tempfile.mkdtemp(prefix='bildad-verified-main-'))
 stamped=source.replace('</head>','<meta name="bildad-build" content="'+head+'"></head>',1)
 (stage/'index.html').write_text(stamped)
 shutil.copy2(ROOT/'config.example.js',stage/'config.example.js')
 shutil.copytree(ROOT/'brand',stage/'brand')
 release={'git_commit':head,'branch':'main','index_sha256':hashlib.sha256((stage/'index.html').read_bytes()).hexdigest(),'source_sha256':hashlib.sha256((ROOT/'index.html').read_bytes()).hexdigest(),'features':list(FEATURES),'built_at':datetime.now(timezone.utc).isoformat()}
 (stage/'release.json').write_text(json.dumps(release,indent=2)+'\n')
 config=json.loads((ROOT/'vercel.json').read_text())
 config['buildCommand']='rm -rf _site && mkdir _site && cp index.html release.json _site/ && cp -r brand _site/ && cp config.example.js _site/config.js'
 config.setdefault('headers',[]).append({'source':'/release.json','headers':[{'key':'Cache-Control','value':'no-store'}]})
 (stage/'vercel.json').write_text(json.dumps(config,indent=2)+'\n')
 (stage/'.vercel').mkdir()
 (stage/'.vercel/project.json').write_text(json.dumps({'projectId':'prj_1PVBoQGtTPHlSHt5HOSm2QUgbbRx','orgId':'team_jwD1H7yDEkoJ6LOk16HlNGlX','projectName':'bildad-app'}))
 print('Prepared clean main '+head+' at '+str(stage),flush=True)
 if args.prepare_only:return
 if hashlib.sha256(get(DOMAIN+'/?release-check='+head)).hexdigest()!=prior_hash:raise RuntimeError('Live changed during validation. No deployment sent.')
 subprocess.run(['vercel','deploy','--prod','--yes','--meta','githubCommitSha='+head,'--meta','githubCommitRef=main','--meta','gitDirty=0','--meta','actor=codex','--meta','releaseSource=guarded-main'],cwd=stage,check=True)
 # The alias and its CDN locations may become ready a few seconds apart.
 for attempt in range(6):
  try:
   actual=json.loads(get(DOMAIN+'/release.json?release-check='+head+'-'+str(attempt)))
   html=get(DOMAIN+'/?release-check='+head+'-'+str(attempt))
   if actual.get('git_commit')!=head or hashlib.sha256(html).hexdigest()!=release['index_sha256']:raise RuntimeError('Production release verification failed.')
   break
  except (urllib.error.URLError, RuntimeError):
   if attempt==5:raise
   time.sleep(2)
 require_features(html.decode())
 receipt=stage/'verified-production.json'
 receipt.write_text(json.dumps({'url':DOMAIN,'verified_at':datetime.now(timezone.utc).isoformat(),'release':actual},indent=2)+'\n')
 print('VERIFIED production: '+head+'; '+release['index_sha256']+'; receipt '+str(receipt),flush=True)

if __name__=='__main__':
 try:main()
 except Exception as error:print('DEPLOYMENT STOPPED: '+str(error),file=sys.stderr);sys.exit(1)
