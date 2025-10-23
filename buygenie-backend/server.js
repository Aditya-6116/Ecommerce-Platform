// server.js
const express = require('express');
const { MongoClient } = require('mongodb');
const cors = require('cors');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 3000;

// MongoDB connection string
const uri = 'mongodb://localhost:27017/';
const dbName = 'buygenie';
const collectionName = 'users';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB client
let db;
let usersCollection;

// Connect to MongoDB
MongoClient.connect(uri, { useUnifiedTopology: true })
  .then(client => {
    console.log('✅ Connected to MongoDB');
    db = client.db(dbName);
    usersCollection = db.collection(collectionName);
    
    // Create index on userID for faster lookups
    usersCollection.createIndex({ userID: 1 }, { unique: true });
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

// Routes

// Register new user
app.post('/api/register', async (req, res) => {
  try {
    const { userID, password } = req.body;

    // Validation
    if (!userID || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'UserID and password are required' 
      });
    }

    // Check if user already exists
    const existingUser = await usersCollection.findOne({ userID });
    if (existingUser) {
      return res.status(409).json({ 
        success: false, 
        message: 'User already exists' 
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    const result = await usersCollection.insertOne({
      userID,
      password: hashedPassword,
      createdAt: new Date()
    });

    res.status(201).json({ 
      success: true, 
      message: 'User registered successfully',
      userId: result.insertedId
    });

  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Login user
app.post('/api/login', async (req, res) => {
  try {
    const { userID, password } = req.body;

    // Validation
    if (!userID || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'UserID and password are required' 
      });
    }

    // Find user
    const user = await usersCollection.findOne({ userID });
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Update last login
    await usersCollection.updateOne(
      { userID },
      { $set: { lastLogin: new Date() } }
    );

    res.json({ 
      success: true, 
      message: 'Login successful',
      user: { userID: user.userID }
    });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Get all users (for testing - remove in production)
app.get('/api/users', async (req, res) => {
  try {
    const users = await usersCollection.find({}, { 
      projection: { password: 0 } 
    }).toArray();
    res.json({ success: true, users });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Server is running',
    database: db ? 'Connected' : 'Disconnected'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 BuyGenie server running on http://localhost:${PORT}`);
  console.log(`📊 MongoDB Database: ${dbName}`);
  console.log(`👥 Collection: ${collectionName}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n⏹️  Shutting down server...');
  if (db) {
    await db.client.close();
    console.log('✅ MongoDB connection closed');
  }
  process.exit(0);
});