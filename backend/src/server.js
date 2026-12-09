import { env } from './config/env.js';
import app from './app.js';
import { connectDatabase } from './config/database.js';

async function startServer() {
  try {
    await connectDatabase();
    console.log('MongoDB Atlas connected (database: motodesk_pro)');

    app.listen(env.port, () => {
      console.log(`MotoDesk Pro API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message || err);
    console.error('Ensure MongoDB is running and MONGODB_URI is reachable.');
    process.exit(1);
  }
}

startServer();
