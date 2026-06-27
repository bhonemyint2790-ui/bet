import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const API_KEY = process.env.API_FOOTBALL_KEY;
const dateParam = new Date().toISOString().split('T')[0];
const oddsRes = await fetch(`https://v3.football.api-sports.io/odds?date=${dateParam}&page=1`, {
  headers: { 'x-apisports-key': API_KEY }
});
const oddsData = await oddsRes.json();
console.log(JSON.stringify(oddsData, null, 2));
