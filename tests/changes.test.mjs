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

test('shows all fields with changes first and preserves definition order within both groups', () => {
  const next = {...previous, scene:'', money:0, open:false, notes:{}};
  const {rows, count} = changes.summarize(fields, next, previous);
  assert.equal(count, 4);
  assert.deepEqual(rows.map(r=>r.id), ['money','open','scene','notes','inventory']);
  assert.deepEqual(rows.slice(0,2).map(r=>[r.id,r.before,r.value]), [['money',500,0], ['open',true,false]]);
  assert.equal(rows[2].value,'');
  assert.equal(rows[3].before,null);
  assert.equal(rows[3].description,'备注');
  assert.equal(previous.money,500);
});

test('ignores object key order but counts any number of nested edits once per root', () => {
  const reordered = {...previous, inventory:[{count:2, name:'米饭'}]};
  assert.equal(changes.equal(previous,reordered),true);
  assert.equal(changes.summarize(fields,reordered,previous).count,0);
  const next = {...previous, inventory:[{count:1, name:'汤'}]};
  const {rows,count} = changes.summarize(fields,next,previous);
  assert.equal(count,1);
  assert.equal(rows[0].id,'inventory');
  assert.equal(changes.equal([1,2],[2,1]),false);
  assert.equal(changes.equal([1],{'0':1}),false);
  assert.equal(changes.equal([],{}),false);
});

test('an opening or earlier saved snapshot has no diff and a missing root is never filled in', () => {
  const result = changes.summarize(fields,previous,null);
  assert.equal(result.count,0);
  assert.deepEqual(result.rows.map(r=>r.id),fields.map(f=>f.id));
  assert.ok(result.rows.every(row=>!row.changed && row.before === undefined));
  const {notes, ...missing} = previous;
  assert.throws(()=>changes.summarize(fields,missing,previous),/READ_FAILED/);
  assert.throws(()=>changes.summarize(fields,previous,missing),/READ_FAILED/);
});

test('recalculating the same turn compares both outcomes to the original previous snapshot', () => {
  const auto = {...previous, money:530, scene:'后厨'};
  const recomputed = {...previous, money:520};
  assert.equal(changes.summarize(fields,auto,previous).count,2);
  const {count,rows} = changes.summarize(fields,recomputed,previous);
  assert.equal(count,1);
  assert.equal(rows[0].before,500);
  assert.equal(rows[0].value,520);
  assert.equal(changes.summarize(fields,{...previous},previous).count,0);
});

test('localized labels distinguish manual and automatic progress and preserve zero counts', () => {
  for (const locale of ['zh-CN','en','ja']) {
    const label = (code, count) => feedback({code, count}, locale);
    assert.notEqual(label('AUTO'), label('MANUAL'));
    for (const type of ['string','number','boolean','json']) assert.notEqual(label(type),label('READ_FAILED'));
    for (const code of ['COUNT','OBJECT','ARRAY','SKIPPED']) assert.match(label(code,0),/0/);
  }
});

test('table columns preserve every key and allow different key order without relying on field names', () => {
  const records = [{name:'米饭', count:0, unit:null}, {unit:'份', count:5, name:'青菜'}];
  assert.deepEqual(changes.table(records), {columns:['name','count','unit'], records});
  for (const value of [null, {}, [], [1,2], [{}], [[1]], [{n:1},null], [{a:1},{b:2}],
    [{a:1},{a:1,b:2}], [{a:1},{a:[]}], [{a:{}}], [{a:1,b:2,c:3,d:4,e:5}]]) {
    assert.equal(changes.table(value),null);
  }
});

test('only comparable paths have previous values and array length changes do not show shifted edits', () => {
  const {previousMember} = changes;
  const record = {a:0,b:false,c:null,d:''};
  for (const key of Object.keys(record)) assert.equal(previousMember(record,record,key),record[key]);
  assert.equal(previousMember(record,undefined,'a'),undefined);
  assert.equal(previousMember(record,{},'toString'),undefined);
  assert.equal(previousMember([3],{'0':5},0),undefined);
  assert.equal(previousMember([3],[2,3],0),undefined);
  assert.equal(previousMember([3],[2],0),2);
});
