import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const url = `https://api.the-odds-api.com/v4/sports/soccer_epl/odds/?apiKey=${process.env.THE_ODDS_API_KEY}&regions=eu&markets=h2h,totals&oddsFormat=decimal`;
const res = await fetch(url);
const data = await res.json();
console.log(Array.isArray(data) ? data.length : data);
