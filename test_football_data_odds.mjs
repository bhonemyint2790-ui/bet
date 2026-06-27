import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const url = `https://api.football-data.org/v4/matches?dateFrom=2026-05-06&dateTo=2026-05-06`;
const res = await fetch(url, { headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY } });
const data = await res.json();
console.log(JSON.stringify(data.matches?.[0] || data, null, 2));
