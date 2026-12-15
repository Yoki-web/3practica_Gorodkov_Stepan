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

test('двоичный файл и JSON проходят через оба CLI', (t) => {
  const dir = tempDir(t);
  const binary = join(dir, 'copy.bin');
  const dump = join(dir, 'dump.json');
  const source = join(root, 'examples', 'copy.csv');
  const asm = cli('asm', source, binary);
  assert.equal(asm.status, 0, asm.stderr);
  assert.match(asm.stdout.trim(), /^Размер файла: \d+ байт$/u);
  const vm = cli('run', binary, dump, '110', '113');
  assert.equal(vm.status, 0, vm.stderr);
  assert.deepEqual(JSON.parse(readFileSync(dump, 'utf8')),
    { 110: 11, 111: 22, 112: 33, 113: 44 });
});

test('интерпретатор проверяет границы диапазона', (t) => {
  const dir = tempDir(t);
  const binary = join(dir, 'load.bin');
  const dump = join(dir, 'dump.json');
  writeFileSync(binary, Buffer.from('ad9f020000', 'hex'));
  writeFileSync(dump, 'previous');
  const cases = [
    ['2', '1', /Начало диапазона больше конца/u],
    ['-1', '4', /Некорректный адрес/u],
    ['5', 'five', /Некорректный адрес/u],
  ];
  for (const [first, last, message] of cases) {
    const result = cli('run', binary, dump, first, last);
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
    assert.equal(readFileSync(dump, 'utf8'), 'previous');
  }
});

test('неполная команда сохраняет предыдущий дамп', (t) => {
  const dir = tempDir(t);
  const binary = join(dir, 'bad.bin');
  const dump = join(dir, 'dump.json');
  writeFileSync(binary, Buffer.from([13]));
  writeFileSync(dump, 'previous');
  const result = cli('run', binary, dump, '1', '2');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /неполная команда LOADI/u);
  assert.equal(readFileSync(dump, 'utf8'), 'previous');
});

const vectors = [
  {
    file: 'vector1.csv',
    counts: Array(10).fill(1),
    expected: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  },
  {
    file: 'vector2.csv',
    counts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    expected: Array(10).fill(2147483648),
  },
  {
    file: 'vector3.csv',
    counts: [0, 32, 33, 31, 4, 8, 10, 0, 64, 24],
    expected: [
      0, 1, 2147483649, 30, 4026531855, 1, 4194305, 4095, 65535, 4294967041,
    ],
  },
];

for (const { file, counts, expected } of vectors) {
  test('два вектора и запись результата в первый: ' + file, (t) => {
    const dir = tempDir(t);
    const bin = join(dir, 'vectors.bin');
    const dump = join(dir, 'dump.json');
    const asm = cli('asm', join(root, 'examples', file), bin);
    assert.equal(asm.status, 0, asm.stderr);
    const vm = cli('run', bin, dump, '100', '119');
    assert.equal(vm.status, 0, vm.stderr);
    const result = JSON.parse(readFileSync(dump, 'utf8'));
    assert.equal(Object.keys(result).length, 20);
    for (const [i, value] of expected.entries()) {
      assert.equal(result[100 + i], value);
      assert.equal(result[110 + i], counts[i]);
    }
  });
}
