const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');

async function start() {
  try {
    await connectDB(env.mongoUri);
    console.log(`MongoDB connected (${env.mongoUri === 'memory' ? 'in-memory' : 'external'})`);
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  }

  const server = createApp().listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port}`);
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return; // a second Ctrl+C while shutting down does nothing
    shuttingDown = true;
    setTimeout(() => process.exit(1), 10000).unref(); // don't hang forever on stuck connections
    await new Promise((resolve) => server.close(resolve)); // let in-flight requests finish
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
