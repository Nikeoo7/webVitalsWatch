import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let server: MongoMemoryServer | undefined;

/** Starts a throwaway MongoDB in memory and connects Mongoose to it. */
export async function connectTestDb() {
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri(), { dbName: 'webvitals-test' });
  // Build the indexes now (for example the unique ones) so tests behave like the real database.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

/** Empties every collection but keeps the indexes. Call before each test. */
export async function clearTestDb() {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})),
  );
}

export async function disconnectTestDb() {
  await mongoose.disconnect();
  await server?.stop();
}
