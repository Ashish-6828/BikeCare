import mongoose from 'mongoose';
import { env } from './env.js';

let supportsTransactions = null;

// Global transform: expose `id` alongside `_id` and omit `__v`
mongoose.plugin((schema) => {
  const transform = (_doc, ret) => {
    if (ret._id !== undefined && ret.id === undefined) {
      ret.id = String(ret._id);
    }
    delete ret.__v;
    return ret;
  };
  schema.set('toJSON', { virtuals: true, transform });
  schema.set('toObject', { virtuals: true, transform });
});

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  await mongoose.connect(env.mongodbUri, {
    dbName: 'motodesk_pro',
    serverSelectionTimeoutMS: 15000,
  });

  if (
    env.mongodbUri.includes('mongodb+srv://') ||
    env.mongodbUri.includes('replicaSet=')
  ) {
    supportsTransactions = true;
  } else {
    try {
      const admin = mongoose.connection.db.admin();
      const hello = await admin.command({ hello: 1 });
      supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
    } catch {
      supportsTransactions = false;
    }
  }

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function runInTransaction(work) {
  if (supportsTransactions) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }
  // Standalone MongoDB fallback (executes directly without multi-doc session)
  return work(null);
}

export function sessionOpts(session) {
  return session ? { session } : {};
}

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export default mongoose;
