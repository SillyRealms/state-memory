import assert from 'node:assert/strict';
import {test} from 'node:test';
import applyOperations from '../components/operations.js';

const fields = [
  {id: 'gold', type: 'number', min: 0, max: 200, value: 200},
  {id: 'location', type: 'string', value: '村庄'},
  {id: 'hasRoom', type: 'boolean', value: false},
  {id: 'inventory', type: 'json', value: []},
];
const baseline = {
  gold: 100, location: '王都集市', hasRoom: false,
  inventory: [{name: '药水', count: 2}],
};
const set = (path, value) => ({op: 'set', path, value});
const add = (path, value) => ({op: 'add', path, value});
const remove = path => ({op: 'remove', path});
const apply = (changes, inventory = baseline.inventory) =>
  applyOperations(JSON.stringify(changes), fields, {...baseline, inventory});

test('rebuilds a full snapshot from the same baseline for automatic and manual updates', () => {
  const updates = [
    set('location', '白鹿旅馆'),
    {...set('gold', 60), reason: '木盾30，住宿10'},
    set('hasRoom', true),
    set('inventory[0].count', 1),
    add('inventory', {name: '木盾', count: 1}),
  ];
  const expected = {
    values: {
      gold: 60, location: '白鹿旅馆', hasRoom: true,
      inventory: [{name: '药水', count: 1}, {name: '木盾', count: 1}],
    },
    applied: 5, skipped: 0,
  };
  assert.deepEqual(apply(updates), expected);
  assert.deepEqual(apply(updates), expected);
  assert.deepEqual(apply([set('gold', 80)]), {
    values: {gold: 80, location: '王都集市', hasRoom: false, inventory: [{name: '药水', count: 2}]},
    applied: 1, skipped: 0,
  });
  const result = applyOperations(' []\n', fields, baseline);
  assert.deepEqual(result, {values: baseline, applied: 0, skipped: 0});
  assert.notEqual(result.values.inventory[0], baseline.inventory[0]);
});

test('rejects malformed documents and all-invalid batches, including non-finite JSON numbers', () => {
  for (const text of [
    '', '{', null, 'null', 'true', '{}', '{"world":[]}', '[] []', '[] done', '```json\n[]\n```',
    '[{"op":"set","path":"gold","value":1e999}]',
    '[{"op":"set","path":"inventory","value":{"x":1e999}}]',
    '[null,1,[],{},false]', '[{"path":"gold","value":10}]',
  ]) {
    assert.throws(() => applyOperations(text, fields, baseline), /^Error: INVALID_OUTPUT$/);
  }
  assert.throws(() => apply([remove('inventory'), add('gold', 1)]), /INVALID_OUTPUT/);
  assert.throws(() => apply([set('gold', 1), set('gold', 2)]), /INVALID_OUTPUT/);
});

test('honors explicit empty values, null JSON, zero, false and inclusive bounds', () => {
  assert.deepEqual(apply([set('gold', 0), set('location', ''), set('hasRoom', false), set('inventory', null)]), {
    values: {gold: 0, location: '', hasRoom: false, inventory: null},
    applied: 4, skipped: 0,
  });
  assert.equal(apply([set('gold', 200)]).values.gold, 200);
  assert.deepEqual(apply([set('inventory', [])]).values.inventory, []);
  assert.deepEqual(apply([set('inventory', {})]).values.inventory, {});
});

test('the fifth invalid item leaves nine independent changes intact in the same root', () => {
  const updates = Array.from({length: 10}, (_, i) => set('inventory[' + i + ']', i + 1));
  updates[4].path = 'inventory[10]';
  const result = apply(updates, Array(10).fill(0));
  assert.equal(result.skipped, 1);
  assert.equal(result.applied, 9);
  assert.deepEqual(result.values.inventory, [1, 2, 3, 4, 0, 6, 7, 8, 9, 10]);
});

test('invalid candidates are isolated before conflict detection', () => {
  const invalid = [
    set('gold', -1), set('gold', 201), set('gold', '100'), set('gold', null),
    {...set('gold', 42), extra: 1}, {...set('gold', 11), reason: {}},
    {op: 'set', path: 'gold'}, {op: 'delta', path: 'gold', value: -1},
    {op: 'remove', path: 'inventory[0]', value: null}, remove('inventory'), add('gold', 3),
    add('unknown', null), remove('location'), set('location', 12), set('hasRoom', 'true'),
    set('inventory[0].unknown', 'x'), add('inventory[0].count', 4), add('inventory[0].missing.x', true),
  ];
  const result = apply([...invalid, set('gold', 42), set('inventory[0].count', 1)]);
  assert.deepEqual(result, {
    values: {...baseline, gold: 42, inventory: [{name: '药水', count: 1}]},
    applied: 2, skipped: invalid.length,
  });
});

