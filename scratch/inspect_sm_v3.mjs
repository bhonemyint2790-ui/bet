import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const url = `https://api.sportmonks.com/v3/football/fixtures/date/${new Date().toISOString().split('T')[0]}?api_token=${process.env.SPORTSMONK_API_KEY}&include=participants;league;state`;
const res = await fetch(url);
const data = await res.json();
if (data.data && data.data.length > 0) {
    console.log(JSON.stringify(data.data[0], null, 2).substring(0, 2000));
}
