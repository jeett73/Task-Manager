const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');
const PUBLIC_DIR = __dirname;

// CORS headers applied to ALL responses
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true'
};

// Helper: read JSON data file
function readData() {
    try {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(raw);
    } catch (e) {
        return {};
    }
}

// Helper: write JSON data file
function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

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

    // API: Get all data
    if (pathname === '/api/data' && req.method === 'GET') {
        sendJson(res, 200, readData());
        return;
    }

    // API: Save all data
    if (pathname === '/api/data' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                writeData(data);
                sendJson(res, 200, { success: true });
            } catch (e) {
                sendJson(res, 400, { success: false, error: e.message });
            }
        });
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
    console.log('Data file: ' + DATA_FILE);
    console.log('Access from other devices: http://<your-ip>:' + PORT);
});