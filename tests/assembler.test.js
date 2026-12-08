'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseCsv } = require('../src/assembler');
const { encode } = require('../src/isa');

const source = readFileSync(join(__dirname, '../examples/spec.csv'), 'utf8');
const expectedFields = [
  [13, 5, 671], [28, 4, 7, 766], [22, 572, 0, 2], [31, 2, 625, 162],
];

test('поля четырёх команд из методички', () => {
  const values = parseCsv(source).map(({ op, args }) => [op.code, ...args]);
  assert.deepEqual(values, expectedFields);
});

test('четыре эталонные последовательности байтов', () => {
  const chunks = parseCsv(source).map(encode);
  assert.deepEqual(chunks.map((bytes) => bytes.toString('hex')), [
    'ad9f020000', '9cf71700', '96478000', '5f711205',
  ]);
  assert.equal(Buffer.concat(chunks).length, 17);
});

test('старшие биты каждого формата', () => {
  const max = [
    'LOADI,7,33554431', 'LOAD,7,7,16383',
    'STORE,16383,7,7', 'ROR,7,2047,2047',
  ];
  const chunks = parseCsv(max.join('\n')).map(encode);
  assert.deepEqual(chunks.map((bytes) => bytes.toString('hex')), [
    'edffffff01', 'fcffff01', 'f6ffff01', 'ffffff3f',
  ]);
});

test('кавычки CSV, пробелы, BOM и переносы Windows', () => {
  const text = '\uFEFF"loadi", "5", "671"\r\n\r\n';
  const [command] = parseCsv(text);
  assert.equal(command.op.name, 'LOADI');
  assert.deepEqual(command.args, [5, 671]);
});

test('пустая программа', () => {
  assert.deepEqual(parseCsv('\n  \r\n'), []);
});

test('неизвестная команда и неверное число полей', () => {
  for (const row of ['OTHER,0', 'LOADI,1', 'ROR,1,2,3,4', 'LOADI,1,2,']) {
    assert.throws(() => parseCsv('\n' + row), /Строка 2/u);
  }
});

test('границы полей, отрицательные и дробные числа', () => {
  const errors = [
    ['LOADI,8,1', 'B'], ['LOADI,0,33554432', 'C'], ['LOAD,0,8,0', 'C'],
    ['LOAD,0,0,16384', 'D'], ['STORE,16384,0,0', 'B'], ['STORE,0,0,8', 'D'],
    ['ROR,0,2048,0', 'C'], ['ROR,0,0,2048', 'D'], ['LOADI,0,-1', 'C'],
    ['LOADI,0,2.5', 'C'], ['LOADI,0,', 'C'], ['LOADI,0,"2', 'C'],
  ];
  for (const [row, field] of errors) {
    assert.throws(() => parseCsv(row), new RegExp('поле ' + field, 'u'));
  }
});
