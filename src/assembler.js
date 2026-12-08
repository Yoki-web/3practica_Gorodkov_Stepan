'use strict';

const { fields, operations } = require('./isa');

function cell(text) {
  const value = text.trim();
  const quoted = /^"([^"]*)"$/u.exec(value);
  return quoted ? quoted[1].trim() : value;
}

function operand(text, width, field, line) {
  const max = 2 ** width - 1;
  const value = Number(text);
  if (!/^\d+$/u.test(text) || value > max) {
    throw new Error(`Строка ${line}: поле ${field} должно быть от 0 до ${max}`);
  }
  return value;
}

function parseRow(row, line) {
  const [name, ...values] = row.split(',').map(cell);
  const op = operations.find((item) => item.name === name.toUpperCase());
  if (!op) {
    throw new Error(`Строка ${line}: неизвестная команда «${name}»`);
  }
  if (values.length !== op.widths.length) {
    throw new Error(`Строка ${line}: неверное число операндов для ${op.name}`);
  }
  const args = values.map((value, i) =>
    operand(value, op.widths[i], fields[i + 1], line));
  return { op, args };
}

function parseCsv(source) {
  const program = [];
  for (const [index, row] of source.split(/\r\n?|\n/u).entries()) {
    if (row.trim()) {
      program.push(parseRow(row, index + 1));
    }
  }
  return program;
}

function formatFields({ op, args }) {
  const values = [op.code, ...args];
  const pairs = values.map((value, i) => `${fields[i]}=${value}`);
  return `(${pairs.join(', ')})`;
}

module.exports = { parseCsv, formatFields };
