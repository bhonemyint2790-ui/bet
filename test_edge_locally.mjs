import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const apiKey = process.env.API_FOOTBALL_KEY;
const now = new Date();
const todayStr = now.toISOString().split("T")[0];

const oddsByFixtureId = new Map();
const oddsRes = await fetch(
  `https://v3.football.api-sports.io/odds?date=${todayStr}&bookmaker=8&page=1`,
  { headers: { "x-apisports-key": apiKey } }
);
const oddsData = await oddsRes.json();
for (const item of oddsData.response) {
  const fixId = item.fixture?.id;
  const bets = item.bookmakers?.[0]?.bets || [];
  const matchWinner = bets.find(b => b.id === 1)?.values || [];
  const odds1 = matchWinner.find(v => v.value === "Home")?.odd;
  const oddsX = matchWinner.find((v) => v.value === "Draw")?.odd;
  const odds2 = matchWinner.find((v) => v.value === "Away")?.odd;

  if (fixId && odds1) {
    oddsByFixtureId.set(fixId, {
      odds_1: parseFloat(odds1),
      odds_x: parseFloat(oddsX),
      odds_2: parseFloat(odds2)
    });
  }
}

const allFixtures = new Map();
const datesToFetch = [todayStr];

for (const dateStr of datesToFetch) {
  const res = await fetch(
    `https://v3.football.api-sports.io/fixtures?date=${dateStr}`,
    { headers: { "x-apisports-key": apiKey } }
  );
  const data = await res.json();
  const results = data.response || [];

  for (const f of results) {
    const fixtureId = f.fixture.id;
    const realOdds = oddsByFixtureId.get(fixtureId) || null;
    allFixtures.set(fixtureId, {
      id: fixtureId,
      sport: "football",
      league_id: f.league.id,
      home_team: f.teams.home.name,
      away_team: f.teams.away.name,
      league_name: f.league.name,
      league_flag: f.league.logo || null,
      starting_at: f.fixture.date,
      status: "upcoming",
      tier: 3,
      priority_score: 30,
      odds_1: realOdds ? realOdds.odds_1 : null,
      odds_x: realOdds ? realOdds.odds_x : null,
      odds_2: realOdds ? realOdds.odds_2 : null
    });
  }
}

const uniqueLeagues = new Map();
for (const [_, f] of allFixtures) {
  if (f.league_id && f.league_name && !uniqueLeagues.has(f.league_id)) {
    uniqueLeagues.set(f.league_id, {
      id: f.league_id,
      name: f.league_name,
      logo: f.league_flag || null
    });
  }
}

if (uniqueLeagues.size > 0) {
  const leaguesArray = Array.from(uniqueLeagues.values());
  const { error } = await supabase.from("leagues").upsert(leaguesArray, { onConflict: "id" });
  if (error) console.error("League upsert error:", error);
  else console.log("Leagues upserted");
}

const fixturesArray = Array.from(allFixtures.values()).filter(f => f.home_team && f.away_team && f.id);
const batch = fixturesArray.slice(0, 10);
const { error } = await supabase.from("fixtures").upsert(batch, { onConflict: "id" });
if (error) console.error("Fixture upsert error:", error);
else console.log("Fixtures upserted");
