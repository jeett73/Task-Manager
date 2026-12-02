const { MongoClient } = require('mongodb');
require('dotenv').config();

/**********************************************************************************************
 *  MONGODB CONFIGURATION
 *  -----------------------------------------------------------------------------------------
 *  Reads MONGODB_URI from the .env file (or environment variable).
 *  Example .env: MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/<db>
 **********************************************************************************************/
const MONGODB_URI = process.env.MONGODB_URI || 'PLACEHOLDER_MONGODB_URI';
const DB_NAME = process.env.DB_NAME || 'task_manager';
const COLLECTION_NAME = 'task_data';
const DOC_ID = 'appData';

let client = null;
let db = null;

// Connect to MongoDB (cached across serverless invocations)
async function connect() {
    if (db) return db;
    if (!MONGODB_URI || MONGODB_URI === 'PLACEHOLDER_MONGODB_URI') {
        throw new Error(
            'MongoDB is not configured. Replace the placeholder MONGODB_URI in api/data.js ' +
            'with your real MongoDB connection string, or set the MONGODB_URI environment variable.'
        );
    }
    client = new MongoClient(MONGODB_URI, {
        tls: true,
        serverSelectionTimeoutMS: 30000,
        connectTimeoutMS: 30000,
        socketTimeoutMS: 45000
    });
    await client.connect();
    db = client.db(DB_NAME);
    return db;
}

module.exports = async (req, res) => {
  const method = req.method;

  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle OPTIONS preflight
  if (method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    if (method === 'GET') {
      const database = await connect();
      const doc = await database.collection(COLLECTION_NAME).findOne({ _id: DOC_ID });

      let data = {};
      if (doc) {
        const { _id, ...rest } = doc;
        data = rest;
      }

      res.setHeader('Content-Type', 'application/json');
      res.status(200).json(data);
      return;
    }

    if (method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const data = JSON.parse(body);
          // Never persist the frontend's _id if one sneaks in
          const { _id, ...cleanData } = data;
          const database = await connect();
          await database.collection(COLLECTION_NAME).updateOne(
            { _id: DOC_ID },
            { $set: cleanData },
            { upsert: true }
          );
          res.status(200).json({ success: true });
        } catch (error) {
          res.status(400).json({ success: false, error: error.message });
        }
      });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};