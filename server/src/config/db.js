const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Connects Mongoose to MongoDB.
 * If uri is "memory", an in-memory MongoDB is started first (data is lost on exit).
 */
async function connectDB(uri) {
  let target = uri;
  if (uri === 'memory') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGODB_URI=memory is for development only; its data is lost on restart');
    }
    const { MongoMemoryServer } = require('mongodb-memory-server-core');
    memoryServer = await MongoMemoryServer.create();
    target = memoryServer.getUri('campus_lost_found');
  }
  await mongoose.connect(target);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
