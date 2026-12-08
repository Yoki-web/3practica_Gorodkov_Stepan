'use strict';

const fields = ['A', 'B', 'C', 'D'];
const opcodeBits = 5;
const operations = [
  { name: 'LOADI', code: 13, size: 5, widths: [3, 25] },
  { name: 'LOAD', code: 28, size: 4, widths: [3, 3, 14] },
  { name: 'STORE', code: 22, size: 4, widths: [14, 3, 3] },
  { name: 'ROR', code: 31, size: 4, widths: [3, 11, 11] },
];

function encode({ op, args }) {
  let value = op.code;
  let shift = opcodeBits;
  for (const [i, width] of op.widths.entries()) {
    value += args[i] * 2 ** shift;
    shift += width;
  }
  const bytes = Buffer.alloc(op.size);
  bytes.writeUIntLE(value, 0, op.size);
  return bytes;
}

function decode(memory, pc, end) {
  const opcodeRange = 2 ** opcodeBits;
  const code = memory.byteAt(pc) % opcodeRange;
  const op = operations.find((item) => item.code === code);
  if (!op) {
    throw new Error(`Байт ${pc}: неизвестный код ${code}`);
  }
  if (pc + op.size > end) {
    throw new Error(`Байт ${pc}: неполная команда ${op.name}`);
  }
  const bytes = Buffer.alloc(op.size);
  for (const i of bytes.keys()) {
    bytes[i] = memory.byteAt(pc + i);
  }
  let rest = Math.floor(bytes.readUIntLE(0, op.size) / opcodeRange);
  const args = op.widths.map((width) => {
    const range = 2 ** width;
    const value = rest % range;
    rest = Math.floor(rest / range);
    return value;
  });
  return { op, args };
}

module.exports = { fields, operations, encode, decode };
