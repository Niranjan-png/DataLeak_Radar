import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) {
    return;
  }
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    logger.info({ dbName: mongoose.connection.name }, 'Connected to MongoDB');
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB connection disconnected');
  });

  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error');
  });
}

/**
 * Connects Mongoose to MongoDB Atlas or local MongoDB.
 * @param {string} [uri]
 */
export async function connectDatabase(uri = env.MONGODB_URI) {
  mongoose.set('strictQuery', true);
  registerConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  return mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 20,
    minPoolSize: 2,
    autoIndex: env.NODE_ENV !== 'production',
  });
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function getDatabaseHealth() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { status: 'down' };
  }

  const start = Date.now();
  try {
    await mongoose.connection.db.admin().ping();
    return {
      status: 'up',
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    logger.error({ err }, 'MongoDB health check failed');
    return { status: 'down' };
  }
}
