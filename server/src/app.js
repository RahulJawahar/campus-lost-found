const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');
const env = require('./config/env');
const itemRoutes = require('./routes/itemRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const ApiError = require('./utils/ApiError');

// Builds the Express app without starting it, so tests can use it directly.
// Options override config values (tests use this to switch on rate limiting).
function createApp({ writeRateLimit = env.writeRateLimit } = {}) {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin, exposedHeaders: ['Location'] }));
  app.use(express.json({ limit: '10kb' }));
  if (env.nodeEnv !== 'test') app.use(morgan('dev'));

  if (writeRateLimit > 0) {
    // Limits only writes (POST/PATCH/DELETE): stops spam posting and edit-key guessing,
    // while browsing stays unlimited.
    app.use(
      '/api/items',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: writeRateLimit,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        skip: (req) => req.method === 'GET',
        handler: (_req, _res, next) => next(ApiError.tooManyRequests()),
      }),
    );
  }

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/items', itemRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
