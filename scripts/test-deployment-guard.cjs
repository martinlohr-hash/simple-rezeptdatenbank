const {test}=require('node:test');const assert=require('node:assert/strict');const {spawnSync}=require('node:child_process');const path=require('node:path');
const root=path.join(__dirname,'..');
test('release gate accepts all restored features and rejects losing old or new UI',()=>{
 const code=`import runpy\nfrom pathlib import Path\napi=runpy.run_path('scripts/deploy-app.py')\nsource=Path('index.html').read_text()\napi['require_features'](source)\nfor marker in ['<ShoppingArticleInput articles={articles} onAdd={addManual}/>','personalGreeting(userName)','<MobileTodayCarousel tasks={todayTasks}']:\n try:\n  api['require_features'](source.replace(marker,''))\n except RuntimeError:\n  pass\n else:\n  raise AssertionError('Release gate missed missing '+marker)\nprint('release gates verified')\n`;
 const result=spawnSync('python3',['-c',code],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/release gates verified/);
});
