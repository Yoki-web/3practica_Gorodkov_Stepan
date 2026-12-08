'use strict';

const {
  closeSync, openSync, readFileSync, renameSync, rmSync, statSync,
  writeFileSync,
} = require('node:fs');
const { randomUUID } = require('node:crypto');
const { parseArgs } = require('node:util');
const { parseCsv } = require('./assembler');
const { encode } = require('./isa');

const asmUsage = 'asm <source.csv> <program.bin> [--test]';
const asmPaths = 2;

function saveResult(input, output, data) {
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
      writeFileSync(file, data);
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
  const binary = Buffer.concat(commands);
  saveResult(input, output, binary);
  if (values.test) {
    for (const bytes of commands) {
      console.log(hexLine(bytes));
    }
  }
  console.log(`Размер файла: ${binary.length} байт`);
}

function main([mode, ...args]) {
  if (mode !== 'asm') {
    throw new Error(asmUsage);
  }
  assemble(args);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`Ошибка: ${error.message}`);
  process.exitCode = 1;
}
