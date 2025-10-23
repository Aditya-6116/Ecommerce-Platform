const { MongoClient } = require('mongodb');
require('dotenv').config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME;

let db;

const connectDB = async () => {
  try {
    const client = await MongoClient.connect(uri, { 
      useUnifiedTopology: true 
    });
    db = client.db(dbName);
    console.log('✅ Connected to MongoDB');
    
    // Create index on userID
    await db.collection('users').createIndex(
      { userID: 1 }, 
      { unique: true }
    );
    
    return db;
  } catch (err) {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  }
};

const getDB = () => {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
};

module.exports = { connectDB, getDB };