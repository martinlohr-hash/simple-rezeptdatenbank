"""Prepare only public website files for the existing bildad-landing project.

Usage: python3 scripts/prepare-website-deploy.py
Run `vercel deploy --prod --yes` in the printed directory after verification.
The app deployment at the repository root is a different project.
"""
from pathlib import Path
import json, shutil, tempfile, subprocess, sys
subprocess.run([sys.executable,str(Path(__file__).with_name('build-website-assets.py'))],check=True,stdout=subprocess.DEVNULL)
root=Path(__file__).resolve().parents[1]/'website'
required=['index.html','preise.html','admin.html','impressum.html','datenschutz.html','vercel.json','home.js','home.css','landing.css','campaign.js','funktionen.html','common.js','galerie.js','rechner.js']
for name in required:
 if not (root/name).is_file():raise SystemExit('Missing public website file: '+name)
stage=Path(tempfile.mkdtemp(prefix='bildad-landing-deploy-'))
for item in root.iterdir():
 if item.is_file() and item.suffix in {'.html','.css','.js','.xml','.txt'} or item.name=='vercel.json':shutil.copy2(item,stage/item.name)
for name in ['Bildad-Logo','mail','media','assets','for','fonts']:shutil.copytree(root/name,stage/name)
(stage/'.vercel').mkdir()
(stage/'.vercel/project.json').write_text(json.dumps({'projectId':'prj_SdAHDoPWFtxXrirCznKJJ6oDWz3o','orgId':'team_jwD1H7yDEkoJ6LOk16HlNGlX','projectName':'bildad-landing'}))
print(stage)
