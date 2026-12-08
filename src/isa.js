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

module.exports = { fields, operations, encode };
