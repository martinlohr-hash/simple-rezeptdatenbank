const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const math=source.slice(source.indexOf('const WE_CTX ='),source.indexOf('const WE_COLOR ='));
const validation=source.slice(source.indexOf('function settingsValues('),source.indexOf('function BusinessSettings'));
const channel=source.slice(source.indexOf('function channelDB('),source.indexOf('\n}',source.indexOf('function channelDB('))+2);
const api=vm.runInNewContext(math+validation+channel+';({WE_CTX,weLimits,ampelWE,settingsValues,settingsValuesError,channelDB})');
test('legacy thresholds and ideal target remain unchanged until explicitly saved',()=>{
 api.WE_CTX.target=28;api.WE_CTX.warning=null;api.WE_CTX.alarm=null;
 assert.equal(api.weLimits().ok,28);assert.equal(api.weLimits().crit,38);
 assert.equal(api.ampelWE(28),'green');assert.equal(api.ampelWE(38),'yellow');assert.equal(api.ampelWE(38.1),'red');
 const v=api.settingsValues({deliveryRate:30,targetDB:6.5,targetWePct:28});assert.equal(v.warningWePct,28);assert.equal(v.alarmWePct,38);assert.equal(v.targetDB,6.5);
});
test('independent warning and alarm drive the global traffic lights',()=>{
 api.WE_CTX.target=22;api.WE_CTX.warning=28;api.WE_CTX.alarm=35;
 assert.equal(api.weLimits().ideal,22);assert.equal(api.ampelWE(25),'green');assert.equal(api.ampelWE(30),'yellow');assert.equal(api.ampelWE(36),'red');
 assert.equal(api.weLimits(30).ok,36);assert.equal(api.weLimits(30).crit,43);
});
test('global variables validate percentages, ordering and complete finite numbers',()=>{
 const good={deliveryRate:0,targetDB:6.5,targetWePct:22,warningWePct:28,alarmWePct:35};assert.equal(api.settingsValuesError(good),'');
 for(const patch of [{deliveryRate:100},{deliveryRate:-1},{targetDB:-1},{targetWePct:NaN},{targetWePct:40},{warningWePct:40},{alarmWePct:101}])assert.ok(api.settingsValuesError({...good,...patch}));
 assert.equal(api.settingsValues({deliveryRate:0}).deliveryRate,0);
});
test('delivery fee still feeds existing channel calculations, including zero percent',()=>{
 const recipe={kanal:'liefer',vkBrutto:10.7,mwst:7};assert.ok(Math.abs(api.channelDB(recipe,2,0).main-8)<1e-10);assert.ok(Math.abs(api.channelDB(recipe,2,30).main-4.79)<1e-10);
});
function syncHarness(){
 const state={data:{targetWePct:28,targetDB:6.5,deliveryRate:30,haccpDevices:[{id:'fridge'}],retained:'keep'},local:{},writes:0,failRead:false,failWrite:false,conflict:false};
 const client={from(table){assert.equal(table,'settings');let op='read',patch,filters={};const q={select(){return q;},eq(k,v){filters[k]=v;return q;},update(v){op='update';patch=v;return q;},insert(v){op='insert';patch=v;return q;},single:run,maybeSingle:run};async function run(){
  if(op==='read')return state.failRead?{error:{message:'offline'}}:{data:state.data?{data:structuredClone(state.data)}:null};
  state.writes++;if(state.failWrite)return {error:{message:'offline'}};
  if(state.conflict||op==='update'&&filters.data!==JSON.stringify(state.data))return {data:null};
  state.data=structuredClone(patch.data);return {data:{data:structuredClone(state.data)}};
 }return q;}};
 const context={client,useCallback:fn=>fn,globalDataRef:{current:{}},globalQueue:{current:Promise.resolve()},deliveryRate:30,warnDays:90,alertDays:180,targetWePct:28,targetDB:6.5,haccpDevices:[],haccpSchedule:{days:[1]},setSyncStatus(){},setSyncError(){},addToast(){},settingsValuesError:api.settingsValuesError};
 for(const field of ['DeliveryRate','WarnDays','AlertDays','TargetWePct','TargetDB','WarningWePct','AlarmWePct'])context['set'+field]=v=>state.local[field]=v;
 const start=source.indexOf('  const syncSettings = useCallback('),end=source.indexOf('  // Setter, die lokal',start);
 const apiSync=vm.runInNewContext(source.slice(start,end)+';({syncSettings,saveGlobalVariables,savePriceAge})',context);return {state,...apiSync};
}
test('serialized global and price changes preserve HACCP and unrelated settings',async()=>{
 const h=syncHarness();const next={deliveryRate:0,targetDB:8,targetWePct:20,warningWePct:28,alarmWePct:35};
 await Promise.all([h.saveGlobalVariables(next),h.savePriceAge({warnDays:100,alertDays:200})]);
 assert.equal(h.state.data.retained,'keep');assert.equal(h.state.data.haccpDevices[0].id,'fridge');assert.equal(h.state.data.deliveryRate,0);assert.equal(h.state.data.warningWePct,28);assert.equal(h.state.data.warnDays,100);
});
test('read/write failures and concurrent edits never report saved or change local globals',async()=>{
 for(const flag of ['failRead','failWrite','conflict']){
  const h=syncHarness();h.state[flag]=true;const before=JSON.stringify(h.state.data);
  await assert.rejects(h.saveGlobalVariables({deliveryRate:0,targetDB:8,targetWePct:20,warningWePct:28,alarmWePct:35}));
  assert.deepEqual(h.state.local,{});assert.equal(JSON.stringify(h.state.data),before);if(flag==='failRead')assert.equal(h.state.writes,0);
 }
});
