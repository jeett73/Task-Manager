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

// Default seed data (same as the original data.json defaults) so the app works out-of-the-box
// on first run when MongoDB is still empty.
const DEFAULT_DATA = {
    tasks: [
        { id: 'wakeup', name: 'Wake up by 6:30 AM', fixed: true },
        { id: 'runwalk', name: 'Run / Walk', fixed: true },
        { id: 'gym', name: 'Gym', fixed: true },
        { id: 'siesta', name: 'Siesta', fixed: true },
        { id: 'work', name: 'Fully Focus Work', fixed: true, focusHours: 10 },
        { id: 'reading', name: 'Book Reading', fixed: true },
        { id: 'sleep', name: 'Sleep / Brush', fixed: true, hasTimeInput: true }
    ]
};

let client = null;
let db = null;

// Connect to MongoDB (cached across calls for serverless / repeated use)
async function connect() {
    if (db) return db;
    if (!MONGODB_URI || MONGODB_URI === 'PLACEHOLDER_MONGODB_URI') {
        throw new Error(
            'MongoDB is not configured. Replace the placeholder MONGODB_URI in db.js ' +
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

// Get all app data from MongoDB. Seeds default data on first run if nothing exists yet.
async function getData() {
    const database = await connect();
    let doc = await database.collection(COLLECTION_NAME).findOne({ _id: DOC_ID });

    if (!doc) {
        doc = { _id: DOC_ID, ...DEFAULT_DATA };
        await database.collection(COLLECTION_NAME).insertOne(doc);
    }

    // Strip the internal _id before handing data to the frontend
    const { _id, ...rest } = doc;
    return rest;
}

// Get only the tasks array from MongoDB
async function getTasks() {
    const doc = await getData();
    return doc.tasks || [];
}

// Add a new task to the tasks array (preserves all other data)
async function addTask(newTask) {
    const database = await connect();
    const doc = await database.collection(COLLECTION_NAME).findOne({ _id: DOC_ID });

    if (!doc) {
        doc = { _id: DOC_ID, ...DEFAULT_DATA };
        await database.collection(COLLECTION_NAME).insertOne(doc);
    }

    const tasks = doc.tasks || [];
    tasks.push(newTask);

    await database.collection(COLLECTION_NAME).updateOne(
        { _id: DOC_ID },
        { $set: { tasks } }
    );
    return { success: true };
}

// Delete a task by id from the tasks array (preserves all other data)
async function deleteTask(taskId) {
    const database = await connect();
    const doc = await database.collection(COLLECTION_NAME).findOne({ _id: DOC_ID });

    if (!doc) {
        return { success: false, error: 'No data found' };
    }

    const tasks = (doc.tasks || []).filter(function(t) { return t.id !== taskId; });

    await database.collection(COLLECTION_NAME).updateOne(
        { _id: DOC_ID },
        { $set: { tasks } }
    );
    return { success: true };
}

// Save all app data to MongoDB (replaces/sets the document fields, creates if missing).
async function saveData(data) {
    const database = await connect();
    // Never persist the frontend's _id if one sneaks in
    const { _id, ...cleanData } = data;
    await database.collection(COLLECTION_NAME).updateOne(
        { _id: DOC_ID },
        { $set: cleanData },
        { upsert: true }
    );
    return { success: true };
}

// Close the MongoDB client (useful for graceful shutdown of the local server)
async function close() {
    if (client) {
        await client.close();
        client = null;
        db = null;
    }
    return Promise.resolve();
}

module.exports = { getData, saveData, getTasks, addTask, deleteTask, connect, close, MONGODB_URI };
