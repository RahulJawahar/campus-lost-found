const crypto = require('node:crypto');

// There are no user accounts. Instead, whoever posts an item gets a random
// "edit key" once. Only its SHA-256 hash is stored, so a database leak does not
// reveal the keys. Presenting the key later proves you posted the item.

function generateEditKey() {
  return crypto.randomBytes(16).toString('hex'); // 32 hex characters
}

function hashEditKey(key) {
  return crypto.createHash('sha256').update(String(key)).digest('hex');
}

function isValidEditKey(key, storedHash) {
  if (typeof key !== 'string' || !storedHash) return false;
  const a = Buffer.from(hashEditKey(key), 'hex');
  const b = Buffer.from(storedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { generateEditKey, hashEditKey, isValidEditKey };
