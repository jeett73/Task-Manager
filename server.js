const http = require('http');
const path = require('path');
const { getData, saveData, getTasks, addTask, deleteTask, close } = require('./db');

const PORT = 3000;
const PUBLIC_DIR = __dirname;

// CORS headers applied to ALL responses
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true'
};

// Helper: send JSON response
function sendJson(res, status, obj) {
    res.writeHead(status, {
        'Content-Type': 'application/json',
        ...corsHeaders
    });
    res.end(JSON.stringify(obj));
}

// Helper: serve static file with CORS headers
function serveFile(res, filePath, contentType) {
    const fs = require('fs');
    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.writeHead(404, {
                    'Content-Type': 'text/html',
                    ...corsHeaders
                });
                res.end('<h1>404 Not Found</h1>');
            } else {
                res.writeHead(500, {
                    'Content-Type': 'text/plain',
                    ...corsHeaders
                });
                res.end('Server Error: ' + err.code);
            }
        } else {
            res.writeHead(200, {
                'Content-Type': contentType,
                ...corsHeaders
            });
            res.end(content, 'utf8');
        }
    });
}

const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json'
};

const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost:' + PORT);
    const pathname = url.pathname;

    // Handle CORS preflight requests
    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            ...corsHeaders
        });
        res.end();
        return;
    }

    // API: Get all data (from MongoDB)
    if (pathname === '/api/data' && req.method === 'GET') {
        (async () => {
            try {
                const data = await getData();
                sendJson(res, 200, data);
            } catch (e) {
                sendJson(res, 500, { success: false, error: e.message });
            }
        })();
        return;
    }

    // API: Save all data (to MongoDB)
    if (pathname === '/api/data' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', async () => {
            try {
                const data = JSON.parse(body);
                await saveData(data);
                sendJson(res, 200, { success: true });
            } catch (e) {
                sendJson(res, 400, { success: false, error: e.message });
            }
        });
        return;
    }

    // API: GET /api/tasks — list all tasks
    if (pathname === '/api/tasks' && req.method === 'GET') {
        (async () => {
            try {
                const tasks = await getTasks();
                sendJson(res, 200, { tasks });
            } catch (e) {
                sendJson(res, 500, { success: false, error: e.message });
            }
        })();
        return;
    }

    // API: POST /api/tasks — add a new task
    if (pathname === '/api/tasks' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', async () => {
            try {
                const newTask = JSON.parse(body);
                if (!newTask || !newTask.id || !newTask.name) {
                    sendJson(res, 400, { success: false, error: 'Task must have id and name' });
                    return;
                }
                await addTask(newTask);
                sendJson(res, 200, { success: true });
            } catch (e) {
                sendJson(res, 400, { success: false, error: e.message });
            }
        });
        return;
    }

    // API: DELETE /api/tasks/:id — delete a task by id
    if (pathname.startsWith('/api/tasks/') && req.method === 'DELETE') {
        const taskId = pathname.substring('/api/tasks/'.length);
        if (!taskId || taskId === 'tasks') {
            sendJson(res, 400, { success: false, error: 'Invalid task id' });
            return;
        }
        (async () => {
            try {
                await deleteTask(taskId);
                sendJson(res, 200, { success: true });
            } catch (e) {
                sendJson(res, 500, { success: false, error: e.message });
            }
        })();
        return;
    }

    // Serve static files with CORS headers
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'text/plain';
    serveFile(res, filePath, contentType);
});

server.listen(PORT, '0.0.0.0', () => {
    console.log('Task Manager server running at http://localhost:' + PORT);
    console.log('Using MongoDB for data storage (no local file / localStorage)');
    console.log('Access from other devices: http://<your-ip>:' + PORT);
});

// Graceful shutdown: close MongoDB connection
process.on('SIGINT', async () => {
    await close();
    process.exit(0);
});
process.on('SIGTERM', async () => {
    await close();
    process.exit(0);
});