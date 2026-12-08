'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseCsv, formatFields } = require('../src/assembler');

const source = readFileSync(join(__dirname, '../examples/spec.csv'), 'utf8');
const expectedFields = [
  '(A=13, B=5, C=671)',
  '(A=28, B=4, C=7, D=766)',
  '(A=22, B=572, C=0, D=2)',
  '(A=31, B=2, C=625, D=162)',
];

test('поля четырёх команд из методички', () => {
  assert.deepEqual(parseCsv(source).map(formatFields), expectedFields);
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
