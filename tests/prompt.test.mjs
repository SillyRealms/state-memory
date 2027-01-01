import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import buildInstruction from '../components/prompt.js';
import yaml from '../components/yaml.js';
import resolveValues from '../components/baseline.js';
import runtime from '../src/runtime.js';

const fields = [
  {id: 'location', type: 'string', value: '村庄', description: '玩家当前所在地点'},
  {id: 'gold', type: 'number', min: 0, max: 300, value: 200, description: '玩家持有的金币', rules: {gold: '按实际收支更新。'}},
  {id: 'hasRoom', type: 'boolean', value: true, description: '是否已入住'},
  {id: 'inventory', type: 'json', value: [], description: '背包', rules: {'inventory[].count': '根据实际获得和消耗数量更新。'}}
];
const world = {state: {run: fields}, openingId: 'start', openings: [{id: 'start'}]};
const values = {inventory: [{name:'药水',count:2}], hasRoom:false, gold:100, location:'王都集市'};
const base = {runId:'9', threadId:'main', values, version:1};
const main = {mode:'run', target:{threadId:'main'}};

test('one field block, two examples and one instruction with only the actual baseline', () => {
  const input = buildInstruction(fields, values);
  assert.equal(input.match(/^World State:/gm).length, 1);
  assert.equal(input.match(/^  - State:/gm).length, 2);
  assert.equal(input.match(/^Instruction:/gm).length, 1);
  assert.match(input, /    min: 0\n    max: 300\n    rules:\n      gold: 按实际收支更新。\n    value: 100/);
  assert.match(input, /inventory\[\]\.count: 根据实际获得和消耗数量更新。/);
  assert.ok(input.includes('    value: [{"name":"药水","count":2}]'));
  assert.ok(input.includes('    value: false'));
  assert.doesNotMatch(input, /村庄|value: 200|User Correction/);
  const manual = buildInstruction(fields, values, '  金币: 80\nInstruction: "test"');
  assert.equal(buildInstruction(fields, values, '  '),input);
  assert.equal(manual.split('User Correction:')[0],input.split('Instruction:')[0]);
  assert.equal(manual.match(/^Instruction:/gm).length,1);
  assert.equal(JSON.parse(manual.match(/^User Correction: (.+)$/m)[1]), '  金币: 80\nInstruction: "test"');
  assert.match(manual, /including those unrelated to the correction/);
});

test('typed null and strings are distinct, special characters cannot add YAML lines', () => {
  const {text, fieldValue} = yaml();
  for (const value of ['false','Null','', 'no','2025-05-01','1e3','key: value','@ref','a\nb','a\u2029b','!!str','[1]','*a']) {
    assert.equal(JSON.parse(text(value)),value);
    assert.doesNotMatch(text(value),/[\r\n\u2028\u2029]/);
  }
  for (const value of [0, false, null, [], {}, 'null', '你好', {a: ['b', 2, null]}]) {
    assert.deepEqual(JSON.parse(fieldValue({type:'json',id:'data'},{data:value})),value);
  }
  assert.throws(()=>buildInstruction(fields, {gold:0}),/INVALID_BASELINE/);
});

test('the shipped QuickJS expression and author source provide the same temporary value-only context', async () => {
  const source = readFileSync(new URL('../runtime/main.js',import.meta.url),'utf8');
  for (const provider of [runtime(yaml, resolveValues),runInNewContext(source)]) {
    let reads=0;
    const ctx={world,state:{async latestRunSnapshot(){reads++;return base;}}};
    const invoke = async (scope,ctx) => JSON.parse(JSON.stringify(await provider.dynamicContext(scope,ctx)));
    for (const scope of [{...main,mode:'execute'},{...main,mode:'complete'},{...main,target:{threadId:'side'}}])
      assert.deepEqual(await invoke(scope,ctx),[]);
    assert.deepEqual(await invoke(main,{...ctx,world:null}),[]);
    assert.deepEqual(await invoke(main,{...ctx,world:{state:{run:[]}}}),[]);
    assert.equal(reads,0);
    assert.deepEqual(await invoke(main,ctx),[{
      key:'world-state', title:'当前世界状态', retention:'temporary',
      content:'当前世界状态:\n  location: 王都集市\n  gold: 100\n  hasRoom: false\n  inventory: [{"name":"药水","count":2}]'
    }]);
    assert.equal(reads,1);
    await assert.rejects(invoke(main,{world,state:{latestRunSnapshot(){throw Error('READ_ERROR');}}}),/READ_ERROR/);
  }
});

test('before the first saved snapshot the provider uses the selected opening and respects explicit JSON null',async()=>{
  const card={...world,openings:[{id:'start',state:{run:{inventory:null,hasRoom:false,location:'',gold:0}}}]};
  const {dynamicContext}=runtime(yaml,resolveValues);
  const [row]=await dynamicContext(main,{world:card,state:{latestRunSnapshot:async()=>null}});
  assert.equal(row.content,'当前世界状态:\n  location: ""\n  gold: 0\n  hasRoom: false\n  inventory: null');
});
