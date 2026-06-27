import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const url = `https://api.sportmonks.com/v3/football/fixtures/date/${new Date().toISOString().split('T')[0]}?api_token=${process.env.SPORTSMONK_API_KEY}&include=participants;league`;
const res = await fetch(url);
const data = await res.json();
if (data.data && data.data.length > 0) {
    data.data.slice(0, 10).forEach(f => {
        console.log(`Fixture: ${f.name}`);
        console.log(`Status short_name: ${f.status?.short_name}`);
        console.log(`Status name: ${f.status?.name}`);
        console.log('---');
    });
}
