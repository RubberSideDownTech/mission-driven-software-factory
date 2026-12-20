const { execFileSync } = require('node:child_process');
const { join } = require('node:path');

let pack;
module.exports = function catalogPack() {
  return pack ??= execFileSync('bash', [join(__dirname, 'refresh-catalog.sh')]);
};
