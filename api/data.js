const fs = require('fs');
const path = require('path');

module.exports = async (req, res) => {
  const method = req.method;
  const dataFile = path.join(process.cwd(), 'data.json');
  
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  // Handle OPTIONS preflight
  if (method === 'OPTIONS') {
    res.status(200).end();
    return;
  }
  
  if (method === 'GET') {
    try {
      const data = fs.readFileSync(dataFile, 'utf8');
      res.setHeader('Content-Type', 'application/json');
      res.status(200).json(JSON.parse(data));
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
    return;
  }
  
  if (method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const data = JSON.parse(body);
        fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf8');
        res.status(200).json({ success: true });
      } catch (error) {
        res.status(400).json({ success: false, error: error.message });
      }
    });
    return;
  }
  
  res.status(405).json({ error: 'Method not allowed' });
};