'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseCsv } = require('../src/assembler');
const { decode, encode } = require('../src/isa');
const { Memory, execute } = require('../src/vm');

function run(source) {
  return execute(Buffer.concat(parseCsv(source).map(encode)));
}

function example(name) {
  return run(readFileSync(join(__dirname, '..', 'examples', name), 'utf8'));
}

test('декодирование четырёх образцов из спецификации', () => {
  const rows = [
    ['ad9f020000', 'LOADI', [5, 671]], ['9cf71700', 'LOAD', [4, 7, 766]],
    ['96478000', 'STORE', [572, 0, 2]], ['5f711205', 'ROR', [2, 625, 162]],
  ];
  for (const [hex, name, args] of rows) {
    const image = Buffer.from(hex, 'hex');
    const command = decode(new Memory(image), 0, image.length);
    assert.equal(command.op.name, name);
    assert.deepEqual(command.args, args);
  }
});

test('копирование массива в память с другим базовым адресом', () => {
  const memory = example('copy.csv');
  const values = [11, 22, 33, 44];
  for (const [index, value] of values.entries()) {
    assert.equal(memory.read(100 + index), value);
    assert.equal(memory.read(110 + index), value);
  }
  assert.equal(memory.read(109), 0);
  assert.equal(memory.read(114), 0);
});

test('команды и данные используют одни и те же слова', () => {
  const memory = new Memory(Buffer.from([1, 2, 3, 4, 5]));
  assert.equal(memory.read(0), 0x04030201);
  assert.equal(memory.read(1), 5);
  memory.write(0, 0x12345678);
  assert.equal(memory.byteAt(0), 0x78);
  assert.equal(memory.byteAt(3), 0x12);
  const result = run('LOADI,0,0\nLOAD,1,0,0\nSTORE,80,1,0');
  assert.equal(result.read(80), 13);
});

test('25-битная константа и 14-битное смещение', () => {
  const result = run('LOADI,0,33554431\nSTORE,16383,0,0\nLOAD,1,0,16383\n' +
    'STORE,100,1,2');
  assert.equal(result.read(33554431 + 16383), 33554431);
  assert.equal(result.read(100), 33554431);
});

test('пустая память и дамп из одной ячейки', () => {
  const memory = run('');
  assert.deepEqual(JSON.parse([...memory.dump(12, 12)].join('')), { 12: 0 });
});

test('неизвестный код и обрыв каждой команды', () => {
  assert.throws(() => execute(Buffer.from([0])), /Байт 0: неизвестный код/u);
  for (const hex of ['ad9f0200', '9cf717', '964780', '5f7112']) {
    const short = Buffer.from('ad9f020000' + hex, 'hex');
    assert.throws(() => execute(short), /Байт 5: неполная команда/u);
  }
});

test('переход младшего бита в старший и повторный сдвиг', () => {
  const memory = example('rotate.csv');
  assert.equal(memory.read(100), 0x80000000);
  assert.equal(memory.read(101), 0x40000000);
  assert.equal(memory.read(110), 1);
});

test('сдвиг на 0, 31, 32 и более разрядности слова', () => {
  const cases = [[0, 1], [31, 2], [32, 1], [33, 0x80000000], [64, 1]];
  for (const [count, expected] of cases) {
    const source = `LOADI,0,1\nLOADI,1,${count}\nLOADI,2,110\n` +
      'STORE,0,1,2\nROR,0,110,100';
    assert.equal(run(source).read(100), expected);
  }
});

test('адрес счётчика сдвига совпадает с адресом результата', () => {
  const source = 'LOADI,0,3\nLOADI,1,1\nLOADI,2,110\nSTORE,0,1,2\n' +
    'ROR,0,110,110';
  assert.equal(run(source).read(110), 0x80000001);
});
