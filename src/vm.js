'use strict';

const { decode } = require('./isa');

const wordBytes = 4;
const byteBits = 8;
const wordBits = wordBytes * byteBits;
const byteMask = 2 ** byteBits - 1;
const registerCount = 8;

class Memory {
  constructor(image) {
    this.words = new Map();
    for (let offset = 0; offset < image.length; offset += wordBytes) {
      const length = Math.min(wordBytes, image.length - offset);
      this.words.set(offset / wordBytes, image.readUIntLE(offset, length));
    }
  }

  read(address) {
    return this.words.get(address) ?? 0;
  }

  write(address, value) {
    this.words.set(address, value >>> 0);
  }

  byteAt(offset) {
    const word = this.read(Math.floor(offset / wordBytes));
    return (word >>> ((offset % wordBytes) * byteBits)) & byteMask;
  }

  *dump(first, last) {
    yield '{\n';
    for (let address = first; address <= last; address++) {
      const key = JSON.stringify(String(address));
      const comma = address === last ? '' : ',';
      yield `  ${key}: ${this.read(address)}${comma}\n`;
    }
    yield '}\n';
  }
}

function rotateRight(value, count) {
  const shift = count % wordBits;
  const carry = (wordBits - shift) % wordBits;
  return ((value >>> shift) | (value << carry)) >>> 0;
}

function executeCommand({ op, args }, registers, memory) {
  const [b, c, d] = args;
  switch (op.name) {
    case 'LOADI':
      registers[b] = c;
      break;
    case 'LOAD':
      registers[b] = memory.read(registers[c] + d);
      break;
    case 'STORE':
      memory.write(registers[d] + b, registers[c]);
      break;
    case 'ROR':
      memory.write(d, rotateRight(registers[b], memory.read(c)));
      break;
    default:
      throw new Error(`Нет обработчика ${op.name}`);
  }
}

function execute(image) {
  const memory = new Memory(image);
  const registers = new Uint32Array(registerCount);
  let pc = 0;
  while (pc < image.length) {
    const command = decode(memory, pc, image.length);
    executeCommand(command, registers, memory);
    pc += command.op.size;
  }
  return memory;
}

module.exports = { Memory, execute };
