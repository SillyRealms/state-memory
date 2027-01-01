import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import startSession from '../components/session.js';

const fields = [
  {id:'gold', type:'number', value:200, min:0, description:'金币'},
  {id:'inventory', type:'json', value:[], description:'物品'},
];
const previous = {threadId:'main', runId:'r9', version:1, values:{gold:100, inventory:['药水']}};
const message = {role:'assistant', status:'complete',content:'买下盾牌'};
const tail = {id:'r10', agentId:'narrative', status:'completed', messages:[{role:'user',content:'买盾'},message]};
const event = {sessionId:'s',threadId:'main',runId:'r10',mode:'run',status:'completed',agentId:'narrative'};
const good = '[{"op":"set","path":"gold","value":60},{"op":"add","path":"inventory","value":"盾"}]';

function setup() {
  const listeners = new Set();
  const requests=[],writes=[],notices=[],anchors=[],keys=new Map();
  const emit = (data={}, name='agent.finished',provider=null) => {
    for (const fn of listeners) fn({event:name,provider,data:{...event,...data}});
  };
  const sdk={
    events:{subscribe(names, fn){listeners.add(fn);return ()=>listeners.delete(fn);}},
    world:{state:{run:fields},openingId:'a',openings:[{id:'a', state:{run:{gold:100}}}]},
    sessionId:'s',
    notify:notice=>notices.push(notice),
    runs:{
      async query(){return {items:[tail]};},
      async setData(input){
        assert.equal(input.version,0);
        assert.equal(input.key,'auto-update');
        if (keys.has(input.runId)) throw Error('VERSION_CONFLICT');
        keys.set(input.runId,input.value);
        return {version:1};
      },
      async getData({runId}){return keys.get(runId);}
    },
    state:{
      async previousRunSnapshot(anchor){anchors.push(anchor);return previous;},
      async latestRunSnapshot(){return previous;},
      async update(target,updates){
        writes.push({target,updates});
        return updates.map(()=>({success:true}));
      }
    },
    agent:{async execute(request){
      requests.push(request);
      emit({mode:'execute'});
      return {text:good,finishReason:'stop'};
    }}
  };
  const start=()=>startSession(sdk);
  const manual=(session,rawArgs='',signal=new AbortController().signal)=>session.manual({rawArgs,signal});
  return {start,manual,sdk,emit,requests,writes,notices,keys,anchors,listeners};
}

test('one automatic call across duplicates, competing windows and nested execution events',async()=>{
  const {start,emit,requests,writes,notices,keys,anchors,listeners}=setup();
  const first=start(),second=start();
  for (const data of [{mode:'execute'},{mode:'complete'},{threadId:'other'},{sessionId:'x'},
    {status:'failed'},{status:'cancelled'},{runId:'deleted'}]) emit(data);
  emit({},'agent.finished',{providerId:'x',providerType:'plugin'});
  await flush();
  assert.equal(requests.length,0);
  emit();emit();await flush();emit();await flush();
  assert.equal(requests.length,1);
  assert.equal(requests[0].agentId,'narrative');
  assert.equal(requests[0].threadId,'main');
  assert.equal(keys.size,1);
  assert.ok(anchors.every(a=>a.runId==='r10'));
  assert.deepEqual(writes,[{target:{scope:'run',threadId:'main',runId:'r10'},updates:[
    {path:'gold',value:60},{path:'inventory',value:['药水','盾']}
  ]}]);
  assert.deepEqual(notices,[{code:'UPDATED'}]);
  first.close();second.close();
  assert.equal(listeners.size,0);
});

test('manual recalculation excludes the target, replaces all roots, and bypasses the automatic claim',async()=>{
  const {start,emit,manual,sdk,requests,writes,notices,keys}=setup();
  const session=start();
  emit();await flush();
  await manual(session);
  assert.deepEqual(requests[0],requests[1]);
  sdk.agent.execute=async request=>{
    assert.ok(request.input.includes('User Correction: "只改金币"'));
    return {text:'[{"op":"set","path":"gold","value":80},{"op":"set","path":"missing","value":1}]',finishReason:'stop'};
  };
  await manual(session,'只改金币');
  assert.equal(keys.size,1);
  assert.deepEqual(writes[2].updates,[{path:'gold',value:80},{path:'inventory',value:['药水']}]);
  assert.deepEqual(notices[2],{code:'PARTIAL',skipped:1});
  sdk.agent.execute=async()=>({text:'[]',finishReason:'stop'});
  await manual(session);
  assert.deepEqual(writes[3].updates,[{path:'gold',value:100},{path:'inventory',value:['药水']}]);
  assert.equal(notices[3].code,'UNCHANGED');
  session.close();
});

