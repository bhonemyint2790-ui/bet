import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const today = new Date().toISOString().split('T')[0];
const url = `https://api.sportmonks.com/v3/football/fixtures/date/${today}?api_token=${process.env.SPORTSMONK_API_KEY_2}&include=participants;league`;
const res = await fetch(url);
const data = await res.json();
console.log(data.data ? data.data.length : data);
