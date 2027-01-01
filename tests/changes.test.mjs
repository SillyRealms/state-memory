import assert from 'node:assert/strict';
import {test} from 'node:test';
import changes from '../components/changes.js';
import feedback from '../components/feedback.js';

const fields = [
  {id:'money', type:'number', description:'现金'},
  {id:'open', type:'boolean', description:'开门'},
  {id:'scene', type:'string', description:'地点'},
  {id:'inventory', type:'json', description:'库存'},
  {id:'notes', type:'json', description:'备注'}
];
const previous = {money:500, open:true, scene:'店内', inventory:[{name:'米饭', count:2}], notes:null};

test('compares complete saved roots in definition order and limits the preview to two changed fields', () => {
  const next = {...previous, scene:'', money:0, open:false, notes:{}};
  const {rows, count, preview} = changes.summarize(fields, next, previous);
  assert.equal(count, 4);
  assert.deepEqual(rows.map(r=>r.id), fields.map(f=>f.id));
  assert.deepEqual(preview.map(r=>[r.id,r.before,r.value]), [['money',500,0], ['open',true,false]]);
  assert.equal(rows[2].value,'');
  assert.equal(rows[4].before,null);
  assert.equal(rows[4].description,'备注');
  assert.equal(previous.money,500);
});

test('ignores object key order but counts any number of nested edits once per root', () => {
  const reordered = {...previous, inventory:[{count:2, name:'米饭'}]};
  assert.equal(changes.equal(previous,reordered),true);
  assert.equal(changes.summarize(fields,reordered,previous).count,0);
  const next = {...previous, inventory:[{count:1, name:'汤'}]};
  const {preview,count} = changes.summarize(fields,next,previous);
  assert.equal(count,1);
  assert.equal(preview[0].id,'inventory');
  assert.equal(changes.equal([1,2],[2,1]),false);
  assert.equal(changes.equal([1],{'0':1}),false);
  assert.equal(changes.equal([],{}),false);
});

test('an opening or earlier saved snapshot has no diff and a missing root is never filled in', () => {
  const result = changes.summarize(fields,previous,null);
  assert.equal(result.count,0);
  assert.deepEqual(result.preview,[]);
  assert.ok(result.rows.every(row=>!row.changed && row.before === undefined));
  const {notes, ...missing} = previous;
  assert.throws(()=>changes.summarize(fields,missing,previous),/READ_FAILED/);
  assert.throws(()=>changes.summarize(fields,previous,missing),/READ_FAILED/);
});

test('recalculating the same turn compares both outcomes to the original previous snapshot', () => {
  const auto = {...previous, money:530, scene:'后厨'};
  const recomputed = {...previous, money:520};
  assert.equal(changes.summarize(fields,auto,previous).count,2);
  const {count,preview} = changes.summarize(fields,recomputed,previous);
  assert.equal(count,1);
  assert.equal(preview[0].before,500);
  assert.equal(preview[0].value,520);
  assert.equal(changes.summarize(fields,{...previous},previous).count,0);
});

test('localized labels distinguish manual and automatic progress and preserve zero counts', () => {
  for (const locale of ['zh-CN','en','ja']) {
    const label = (code, count) => feedback({code, count}, locale);
    assert.notEqual(label('AUTO'), label('MANUAL'));
    for (const code of ['COUNT','ALL','OBJECT','ARRAY','SKIPPED']) assert.match(label(code,0),/0/);
  }
});
