import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';

let mongoServer = null;

export async function startTestMongo() {
  const externalUri = process.env.TEST_MONGODB_URI;
  if (externalUri) {
    await connectDatabase(externalUri);
    return;
  }

  const downloadDir =
    process.env.MONGOMS_DOWNLOAD_DIR ??
    path.resolve(process.cwd(), '../../.cache/mongodb-binaries');

  mongoServer = await MongoMemoryServer.create({
    binary: {
      version: '7.0.24',
      downloadDir,
    },
  });
  await connectDatabase(mongoServer.getUri());
}

export async function clearTestMongo() {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
}

export async function stopTestMongo() {
  await disconnectDatabase();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}