test('no invalid, truncated, cancelled or stale response can overwrite a saved turn',async()=>{
  const {start,sdk,manual,notices,writes,emit}=setup();
  const session=start();
  for(const [text,reason] of [['not JSON','stop'],['[{}]','stop'],['[]','length']]){
    sdk.agent.execute=async()=>({finishReason:reason,text});
    await manual(session);
  }
  assert.deepEqual(notices.map(n=>n.code),['INVALID_OUTPUT','INVALID_OUTPUT','TRUNCATED']);
  const controller=new AbortController();
  sdk.agent.execute=async()=>{controller.abort();return {text:good,finishReason:'stop'};};
  await manual(session,'',controller.signal);
  for(const name of ['run.deleted','run.created']){
    sdk.agent.execute=async()=>{emit({},name);return {text:good,finishReason:'stop'};};
    await manual(session);
  }
  sdk.agent.execute=async()=>{
    sdk.runs.query=async()=>({items:[{...tail,id:'replacement'}]});
    return {text:good,finishReason:'stop'};
  };
  await manual(session);
  sdk.agent.execute=async()=>{session.close();return {text:good,finishReason:'stop'};};
  await manual(session);
  assert.equal(writes.length,0);
  assert.equal(notices.length,3);
});

test('a failed batch never reports partial success and uncertain saves are checked, not retried',async()=>{
  const {start,sdk,manual,notices,requests}=setup();
  const session=start();
  let count=0;
  sdk.state.update=async()=>{count++;return [{success:false},{success:false}];};
  await manual(session);
  sdk.state.update=async()=>{count++;throw Error('Disconnected');};
  await manual(session);
  sdk.state.latestRunSnapshot=async()=>({runId:'r10',values:{inventory:['药水','盾'],gold:60}});
  await manual(session);
  assert.deepEqual(notices.map(n=>n.code),['WRITE_FAILED','UNCONFIRMED','UPDATED']);
  assert.equal(count,3);
  assert.equal(requests.length,3);
  session.close();
});

test('skip opening and unfinished turns, handle missing fields without model calls',async()=>{
  const {start,manual,sdk,notices,requests,emit}=setup();
  const session=start();
  for(const run of [{...tail,messages:[message]}, {...tail,status:'stopped'}, {...tail,status:'running'}]){
    sdk.runs.query=async()=>({items:[run]});
    await manual(session);
  }
  session.close();
  sdk.world=null;
  const missing=start();
  await manual(missing);
  emit();await flush();
  assert.deepEqual(notices.map(n=>n.code),['NO_TURN','NO_TURN','NO_TURN','NO_FIELDS']);
  assert.equal(requests.length,0);
  missing.close();
});

test('initialize only a bare opening, including falsy values and whole JSON overrides', async()=>{
  const {sdk,start,writes,notices,requests}=setup();
  const opening={id:'opening',status:'completed',messages:[message]};
  sdk.world.state.run=[...fields, {id:'wet',type:'boolean',description:'',value:true},
    {id:'room',type:'string',description:'',value:'home'},{id:'items',type:'json',description:'',value:{original:1}}];
  sdk.world.openings.unshift({id:'other',state:{run:{gold:5}}});
  sdk.world.openings[1].state.run={gold:0,wet:false,room:'',items:{selected:1}};
  sdk.runs.query=async()=>({items:[opening],hasMore:false});
  sdk.state.latestRunSnapshot=async()=>null;
  const first=start();await flush();first.close();
  assert.deepEqual(writes,[{target:{scope:'run',threadId:'main',runId:'opening'},updates:[
    {path:'gold',value:0},{path:'inventory',value:[]},{path:'wet',value:false},{path:'room',value:''},{path:'items',value:{selected:1}}
  ]}]);
  sdk.state.latestRunSnapshot=async()=>({...previous,runId:'opening'});
  const next=start();await flush();next.close();
  sdk.state.latestRunSnapshot=async()=>null;
  sdk.runs.query=async()=>({items:[opening],hasMore:true});
  const existing=start();await flush();existing.close();
  assert.equal(writes.length,1);
  assert.deepEqual(notices,[]);
  assert.deepEqual(requests,[]);
});

test('a missing baseline uses the selected opening without replaying earlier turns', async()=>{
  const {sdk,start,writes,requests,manual}=setup();
  sdk.state.previousRunSnapshot=async()=>null;
  const session=start();
  await manual(session);
  assert.equal(requests.length,1);
  assert.match(requests[0].input,/value: 100/);
  assert.deepEqual(writes.map(w=>w.target.runId),['r10']);
  session.close();
});

test('opening work loses its authority when a new run starts or the component is removed',async()=>{
  const {sdk,start,writes,emit,notices}=setup();
  sdk.runs.query=async()=>({items:[{id:'opening',status:'completed',messages:[message]}],hasMore:false});
  const pending=Promise.withResolvers();
  sdk.state.latestRunSnapshot=async()=>pending.promise;
  const session=start();
  await flush();
  emit({},'run.created');
  pending.resolve(null);
  await flush();
  session.close();
  assert.equal(writes.length,0);
  assert.equal(notices.length,0);
});

