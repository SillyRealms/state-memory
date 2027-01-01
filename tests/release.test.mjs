import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import feedback from '../components/feedback.js';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const manifest = JSON.parse(read('manifest.json'));

test('the committed QuickJS entry matches the shared helpers and the release declares just one floating component', () => {
  execFileSync(process.execPath, ['tools/build.mjs', '--check'], {cwd: fileURLToPath(root)});
  assert.equal(manifest.id, 'sillyrealms/state-memory');
  assert.equal(manifest.version, JSON.parse(read('package.json')).version);
  assert.deepEqual(manifest.runtime, {entry:'quickjs', path:'runtime/main.js', dynamicContext:true});
  assert.deepEqual(manifest.ui.slots.map(slot => slot.slot), ['floating']);
  assert.equal(manifest.ui.components.length, 1);
  assert.equal(manifest.pages, undefined);
  for (const file of Object.values(manifest.locales)) assert.ok(JSON.parse(read(file)).name);
});

test('result messages do not expose underlying errors, stack traces or user data', () => {
  for (const locale of ['zh-CN','en','ja']) {
    assert.match(feedback({code:'PARTIAL', skipped:3},locale), /3/);
    for (const code of ['constructor', 'Unexpected private data', '__proto__']) {
      assert.equal(feedback({code},locale),feedback({code:'READ_FAILED'},locale));
    }
  }
});
