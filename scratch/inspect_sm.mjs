import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const url = `https://api.sportmonks.com/v3/football/fixtures/live?api_token=${process.env.SPORTSMONK_API_KEY}&include=participants;league;odds`;
const res = await fetch(url);
const data = await res.json();
if (data.data && data.data.length > 0) {
    console.log("Live fixture sample:");
    console.log(JSON.stringify(data.data[0], null, 2));
} else {
    console.log("No live fixtures found from Sportmonks.");
    const url2 = `https://api.sportmonks.com/v3/football/fixtures/date/${new Date().toISOString().split('T')[0]}?api_token=${process.env.SPORTSMONK_API_KEY}&include=participants;league;odds`;
    const res2 = await fetch(url2);
    const data2 = await res2.json();
    if (data2.data && data2.data.length > 0) {
        console.log("Fixture sample from today:");
        console.log(JSON.stringify(data2.data[0], null, 2));
    }
}
