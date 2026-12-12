const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server-core');

let mongod;

// Start a fresh in-memory MongoDB for a test file.
async function startDB() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}

// Empty every collection between tests so tests do not affect each other.
async function clearDB() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

async function stopDB() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

// A valid request body; override fields per test.
const validItem = (overrides = {}) => ({
  type: 'lost',
  title: 'Black HP laptop charger',
  description: '65W charger with a sticker',
  category: 'electronics',
  location: 'Library, 2nd floor',
  date: daysAgo(1),
  contactName: 'Test Student',
  contactEmail: 'student@example.edu',
  ...overrides,
});

module.exports = { startDB, clearDB, stopDB, validItem, daysAgo };
