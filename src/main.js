'use strict';

const { readFileSync } = require('node:fs');
const { parseArgs } = require('node:util');
const { parseCsv, formatFields } = require('./assembler');

const asmUsage = 'asm <source.csv> <program.bin> [--test]';
const asmPaths = 2;

function assemble(args) {
  const { positionals, values } = parseArgs({
    args,
    options: { test: { type: 'boolean' } },
    allowPositionals: true,
  });
  if (positionals.length !== asmPaths) {
    throw new Error(asmUsage);
  }
  const program = parseCsv(readFileSync(positionals[0], 'utf8'));
  if (values.test) {
    for (const command of program) {
      console.log(formatFields(command));
    }
  }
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
