'use strict';

const {
  closeSync, openSync, readFileSync, renameSync, rmSync, statSync,
  writeFileSync,
} = require('node:fs');
const { randomUUID } = require('node:crypto');
const { parseArgs } = require('node:util');
const { parseCsv } = require('./assembler');
const { encode } = require('./isa');
const { execute } = require('./vm');

const asmUsage = 'asm <source.csv> <program.bin> [--test]';
const asmPaths = 2;
const runUsage = 'run <program.bin> <dump.json> <first> <last>';
const runArguments = 4;

function saveResult(input, output, chunks) {
  const target = statSync(output, { bigint: true, throwIfNoEntry: false });
  if (target) {
    const source = statSync(input, { bigint: true });
    if (source.dev === target.dev && source.ino === target.ino) {
      throw new Error('Укажите разные входной и выходной файлы');
    }
  }
  const temp = `${output}.${randomUUID()}.tmp`;
  const file = openSync(temp, 'wx');
  try {
    try {
      for (const chunk of chunks) {
        writeFileSync(file, chunk);
      }
    } finally {
      closeSync(file);
    }
    renameSync(temp, output);
  } finally {
    rmSync(temp, { force: true });
  }
}

function hexLine(bytes) {
  return Array.from(bytes, (byte) =>
    '0x' + byte.toString(16).toUpperCase().padStart(2, '0')).join(', ');
}

function assemble(args) {
  const { positionals, values } = parseArgs({
    args,
    options: { test: { type: 'boolean' } },
    allowPositionals: true,
  });
  if (positionals.length !== asmPaths) {
    throw new Error(asmUsage);
  }
  const [input, output] = positionals;
  const commands = parseCsv(readFileSync(input, 'utf8')).map(encode);
  saveResult(input, output, commands);
  if (values.test) {
    for (const bytes of commands) {
      console.log(hexLine(bytes));
    }
  }
  const size = commands.reduce((total, bytes) => total + bytes.length, 0);
  console.log(`Размер файла: ${size} байт`);
}

function address(text) {
  const value = Number(text);
  if (!/^\d+$/u.test(text) || !Number.isSafeInteger(value)) {
    throw new Error(`Некорректный адрес: ${text}`);
  }
  return value;
}

function interpret(args) {
  if (args.length !== runArguments) {
    throw new Error(runUsage);
  }
  const [input, output, start, end] = args;
  const first = address(start);
  const last = address(end);
  if (first > last) {
    throw new Error('Начало диапазона больше конца');
  }
  const memory = execute(readFileSync(input));
  saveResult(input, output, memory.dump(first, last));
  console.log(`Дамп памяти ${first}–${last}: ${output}`);
}

function main([mode, ...args]) {
  switch (mode) {
    case 'asm':
      return assemble(args);
    case 'run':
      return interpret(args);
    default:
      throw new Error(asmUsage + '\n' + runUsage);
  }
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`Ошибка: ${error.message}`);
  process.exitCode = 1;
}
