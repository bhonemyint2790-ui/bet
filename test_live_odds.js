const fetch = require('node-fetch');

async function test() {
  const apiKey = "391bceb974d32d8bb77a998f56ac4e0c";
  const response = await fetch('https://v3.football.api-sports.io/odds/live', {
    headers: { 'x-apisports-key': apiKey }
  });
  const data = await response.json();
  console.log(JSON.stringify(data).substring(0, 500));
}

test();
