const https = require('https');
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const apiKey = process.env.API_FOOTBALL_KEY;
const today = new Date().toISOString().split('T')[0];

const options = {
  hostname: 'v3.football.api-sports.io',
  port: 443,
  path: `/fixtures?date=${today}`,
  method: 'GET',
  headers: {
    'x-apisports-key': apiKey
  }
};

console.log("Testing API-Football with Native HTTPS...");
const req = https.request(options, (res) => {
  console.log(`Status Code: ${res.statusCode}`);
  let data = '';
  res.on('data', (d) => { data += d; });
  res.on('end', () => {
    console.log("Response Body:", data);
  });
});

req.on('error', (e) => {
  console.error("Native Request Error:", e.message);
});

req.end();
