const https = require('https');

// NOTE: API key should be passed via environment variable
// DO NOT hardcode API keys in source code
const apiKey = process.env.API_FOOTBALL_KEY || '';

if (!apiKey) {
  console.error('ERROR: API_FOOTBALL_KEY environment variable not set');
  process.exit(1);
}

const today = new Date().toISOString().split('T')[0];

function testApiFootball() {
  return new Promise((resolve) => {
    const options = {
      hostname: 'v3.football.api-sports.io',
      port: 443,
      path: '/status',
      method: 'GET',
      headers: { 'x-apisports-key': apiKey }
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (d) => { data += d; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.response?.account) {
             console.log("SUCCESS: This is an API-Football key.");
             resolve(true);
          } else {
             resolve(false);
          }
        } catch (e) { resolve(false); }
      });
    });
    req.on('error', () => resolve(false));
    req.end();
  });
}

async function run() {
  const isAF = await testApiFootball();
  if (!isAF) console.log("FAILURE: Key not recognized for API-Football.");
}
run();
