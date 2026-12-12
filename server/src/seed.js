/* Fills the database with sample items for local development. Run: npm run seed */
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { Item } = require('./models/Item');
const { generateEditKey, hashEditKey } = require('./utils/editKey');

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

const samples = [
  { type: 'lost', title: 'Black HP laptop charger', category: 'electronics', location: 'Library, 2nd floor reading hall', date: daysAgo(1), description: '65W charger with a small sticker on the brick.' },
  { type: 'found', title: 'Student ID card (CSE dept)', category: 'id-cards', location: 'Canteen near the main block', date: daysAgo(0), description: 'Found on table 4. Handed over to the canteen counter.' },
  { type: 'lost', title: 'Blue Milton water bottle', category: 'accessories', location: 'Basketball court', date: daysAgo(3) },
  { type: 'found', title: 'Bunch of 3 keys with red keychain', category: 'keys', location: 'Parking lot B', date: daysAgo(2), description: 'One key looks like a bike key.' },
  { type: 'lost', title: 'Data Structures textbook (Cormen)', category: 'books', location: 'Lecture hall 204', date: daysAgo(5), description: 'Name written on the first page.' },
  { type: 'found', title: 'Grey hoodie, size M', category: 'clothing', location: 'Auditorium, row F', date: daysAgo(4) },
  { type: 'lost', title: 'Wireless earbuds in white case', category: 'electronics', location: 'Bus stop outside gate 2', date: daysAgo(6) },
  { type: 'found', title: 'Brown leather backpack', category: 'bags', location: 'Chemistry lab 1', date: daysAgo(7), description: 'Contains a lab coat and a calculator.' },
];

async function seed() {
  if (env.nodeEnv === 'production' && process.env.SEED_CONFIRM !== 'wipe') {
    throw new Error('Refusing to seed: this deletes all items. Set SEED_CONFIRM=wipe to seed a production database.');
  }
  await connectDB(env.mongoUri);
  await Item.deleteMany({});
  const docs = samples.map((s, i) => ({
    ...s,
    contactName: i % 2 ? 'Priya S' : 'Arjun K',
    contactEmail: i % 2 ? 'priya.s@example.edu' : 'arjun.k@example.edu',
    editKeyHash: hashEditKey(generateEditKey()),
  }));
  docs[7].status = 'resolved';
  docs[7].resolvedAt = new Date();
  await Item.insertMany(docs);
  console.log(`Seeded ${docs.length} items.`);
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
