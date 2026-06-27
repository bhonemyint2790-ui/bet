import dotenv from 'dotenv';
dotenv.config();
const apiKey = process.env.API_FOOTBALL_KEY;
const res = await fetch(
  `https://v3.football.api-sports.io/fixtures?id=19686622`,
  { headers: { "x-apisports-key": apiKey } }
);
const data = await res.json();
console.log(data);
