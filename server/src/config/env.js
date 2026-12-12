const fs = require('node:fs');
const path = require('node:path');

// Load server/.env if it exists (Node >= 20.12 has a built-in loader, so no dotenv needed).
const envPath = path.resolve(__dirname, '../../.env');
if (fs.existsSync(envPath) && process.env.NODE_ENV !== 'test') {
  process.loadEnvFile(envPath);
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  // "memory" starts a throwaway in-memory MongoDB (handy when MongoDB is not installed).
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campus_lost_found',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Max create/edit/resolve/delete requests per IP per 15 minutes (0 = off, the default in tests).
  writeRateLimit: Number(process.env.WRITE_RATE_LIMIT ?? (process.env.NODE_ENV === 'test' ? 0 : 100)),
};

module.exports = env;
