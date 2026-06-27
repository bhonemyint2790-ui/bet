const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const syncService = require('../server/services/sync-service.cjs');

// Monkey patch syncAll to ignore league_id foreign key constraint issues
const originalSyncAll = syncService.syncAll;

syncService.syncAll = async function() {
  const today = new Date().toISOString().split('T')[0];
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  console.log(`Starting Multi-Source Sync (FORCE-FIXED): ${today} to ${nextWeek}`);

  const [sm, af, sd, oa] = await Promise.all([
    this.fetchSportmonks(today, nextWeek),
    this.fetchApiFootball(today, nextWeek),
    this.fetchSportsData(today),
    this.fetchOddsApi()
  ]);

  const merged = new Map();
  const allRaw = [...sm, ...af, ...sd];
  for (const f of allRaw) {
    const key = this.getMatchKey(f.home_team, f.away_team, f.starting_at);
    if (!merged.has(key)) {
      merged.set(key, { ...f, sources: [f.source] });
    } else {
      const existing = merged.get(key);
      if (f.source === 'sportmonks' || (f.source === 'api-football' && existing.source === 'sportsdata')) {
        merged.set(key, { ...existing, ...f, sources: [...existing.sources, f.source] });
      } else {
        existing.sources.push(f.source);
      }
    }
  }

  for (const o of oa) {
    const key = this.getMatchKey(o.home_team, o.away_team, o.date);
    if (merged.has(key)) {
      const match = merged.get(key);
      if (o.odds['1'] && o.odds['X'] && o.odds['2']) {
        match.raw_odds = o.odds;
      }
    }
  }

  const finalFixtures = Array.from(merged.values()).map(f => {
    let o1 = f.raw_odds?.['1'] || 2.0;
    let oX = f.raw_odds?.['X'] || 3.0;
    let o2 = f.raw_odds?.['2'] || 2.0;
    const { odds_1, odds_x, odds_2 } = this.applyMargin(o1, oX, o2, 3);

    return {
      id: parseInt(f.external_id) || Math.abs(this.getMatchKey(f.home_team, f.away_team, f.starting_at).split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0)),
      sport: 'football',
      // SET TO NULL OR A VALID ID TO BYPASS FK
      league_id: null, 
      league_name: f.league_name || 'Other',
      league_flag: f.league_flag || '',
      home_team: f.home_team,
      away_team: f.away_team,
      home_logo: f.home_logo || '',
      away_logo: f.away_logo || '',
      score_h: f.score_h || 0,
      score_a: f.score_a || 0,
      status: f.status,
      starting_at: f.starting_at,
      odds_1,
      odds_x,
      odds_2,
      odds_over: 1.90,
      odds_under: 1.90,
      source: f.sources.join(',')
    };
  });

  console.log(`Upserting ${finalFixtures.length} merged fixtures...`);
  const { error } = await this.supabase.from('fixtures').upsert(finalFixtures, { onConflict: 'id' });
  if (error) throw error;
  return finalFixtures.length;
}

async function run() {
  try {
    const count = await syncService.syncAll();
    console.log("Success! Total fixtures synced:", count);
  } catch (err) {
    console.error("Sync failed:", err);
  }
}

run();