test('a failed read never substitutes initial values or triggers a model call',async()=>{
  const {sdk,start,requests,writes,manual}=setup();
  sdk.state.previousRunSnapshot=async()=>{throw Error('CORRUPT');};
  const session=start();
  await manual(session);
  assert.equal(writes.length,0);
  assert.equal(requests.length,0);
  session.close();
});

test('only the window holding the automatic claim starts loading, then publishes the saved result before notifying',async()=>{
  const {start,sdk,emit,writes,requests}=setup();
  const claim=Promise.withResolvers(),save=Promise.withResolvers(),events=[];
  const {setData}=sdk.runs,{update}=sdk.state;
  sdk.runs.setData=async input=>{await claim.promise;return setData(input);};
  sdk.state.update=async (...args)=>{await save.promise;return update(...args);};
  sdk.onTask=task=>events.push(task);
  sdk.notify=notice=>events.push({notify:notice});
  const owner=start(),other=start();
  emit({runId:'gone'});await flush();
  emit();emit();await flush();
  assert.deepEqual(events,[]);
  claim.resolve();
  await flush();
  const loading={status:'loading',trigger:'auto',runId:'r10'};
  assert.deepEqual(events,[loading]);
  assert.equal(requests.length,1);
  assert.equal(writes.length,0);
  save.resolve();
  await flush();
  emit();await flush();
  assert.equal(writes.length,1);
  assert.deepEqual(events,[loading,{status:'success',trigger:'auto',runId:'r10',code:'UPDATED'},{notify:{code:'UPDATED'}}]);
  owner.close();other.close();
});

test('manual loading is immediate, busy calls do not take over and each result identifies the actual target',async()=>{
  const {start,sdk,manual,notices}=setup();
  const tasks=[];
  sdk.onTask=task=>tasks.push(task);
  sdk.agent.execute=async()=>({text:'[{"op":"set","path":"gold","value":50},{}]',finishReason:'stop'});
  const session=start();
  const first=manual(session);
  const loading={status:'loading',trigger:'manual',runId:null};
  assert.deepEqual(tasks,[loading]);
  await manual(session);
  await first;
  assert.deepEqual(notices,[{code:'BUSY'},{code:'PARTIAL',skipped:1}]);
  assert.deepEqual(tasks,[loading,{status:'partial',trigger:'manual',runId:'r10',code:'PARTIAL',skipped:1}]);
  sdk.agent.execute=async()=>({text:'[]',finishReason:'stop'});
  await manual(session);
  assert.deepEqual(tasks.slice(-2),[loading,{status:'success',trigger:'manual',runId:'r10',code:'UNCHANGED'}]);
  sdk.state.previousRunSnapshot=async()=>{throw Error('sensitive provider details');};
  await manual(session);
  assert.deepEqual(tasks.slice(-2),[loading,{status:'error',trigger:'manual',runId:'r10',code:'READ_FAILED'}]);
  assert.deepEqual(notices.at(-1),{code:'READ_FAILED'});
  session.close();
  assert.equal(tasks.at(-1),null);
});

test('cancellation immediately clears loading and late completion cannot reset another task',async()=>{
  const {start,sdk,manual,emit,writes,notices}=setup();
  const tasks=[],pending=Promise.withResolvers(),controller=new AbortController();
  sdk.onTask=task=>tasks.push(task);
  sdk.agent.execute=()=>pending.promise;
  const session=start();
  const first=manual(session,'',controller.signal);
  await flush();
  controller.abort();
  assert.deepEqual(tasks.map(t=>t?.status??null),['loading',null]);
  sdk.agent.execute=async()=>({text:good,finishReason:'stop'});
  await manual(session);
  pending.resolve({text:good,finishReason:'stop'});
  await first;
  assert.deepEqual(tasks.map(t=>t?.status??null),['loading',null,'loading','success']);
  for(const name of ['run.deleted','run.created']){
    sdk.agent.execute=async()=>{emit({},name);return {text:good,finishReason:'stop'};};
    await manual(session);
    assert.deepEqual(tasks.slice(-2).map(t=>t?.status??null),['loading',null]);
  }
  sdk.agent.execute=async()=>{
    sdk.runs.query=async()=>({items:[{...tail,id:'replacement'}]});
    return {text:good,finishReason:'stop'};
  };
  await manual(session);
  assert.deepEqual(tasks.slice(-2).map(t=>t?.status??null),['loading',null]);
  assert.equal(writes.length,1);
  assert.deepEqual(notices,[{code:'UPDATED'}]);
  session.close();
});