test('uses original array indices through descending deletes and preserves append order', () => {
  const edits = [remove('inventory[0]'), remove('inventory[2]'), set('inventory[1]', '乙改')];
  for (const order of [edits, [...edits].reverse()]) {
    const result = apply([add('inventory', '戊'), ...order, add('inventory', ['己'])], ['甲','乙','丙','丁']);
    assert.deepEqual(result.values.inventory, ['乙改','丁','戊',['己']]);
    assert.equal(result.applied, 5);
  }
});

test('updates nested arrays and object keys without materializing missing parents', () => {
  const inventory = [null, {物品: [[1, 2], [3, 4]], note: null}];
  const result = apply([
    remove('inventory[0]'),
    remove('inventory[1].物品[0]'),
    add('inventory[1].物品[1]', 5),
    remove('inventory[1].物品[1][0]'),
    set('inventory[1].物品[1][1]', 40),
    remove('inventory[1].note'),
    add('inventory[1].status', {value: '好'}),
    set('inventory[1].status.value', '无效'),
    set('inventory[1].物品[1][2]', '无效'),
  ], inventory);
  assert.deepEqual(result.values.inventory, [{物品: [[40, 5]], status: {value: '好'}}]);
  assert.deepEqual(inventory, [null, {物品: [[1, 2], [3, 4]], note: null}]);
  assert.equal(result.skipped, 2);
});

test('isolates repeated writes and parent-child conflicts without blocking independent appends', () => {
  const conflicts = [
    remove('inventory[0]'), set('inventory[0].count', 99),
    set('inventory[1]', {price: 3}), remove('inventory[1].price'),
    add('inventory[2].price', 2), add('inventory[2].price', 4),
    set('gold', 10), set('gold', 20),
  ];
  const items = [{count: 2}, {price: 1}, {}];
  for (const order of [conflicts, [...conflicts].reverse()]) {
    const result = apply([...order, add('inventory[2].name', '药水'), add('inventory', '书')], items);
    assert.deepEqual(result.values.inventory, [{count: 2}, {price: 1}, {name: '药水'}, '书']);
    assert.equal(result.values.gold, 100);
    assert.equal(result.skipped, conflicts.length);
  }
  assert.throws(() => apply([set('inventory', []), add('inventory', 1)]), /INVALID_OUTPUT/);
});

test('checks container kinds, complete path syntax and own keys at every segment', () => {
  for (const path of [
    '', null, ['gold'], '.gold', 'gold.', 'inventory.*', 'inventory[]', 'inventory[01]',
    'inventory[-1]', 'inventory[0.1]', 'inventory[9007199254740992]', 'inventory[0]name',
    'inventory[0]..name', 'inventory[0].name.', 'inventory[0].name[0]',
    'inventory[0].   ', 'inventory[0].toString', 'inventory[0][0]', 'inventory.0.name',
    'inventory.length', 'inventory[1]', 'inventory[0].name.length',
  ]) {
    assert.throws(() => apply([set(path, 'x')], [{name: '药水', '0': 'x'}]), /INVALID_OUTPUT/);
  }
  assert.throws(() => apply([add('inventory[0].*', 1)]), /INVALID_OUTPUT/);
  assert.throws(() => apply([add('inventory[1]', 'x')]), /INVALID_OUTPUT/);
});

test('rejects unsafe paths, nested keys and inserted values beyond the SR depth limit', () => {
  const invalid = [];
  for (const key of ['__proto__', 'prototype', 'constructor', 'a.b', '[0]', '  ']) {
    invalid.push(add('inventory[0].' + key, 'x'), add('inventory', {nested: [{[key]: 1}]}));
  }
  const nested = n => Array.from({length: n}).reduce(child => [child], 0);
  invalid.push(set('inventory', nested(33)), add('inventory', nested(32)), add('inventory[0].x', nested(31)));
  const result = apply([...invalid, add('inventory', nested(31))]);
  assert.equal(result.skipped, invalid.length);
  assert.deepEqual(result.values.inventory, [...baseline.inventory, nested(31)]);
  assert.deepEqual(apply([set('inventory' + '[0]'.repeat(31), 1)], nested(31)).applied, 1);
  assert.throws(() => apply([set('inventory' + '[0]'.repeat(32), 1)], nested(32)), /INVALID_OUTPUT/);
});

test('requires a complete, valid baseline without falling back to default values', () => {
  for (const data of [null, {}, {...baseline, gold: null}, {...baseline, surplus: true}]) {
    assert.throws(() => applyOperations('[]', fields, data), /INVALID_BASELINE/);
  }
});
