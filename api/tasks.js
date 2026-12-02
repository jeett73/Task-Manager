const { MongoClient } = require('mongodb');
require('dotenv').config();

/**********************************************************************************************
 *  MONGODB CONFIGURATION
 *  -----------------------------------------------------------------------------------------
 *  Reads MONGODB_URI from the .env file (or environment variable).
 **********************************************************************************************/
const MONGODB_URI = process.env.MONGODB_URI || 'PLACEHOLDER_MONGODB_URI';
const DB_NAME = process.env.DB_NAME || 'task_manager';
const COLLECTION_NAME = 'task_data';
const DOC_ID = 'appData';

let client = null;
let db = null;

async function connect() {
    if (db) return db;
    if (!MONGODB_URI || MONGODB_URI === 'PLACEHOLDER_MONGODB_URI') {
        throw new Error(
            'MongoDB is not configured. Set MONGODB_URI in .env or environment variable.'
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
    const url = new URL(req.url, 'http://localhost:3000');
    const pathname = url.pathname;
    const taskId = pathname.split('/').pop(); // /api/tasks/:id

    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    try {
        // GET /api/tasks — list all tasks
        if (method === 'GET' && pathname === '/api/tasks') {
            const database = await connect();
            const doc = await database.collection(COLLECTION_NAME).findOne({ _id: DOC_ID });
            const tasks = doc && doc.tasks ? doc.tasks : [];
            res.setHeader('Content-Type', 'application/json');
            res.status(200).json({ tasks });
            return;
        }

        // POST /api/tasks — add a new task
        if (method === 'POST' && pathname === '/api/tasks') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
                try {
                    const newTask = JSON.parse(body);
                    if (!newTask || !newTask.id || !newTask.name) {
                        res.status(400).json({ success: false, error: 'Task must have id and name' });
                        return;
                    }
                    const database = await connect();
                    const doc = await database.collection(COLLECTION_NAME).findOne({ _id: DOC_ID });
                    if (!doc) {
                        await database.collection(COLLECTION_NAME).insertOne({
                            _id: DOC_ID,
                            tasks: [newTask]
                        });
                    } else {
                        const tasks = doc.tasks || [];
                        tasks.push(newTask);
                        await database.collection(COLLECTION_NAME).updateOne(
                            { _id: DOC_ID },
                            { $set: { tasks } }
                        );
                    }
                    res.status(200).json({ success: true });
                } catch (error) {
                    res.status(400).json({ success: false, error: error.message });
                }
            });
            return;
        }

        // DELETE /api/tasks/:id — delete a task by id
        if (method === 'DELETE' && taskId && taskId !== 'tasks') {
            const database = await connect();
            const doc = await database.collection(COLLECTION_NAME).findOne({ _id: DOC_ID });
            if (!doc) {
                res.status(404).json({ success: false, error: 'No data found' });
                return;
            }
            const tasks = (doc.tasks || []).filter(function(t) { return t.id !== taskId; });
            await database.collection(COLLECTION_NAME).updateOne(
                { _id: DOC_ID },
                { $set: { tasks } }
            );
            res.status(200).json({ success: true });
            return;
        }

        res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};