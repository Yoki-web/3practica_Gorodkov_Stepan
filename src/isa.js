'use strict';

const fields = ['A', 'B', 'C', 'D'];
const operations = [
  { name: 'LOADI', code: 13, size: 5, widths: [3, 25] },
  { name: 'LOAD', code: 28, size: 4, widths: [3, 3, 14] },
  { name: 'STORE', code: 22, size: 4, widths: [14, 3, 3] },
  { name: 'ROR', code: 31, size: 4, widths: [3, 11, 11] },
];

module.exports = { fields, operations };
