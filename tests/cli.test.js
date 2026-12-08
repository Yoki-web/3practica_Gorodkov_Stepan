'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const {
  mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync,
} = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const root = join(__dirname, '..');
const spec = join(root, 'examples', 'spec.csv');

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'uvm-'));
  t.after(() => {
    for (const name of readdirSync(dir)) {
      unlinkSync(join(dir, name));
    }
    rmdirSync(dir);
  });
  return dir;
}

function cli(...args) {
  return spawnSync(process.execPath, [join(root, 'src', 'main.js'), ...args],
    { encoding: 'utf8', timeout: 10000, windowsHide: true });
}

test('CLI записывает 17 байт и печатает их по командам', (t) => {
  const output = join(tempDir(t), 'проверка примера.bin');
  const result = cli('asm', spec, output, '--test');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split(/\r?\n/u), [
    '0xAD, 0x9F, 0x02, 0x00, 0x00', '0x9C, 0xF7, 0x17, 0x00',
    '0x96, 0x47, 0x80, 0x00', '0x5F, 0x71, 0x12, 0x05',
    'Размер файла: 17 байт',
  ]);
  const expected = 'ad9f0200009cf71700964780005f711205';
  assert.equal(readFileSync(output).toString('hex'), expected);
});

test('ошибка в CSV сохраняет предыдущий результат', (t) => {
  const dir = tempDir(t);
  const input = join(dir, 'bad.csv');
  const output = join(dir, 'result.bin');
  writeFileSync(input, 'LOADI,0,1\nBAD');
  writeFileSync(output, 'previous');
  const result = cli('asm', input, output);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Строка 2/u);
  assert.equal(readFileSync(output, 'utf8'), 'previous');
});
