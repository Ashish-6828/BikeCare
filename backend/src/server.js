import { env } from './config/env.js';
import app from './app.js';
import { connectDatabase } from './config/database.js';

async function startServer() {
  try {
    await connectDatabase();
    console.log(`MongoDB connected: ${env.mongodbUri}`);

    app.listen(env.port, () => {
      console.log(`MotoDesk Pro API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message || err);
    console.error(`Ensure MongoDB service is running and MONGODB_URI (${env.mongodbUri}) is reachable.`);
    process.exit(1);
  }
}

startServer();
