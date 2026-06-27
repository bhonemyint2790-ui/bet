// @ts-ignore: Deno types
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LIVE_STATUSES = new Set(['LIVE', '1H', '2H', 'HT', 'ET', 'BT', 'P', 'SUSP', 'INT', 'INPLAY', 'IN_PLAY']);
const FINISHED_STATUSES = new Set(['FT', 'AET', 'PEN', 'PST', 'CANC', 'ABD', 'AWD', 'WO', 'FINISHED', 'ENDED']);

interface Fixture {
  id: string;
  league_id: number;
  league_name: string;
  league_flag: string | null;
  home_team: string;
  away_team: string;
  home_logo: string | null;
  away_logo: string | null;
  score_h: number | null;
  score_a: number | null;
  status: string;
  minute: number | null;
  starting_at: string;
  odds_1: number | null;
  odds_x: number | null;
  odds_2: number | null;
  odds_over: number | null;
  odds_under: number | null;
  odds_dc_1x?: number | null;
  odds_dc_12?: number | null;
  odds_dc_x2?: number | null;
  odds_dnb_1?: number | null;
  odds_dnb_2?: number | null;
  odds_btts_yes?: number | null;
  odds_btts_no?: number | null;
  odds_over_15?: number | null;
  odds_under_15?: number | null;
  odds_over_35?: number | null;
  odds_under_35?: number | null;
  sport: string;
  source: string;
  home_team_id?: number;
  away_team_id?: number;
  external_id?: string; // ID used by API-Football/RapidAPI
}

// ── API-Football: Fetch fixtures ─────────────────────────────────────────────
async function fetchAPIFootball(apiKeys: string[], endpoint: string): Promise<Fixture[]> {
  for (const apiKey of apiKeys) {
    if (!apiKey) continue;
    try {
      const response = await fetch(`https://v3.football.api-sports.io/${endpoint}`, {
        headers: { 'x-apisports-key': apiKey }
      });
      
      if (response.status === 401 || response.status === 403 || response.status === 429) {
        console.warn(`[API-Football] Key ended with ${apiKey.substring(0,4)} failed (status ${response.status}). Trying next...`);
        continue;
      }
      
      const data = await response.json();
      
      if (data.errors && Object.keys(data.errors).length > 0) {
        if (data.errors.token || data.errors.rateLimit || data.errors.requests) {
          console.warn(`[API-Football] Key ended with ${apiKey.substring(0,4)} failed (rate limit/token). Trying next...`);
          continue;
        }
      }

      if (!data.response) return [];

      return data.response.map((item: any) => {
        const statusShort = item.fixture.status.short;
        let status = 'upcoming';
        if (FINISHED_STATUSES.has(statusShort)) status = 'finished';
        else if (LIVE_STATUSES.has(statusShort)) status = 'live';
        
        return {
          id: String(item.fixture.id),
          league_id: item.league.id,
          league_name: item.league.name,
          league_flag: item.league.logo,
          home_team: item.teams.home.name,
          away_team: item.teams.away.name,
          home_logo: item.teams.home.logo,
          away_logo: item.teams.away.logo,
          score_h: item.goals.home ?? 0,
          score_a: item.goals.away ?? 0,
          status,
          minute: item.fixture.status.elapsed,
          starting_at: item.fixture.date,
          sport: 'football',
          source: 'api-football',
          home_team_id: item.teams.home.id,
          away_team_id: item.teams.away.id,
          external_id: String(item.fixture.id)
        };
      });
    } catch (err) {
      console.error('[API-Football] Error:', err);
    }
  }
  return [];
}

// ── API-Football: Fetch odds for specific fixture IDs ────────────────────────
async function fetchAPIFootballOdds(apiKeys: string[], fixtureData: {id: string, home: string, away: string}[]): Promise<Map<string, any>> {
  const oddsMap = new Map<string, any>();
  if (!fixtureData.length || !apiKeys.length) return oddsMap;
  
  let currentKeyIndex = 0;

  const batches: {id: string, home: string, away: string}[][] = [];
  for (let i = 0; i < fixtureData.length; i += 10) {
    batches.push(fixtureData.slice(i, i + 10));
  }
  
  const limitedBatches = batches.slice(0, 5);
  
  for (const batch of limitedBatches) {
    for (const fItem of batch) {
      let success = false;
      const fid = fItem.id;
      
      while (!success && currentKeyIndex < apiKeys.length) {
        const apiKey = apiKeys[currentKeyIndex];
        try {
          const isRapidApi = apiKey.length > 40;
          const url = isRapidApi 
            ? `https://api-football-v1.p.rapidapi.com/v3/odds?fixture=${fid}`
            : `https://v3.football.api-sports.io/odds?fixture=${fid}`;
          
          const headers = isRapidApi 
            ? { 'X-RapidAPI-Key': apiKey, 'X-RapidAPI-Host': 'api-football-v1.p.rapidapi.com' }
            : { 'x-apisports-key': apiKey };

          const response = await fetch(url, { headers });
          
          if (response.status === 401 || response.status === 403 || response.status === 429) {
            console.warn(`[API-Football] Odds request failed with status ${response.status}. Trying next key...`);
            currentKeyIndex++;
            continue;
          }

          const data = await response.json();
          if (data.errors && Object.keys(data.errors).length > 0) {
            if (data.errors.token || data.errors.rateLimit || data.errors.requests) {
              console.warn(`[API-Football] Odds request failed (rate limit/token). Trying next key...`);
              currentKeyIndex++;
              continue;
            }
          }

          success = true;

          if (data.response?.[0]) {
            const bookmakers = data.response[0].bookmakers || [];
            const bm = bookmakers.find((b: any) => b.id === 6) || bookmakers[0];
            if (bm) {
              const bets = bm.bets || [];
              const getMarket = (name: string) => bets.find((b: any) => b.name === name);
              const getVal = (market: any, label: string, teamHome?: string, teamAway?: string) => {
                if (!market?.values) return null;
                const lab = label.toLowerCase();
                const v = market.values.find((v: any) => {
                  const val = String(v.value).toLowerCase();
                  if (lab === 'home') return val === 'home' || val === '1' || val === 'home team' || (teamHome && teamsMatch(val, teamHome));
                  if (lab === 'draw') return val === 'draw' || val === 'x';
                  if (lab === 'away') return val === 'away' || val === '2' || val === 'away team' || (teamAway && teamsMatch(val, teamAway));
                  if (lab.includes('over 2.5')) return val.includes('over 2.5') || (val.includes('over') && val.includes('2.5'));
                  if (lab.includes('under 2.5')) return val.includes('under 2.5') || (val.includes('under') && val.includes('2.5'));
                  return val === lab;
                });
                return v?.odd ? parseFloat(v.odd) : null;
              };
              
              const matchWinner = getMarket('Match Winner');
              const ou25 = getMarket('Goals Over/Under');
              const dc = getMarket('Double Chance');
              const btts = getMarket('Both Teams Score');
              const dnb = getMarket('Draw No Bet');
              
              oddsMap.set(fid, {
                odds_1: getVal(matchWinner, 'Home', fItem.home, fItem.away),
                odds_x: getVal(matchWinner, 'Draw'),
                odds_2: getVal(matchWinner, 'Away', fItem.home, fItem.away),
                odds_over: getVal(ou25, 'Over 2.5'),
                odds_under: getVal(ou25, 'Under 2.5'),
                odds_over_15: getVal(ou25, 'Over 1.5'),
                odds_under_15: getVal(ou25, 'Under 1.5'),
                odds_over_35: getVal(ou25, 'Over 3.5'),
                odds_under_35: getVal(ou25, 'Under 3.5'),
                odds_dc_1x: getVal(dc, 'Home/Draw'),
                odds_dc_12: getVal(dc, 'Home/Away'),
                odds_dc_x2: getVal(dc, 'Draw/Away'),
                odds_dnb_1: getVal(dnb, 'Home', fItem.home, fItem.away),
                odds_dnb_2: getVal(dnb, 'Away', fItem.home, fItem.away),
                odds_btts_yes: getVal(btts, 'Yes'),
                odds_btts_no: getVal(btts, 'No'),
              });
            }
          }
        } catch (e) {
          success = true; // network error, just skip this fixture and prevent infinite loop
        }
      }
    }
  }
  
  return oddsMap;
}

// ── Sportmonks: Fetch fixtures by date ───────────────────────────────────────
async function fetchSportmonk(apiKeys: string[], date: string): Promise<Fixture[]> {
  for (const apiKey of apiKeys) {
    if (!apiKey) continue;
    try {
      // Include both odds.bookmaker (pre-match) and possibly inplay if available. 
      // Sportmonks free tier might not have inplay odds, but we'll try including odds.
      const url = `https://api.sportmonks.com/v3/football/fixtures/date/${date}?api_token=${apiKey}&include=league;participants;scores;odds.bookmaker;state`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.error) {
        if (data.error.code === 401 || data.error.code === 429) {
          console.warn(`[Sportmonks] Key ended with ${apiKey.substring(0,4)} failed (status ${data.error.code}). Trying next...`);
          continue;
        }
      }

      if (!data.data) return [];

      return data.data.map((item: any) => {
        const home = item.participants?.find((p: any) => p.meta?.location === 'home');
        const away = item.participants?.find((p: any) => p.meta?.location === 'away');
        const homeScore = item.scores?.find((s: any) => s.participant_id === home?.id && s.description === 'CURRENT')?.score?.goals;
        const awayScore = item.scores?.find((s: any) => s.participant_id === away?.id && s.description === 'CURRENT')?.score?.goals;
        
        const statusShort = item.state?.short_name || 'NS';
        let status = 'upcoming';
        if (FINISHED_STATUSES.has(statusShort)) status = 'finished';
        else if (LIVE_STATUSES.has(statusShort)) status = 'live';

        const mainOdds = item.odds || [];
        
        const getOdds = (marketId: number, label: string | string[], totalStr?: string) => {
          const oddObj = mainOdds.find((o: any) => {
            if (o.market_id !== marketId) return false;
            if (totalStr && String(o.total) !== String(totalStr)) return false;
            if (label) {
              const labels = Array.isArray(label) ? label : [label];
              const oLabel = (o.label || o.name || '').toLowerCase();
              if (!labels.some(l => l.toLowerCase() === oLabel)) return false;
            }
            return true;
          });
          return oddObj?.value ? parseFloat(oddObj.value) : null;
        };

        const getDcOdds = (type: '1X' | '12' | 'X2') => {
           const oddObj = mainOdds.find((o: any) => {
              if (o.market_id !== 2) return false;
              const l = (o.label || o.name || '').toLowerCase();
              if (type === '1X') return l.includes('home/draw') || l.includes('1x') || (l.includes(home?.name?.toLowerCase()) && l.includes('draw'));
              if (type === '12') return l.includes('home/away') || l.includes('12') || (l.includes(home?.name?.toLowerCase()) && l.includes(away?.name?.toLowerCase()));
              if (type === 'X2') return l.includes('draw/away') || l.includes('x2') || (l.includes('draw') && l.includes(away?.name?.toLowerCase()));
              return false;
           });
           return oddObj?.value ? parseFloat(oddObj.value) : null;
        };

        return {
          id: String(item.id + 4000000000),
          league_id: item.league_id,
          league_name: item.league?.name || 'Unknown',
          league_flag: item.league?.image_path || null,
          home_team: home?.name || 'Home',
          away_team: away?.name || 'Away',
          home_logo: home?.image_path || null,
          away_logo: away?.image_path || null,
          score_h: homeScore ?? 0,
          score_a: awayScore ?? 0,
          status,
          minute: item.minute,
          starting_at: item.starting_at,
          odds_1: getOdds(1, ['1', 'Home', 'home', home?.name, home?.short_code]),
          odds_x: getOdds(1, ['X', 'Draw', 'draw']),
          odds_2: getOdds(1, ['2', 'Away', 'away', away?.name, away?.short_code]),
          odds_over: getOdds(80, ['Over', 'over', 'Over 2.5'], '2.5'),
          odds_under: getOdds(80, ['Under', 'under', 'Under 2.5'], '2.5'),
          odds_dc_1x: getDcOdds('1X'),
          odds_dc_12: getDcOdds('12'),
          odds_dc_x2: getDcOdds('X2'),
          odds_dnb_1: getOdds(10, ['1', 'Home', 'home', home?.name]),
          odds_dnb_2: getOdds(10, ['2', 'Away', 'away', away?.name]),
          odds_btts_yes: getOdds(14, ['Yes', 'yes', 'GG', 'BTTS Yes']),
          odds_btts_no: getOdds(14, ['No', 'no', 'NG', 'BTTS No']),
          odds_over_15: getOdds(80, ['Over', 'over'], '1.5'),
          odds_under_15: getOdds(80, ['Under', 'under'], '1.5'),
          odds_over_35: getOdds(80, ['Over', 'over'], '3.5'),
          odds_under_35: getOdds(80, ['Under', 'under'], '3.5'),
          sport: 'football',
          source: 'sportmonks'
        };
      });
    } catch (err) {
      console.error('[Sportmonks] Error:', err);
    }
  }
  return [];
}

// ── The Odds API: Fetch odds ─────────────────────────────────────────────────
async function fetchTheOddsAPI(apiKeys: string[]): Promise<any[]> {
  for (const apiKey of apiKeys) {
    if (!apiKey) continue;
    try {
      const response = await fetch(`https://api.the-odds-api.com/v4/sports/soccer/odds/?apiKey=${apiKey}&regions=eu&markets=h2h,double_chance,draw_no_bet,totals,btts&oddsFormat=decimal`);
      
      if (response.status === 401 || response.status === 403 || response.status === 429) {
        console.warn(`[The Odds API] Key ended with ${apiKey.substring(0,4)} failed (status ${response.status}). Trying next...`);
        continue;
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        console.error('[The Odds API] returned non-array:', typeof data);
        continue;
      }
      return data;
    } catch (err) {
      console.error('[The Odds API] Error:', err);
    }
  }
  return [];
}

// ── Football-Data.org: Fetch fixtures ────────────────────────────────────────
async function fetchFootballDataAPI(apiKeys: string[]): Promise<Fixture[]> {
  for (const apiKey of apiKeys) {
    if (!apiKey) continue;
    try {
      const response = await fetch('http://api.football-data.org/v4/matches', {
        headers: { 'X-Auth-Token': apiKey }
      });
      if (response.status === 429 || response.status === 403) {
        console.warn(`[Football-Data] Key failed with status ${response.status}. Trying next...`);
        continue;
      }
      const data = await response.json();
      if (!data.matches) return [];
      
      return data.matches.map((match: any) => {
        let status = 'upcoming';
        if (['IN_PLAY', 'PAUSED'].includes(match.status)) status = 'live';
        else if (['FINISHED', 'AWARDED'].includes(match.status)) status = 'finished';
        
        return {
          id: String(match.id + 1000000000),
          league_id: match.competition?.id,
          league_name: match.competition?.name,
          league_flag: match.competition?.emblem,
          home_team: match.homeTeam?.shortName || match.homeTeam?.name,
          away_team: match.awayTeam?.shortName || match.awayTeam?.name,
          home_logo: match.homeTeam?.crest,
          away_logo: match.awayTeam?.crest,
          score_h: match.score?.fullTime?.home ?? 0,
          score_a: match.score?.fullTime?.away ?? 0,
          status,
          minute: null,
          starting_at: match.utcDate,
          sport: 'football',
          source: 'football-data'
        };
      });
    } catch (e) {
      console.error('[Football-Data] Error:', e);
    }
  }
  return [];
}

// ── TheSportsDB: Fetch fixtures ──────────────────────────────────────────────
async function fetchTheSportsDB(apiKeys: string[], date: string): Promise<Fixture[]> {
  for (const apiKey of apiKeys) {
    if (!apiKey) continue;
    try {
      const response = await fetch(`https://www.thesportsdb.com/api/v1/json/${apiKey}/eventsday.php?d=${date}&s=Soccer`);
      if (response.status === 429 || response.status === 401) {
        console.warn(`[TheSportsDB] Key failed with status ${response.status}. Trying next...`);
        continue;
      }
      const data = await response.json();
      if (!data.events) return [];
      
      return data.events.map((event: any) => {
        let status = 'upcoming';
        if (event.strStatus === 'Match Finished') status = 'finished';
        else if (event.strStatus === 'In Progress') status = 'live';
        
        return {
          id: String(parseInt(event.idEvent) + 2000000000),
          league_id: parseInt(event.idLeague) || Math.floor(Math.random() * 100000),
          league_name: event.strLeague,
          league_flag: event.strSquare || null,
          home_team: event.strHomeTeam,
          away_team: event.strAwayTeam,
          home_logo: event.strHomeTeamBadge,
          away_logo: event.strAwayTeamBadge,
          score_h: event.intHomeScore ? parseInt(event.intHomeScore) : 0,
          score_a: event.intAwayScore ? parseInt(event.intAwayScore) : 0,
          status,
          minute: null,
          starting_at: event.strTimestamp,
          sport: 'football',
          source: 'thesportsdb'
        };
      });
    } catch (e) {
      console.error('[TheSportsDB] Error:', e);
    }
  }
  return [];
}

// ── SportsData.io: Fetch fixtures ────────────────────────────────────────────
async function fetchSportsDataIO(apiKeys: string[], date: string): Promise<Fixture[]> {
  for (const apiKey of apiKeys) {
    if (!apiKey) continue;
    try {
      const response = await fetch(`https://api.sportsdata.io/v3/soccer/scores/json/GamesByDate/${date}?key=${apiKey}`);
      if (response.status === 401 || response.status === 403 || response.status === 429) {
        console.warn(`[SportsData.io] Key failed with status ${response.status}. Trying next...`);
        continue;
      }
      const data = await response.json();
      if (!Array.isArray(data)) return [];
      
      return data.map((game: any) => {
        let status = 'upcoming';
        if (game.Status === 'InProgress' || game.Status === 'Halftime') status = 'live';
        else if (game.Status === 'Closed' || game.Status === 'Over') status = 'finished';
        
        return {
          id: String(parseInt(game.GameId) + 3000000000),
          league_id: game.CompetitionId || Math.floor(Math.random() * 100000),
          league_name: game.CompetitionName || 'Unknown League',
          league_flag: null,
          home_team: game.HomeTeamName,
          away_team: game.AwayTeamName,
          home_logo: null,
          away_logo: null,
          score_h: game.HomeTeamScore ?? 0,
          score_a: game.AwayTeamScore ?? 0,
          status,
          minute: game.Clock,
          starting_at: game.DateTime,
          sport: 'football',
          source: 'sportsdataio'
        };
      });
    } catch (e) {
      console.error('[SportsData.io] Error:', e);
    }
  }
  return [];
}

// ── RapidAPI (API-Football): Fetch fixtures ──────────────────────────────────
async function fetchAPIFootballRapid(apiKeys: string[], endpoint: string): Promise<Fixture[]> {
  for (const apiKey of apiKeys) {
    if (!apiKey) continue;
    try {
      const response = await fetch(`https://api-football-v1.p.rapidapi.com/v3/${endpoint}`, {
        headers: { 
          'X-RapidAPI-Key': apiKey,
          'X-RapidAPI-Host': 'api-football-v1.p.rapidapi.com'
        }
      });
      
      if (response.status === 401 || response.status === 403 || response.status === 429) {
        console.warn(`[RapidAPI API-Football] Key failed (status ${response.status}). Trying next...`);
        continue;
      }
      
      const data = await response.json();
      if (!data.response) return [];

      return data.response.map((item: any) => {
        const statusShort = item.fixture.status.short;
        let status = 'upcoming';
        if (FINISHED_STATUSES.has(statusShort)) status = 'finished';
        else if (LIVE_STATUSES.has(statusShort)) status = 'live';
        
        return {
          id: String(item.fixture.id),
          league_id: item.league.id,
          league_name: item.league.name,
          league_flag: item.league.logo,
          home_team: item.teams.home.name,
          away_team: item.teams.away.name,
          home_logo: item.teams.home.logo,
          away_logo: item.teams.away.logo,
          score_h: item.goals.home ?? 0,
          score_a: item.goals.away ?? 0,
          status,
          minute: item.fixture.status.elapsed,
          starting_at: item.fixture.date,
          sport: 'football',
          source: 'api-football-rapid',
          external_id: String(item.fixture.id)
        };
      });
    } catch (err) {
      console.error('[RapidAPI API-Football] Error:', err);
    }
  }
  return [];
}

// ── Fuzzy name matcher for Odds API team names ───────────────────────────────
function normalizeTeamName(name: string): string {
  if (!name) return '';
  let n = name.toLowerCase()
    .replace(/[-.\/]/g, ' ') // replace separators with spaces
    .trim();
  
  // Remove common words at start/end
  n = n.replace(/^(fbc|fc|sc|ac|as|us|ss|cs|fk|nk|sk|bk|if|bsc|tsg|vfb|vfl|rb|sv|tsv|spvgg|ca|sd|rcd|rc|afc|clube|club|de|atletico|atletico)\s+/gi, '');
  n = n.replace(/\s+(fbc|fc|sc|ac|cf|af|united|utd|city|town|rovers|wanderers|athletic|athletico|club|clube|de|do|da|y|u20|u23|pr|sp|rj|mg|rs|sc|ba|pe|go|ce|sports|futebol|clube|club)$/gi, '');
  
  // Strip all non-alphanumeric
  return n.replace(/[^a-z0-9]/g, '').trim();
}

function teamsMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const na = normalizeTeamName(a);
  const nb = normalizeTeamName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  // Aggressive substring matching for partial names
  if (na.length >= 4 && nb.length >= 4) {
    if (na.includes(nb) || nb.includes(na)) return true;
  }
  return false;
}

function isSameDay(d1: string | Date, d2: string | Date): boolean {
  const date1 = new Date(d1);
  const date2 = new Date(d2);
  // Matches within 2 hours of each other are likely the same match
  const diff = Math.abs(date1.getTime() - date2.getTime());
  return diff < 2 * 60 * 60 * 1000; // 2 hour window
}

// ── Robust Fixture Merger ────────────────────────────────────────────────────
function mergeFixtureArrays(base: Fixture[], incoming: Fixture[]): Fixture[] {
  const merged = [...base];
  for (const item of incoming) {
    // 1. Direct ID match
    let existingIndex = merged.findIndex(f => f.id === item.id);
    
    // 2. Fuzzy match teams + date window
    if (existingIndex === -1 && item.starting_at) {
       existingIndex = merged.findIndex(f => 
         f.starting_at && 
         isSameDay(f.starting_at, item.starting_at) &&
         teamsMatch(f.home_team, item.home_team) && 
         teamsMatch(f.away_team, item.away_team)
       );
    }
    
    if (existingIndex >= 0) {
      const existing = merged[existingIndex];
      
      // Update existing with incoming data, but keep the original ID
      merged[existingIndex] = {
        ...existing,
        ...item,
        id: existing.id, 
        external_id: item.external_id || existing.external_id,
        status: (existing.status === 'live' || existing.status === 'HT' || existing.status === '1H' || existing.status === '2H') ? existing.status : item.status,
        odds_1: item.odds_1 || existing.odds_1,
        odds_x: item.odds_x || existing.odds_x,
        odds_2: item.odds_2 || existing.odds_2,
        odds_over: item.odds_over || existing.odds_over,
        odds_under: item.odds_under || existing.odds_under,
        odds_dc_1x: item.odds_dc_1x || existing.odds_dc_1x,
        odds_dc_12: item.odds_dc_12 || existing.odds_dc_12,
        odds_dc_x2: item.odds_dc_x2 || existing.odds_dc_x2,
        odds_dnb_1: item.odds_dnb_1 || existing.odds_dnb_1,
        odds_dnb_2: item.odds_dnb_2 || existing.odds_dnb_2,
        odds_btts_yes: item.odds_btts_yes || existing.odds_btts_yes,
        odds_btts_no: item.odds_btts_no || existing.odds_btts_no,
        odds_over_15: item.odds_over_15 || existing.odds_over_15,
        odds_under_15: item.odds_under_15 || existing.odds_under_15,
        odds_over_35: item.odds_over_35 || existing.odds_over_35,
        odds_under_35: item.odds_under_35 || existing.odds_under_35
      };
      // Keep status as 'live' if either says it's live
      if (item.status === 'live') merged[existingIndex].status = 'live';
    } else {
      merged.push(item);
    }
  }
  return merged;
}

// ── Merge odds from The Odds API into fixtures ───────────────────────────────
function mergeOdds(fixtures: Fixture[], oddsData: any[]): Fixture[] {
  if (!oddsData || !Array.isArray(oddsData) || oddsData.length === 0) return fixtures;
  
  let mergeCount = 0;
  
  return fixtures.map(fixture => {
    const matchOdds = oddsData.find(o => 
      teamsMatch(o.home_team, fixture.home_team) && teamsMatch(o.away_team, fixture.away_team)
    );

    if (matchOdds) {
      mergeCount++;
      const bookmaker = matchOdds.bookmakers?.[0];
      if (!bookmaker) return fixture;

      const h2h = bookmaker.markets.find((m: any) => m.key === 'h2h');
      const dc = bookmaker.markets.find((m: any) => m.key === 'double_chance');
      const dnb = bookmaker.markets.find((m: any) => m.key === 'draw_no_bet');
      const totals = bookmaker.markets.find((m: any) => m.key === 'totals');
      const btts = bookmaker.markets.find((m: any) => m.key === 'btts');

      return {
        ...fixture,
        odds_1: fixture.odds_1 || h2h?.outcomes.find((o: any) => o.name === matchOdds.home_team)?.price || null,
        odds_x: fixture.odds_x || h2h?.outcomes.find((o: any) => o.name === 'Draw')?.price || null,
        odds_2: fixture.odds_2 || h2h?.outcomes.find((o: any) => o.name === matchOdds.away_team)?.price || null,
        odds_dc_1x: fixture.odds_dc_1x || dc?.outcomes?.find((o: any) => o.name?.includes(matchOdds.home_team) && o.name?.includes('Draw'))?.price
          || dc?.outcomes?.find((o: any) => o.name === '1X')?.price || null,
        odds_dc_12: fixture.odds_dc_12 || dc?.outcomes?.find((o: any) => o.name?.includes(matchOdds.home_team) && o.name?.includes(matchOdds.away_team))?.price
          || dc?.outcomes?.find((o: any) => o.name === '12')?.price || null,
        odds_dc_x2: fixture.odds_dc_x2 || dc?.outcomes?.find((o: any) => o.name?.includes(matchOdds.away_team) && o.name?.includes('Draw'))?.price
          || dc?.outcomes?.find((o: any) => o.name === 'X2')?.price || null,
        odds_dnb_1: fixture.odds_dnb_1 || dnb?.outcomes?.find((o: any) => o.name === matchOdds.home_team)?.price || null,
        odds_dnb_2: fixture.odds_dnb_2 || dnb?.outcomes?.find((o: any) => o.name === matchOdds.away_team)?.price || null,
        odds_over: fixture.odds_over || totals?.outcomes?.find((o: any) => o.name === 'Over' && o.point === 2.5)?.price || null,
        odds_under: fixture.odds_under || totals?.outcomes?.find((o: any) => o.name === 'Under' && o.point === 2.5)?.price || null,
        odds_over_15: fixture.odds_over_15 || totals?.outcomes?.find((o: any) => o.name === 'Over' && o.point === 1.5)?.price || null,
        odds_under_15: fixture.odds_under_15 || totals?.outcomes?.find((o: any) => o.name === 'Under' && o.point === 1.5)?.price || null,
        odds_over_35: fixture.odds_over_35 || totals?.outcomes?.find((o: any) => o.name === 'Over' && o.point === 3.5)?.price || null,
        odds_under_35: fixture.odds_under_35 || totals?.outcomes?.find((o: any) => o.name === 'Under' && o.point === 3.5)?.price || null,
        odds_btts_yes: fixture.odds_btts_yes || btts?.outcomes?.find((o: any) => o.name === 'Yes')?.price || null,
        odds_btts_no: fixture.odds_btts_no || btts?.outcomes?.find((o: any) => o.name === 'No')?.price || null,
      };
    }
    return fixture;
  });
}

// ── Main Handler ─────────────────────────────────────────────────────────────
// @ts-ignore: Deno.serve
Deno.serve(async (req: any) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const API_FOOTBALL_KEYS = [
      Deno.env.get('API_FOOTBALL_KEY'),
      Deno.env.get('API_FOOTBALL_KEY_2'),
      Deno.env.get('API_FOOTBALL_KEY_3'),
      Deno.env.get('API_FOOTBALL_KEY_4'),
      Deno.env.get('API_FOOTBALL_KEY_5'),
      Deno.env.get('API_FOOTBALL_KEY_6'),
      Deno.env.get('API_FOOTBALL_KEY_7'),
      Deno.env.get('API_FOOTBALL_KEY_8'),
    ].filter(Boolean) as string[];

    const SPORTSMONK_KEYS = [
      Deno.env.get('SPORTSMONK_API_KEY'),
      Deno.env.get('SPORTSMONK_API_KEY_2'),
      Deno.env.get('SPORTSMONK_API_KEY_3'),
      Deno.env.get('SPORTSMONK_API_KEY_4'),
      Deno.env.get('SPORTSMONK_API_KEY_5'),
      Deno.env.get('SPORTSMONK_API_KEY_6'),
      Deno.env.get('SPORTSMONK_API_KEY_7'),
      Deno.env.get('SPORTSMONK_API_KEY_8'),
    ].filter(Boolean) as string[];

    const THE_ODDS_API_KEYS = [
      Deno.env.get('THE_ODDS_API_KEY'),
      Deno.env.get('THE_ODDS_API_KEY_2'),
      Deno.env.get('THE_ODDS_API_KEY_3'),
      Deno.env.get('THE_ODDS_API_KEY_4'),
      Deno.env.get('THE_ODDS_API_KEY_5'),
      Deno.env.get('THE_ODDS_API_KEY_6'),
      Deno.env.get('THE_ODDS_API_KEY_7'),
      Deno.env.get('THE_ODDS_API_KEY_8'),
    ].filter(Boolean) as string[];

    const FOOTBALL_DATA_KEYS = [Deno.env.get('FOOTBALL_DATA_API_KEY')].filter(Boolean) as string[];
    const THE_SPORTS_DB_KEYS = [Deno.env.get('THE_SPORTS_DB_KEY')].filter(Boolean) as string[];
    const SPORTSDATA_IO_KEYS = [Deno.env.get('SPORTSDATA_IO_API_KEY')].filter(Boolean) as string[];
    const RAPID_API_KEYS = [Deno.env.get('RAPID_API_KEY')].filter(Boolean) as string[];

    const today = new Date().toISOString().split('T')[0];
    console.log(`[SYNC] Starting sync for date: ${today}`);

    // ── Step 1: Fetch fixtures from all providers in parallel ────────────
    const [
      apiFootballFixtures,
      sportmonkFixtures,
      oddsData,
      footballDataFixtures,
      sportsDbFixtures,
      sportsDataIoFixtures,
      rapidApiFixtures
    ] = await Promise.all([
      API_FOOTBALL_KEYS.length > 0 ? fetchAPIFootball(API_FOOTBALL_KEYS, 'fixtures?live=all') : Promise.resolve([]),
      SPORTSMONK_KEYS.length > 0 ? fetchSportmonk(SPORTSMONK_KEYS, today) : Promise.resolve([]),
      THE_ODDS_API_KEYS.length > 0 ? fetchTheOddsAPI(THE_ODDS_API_KEYS) : Promise.resolve([]),
      FOOTBALL_DATA_KEYS.length > 0 ? fetchFootballDataAPI(FOOTBALL_DATA_KEYS) : Promise.resolve([]),
      THE_SPORTS_DB_KEYS.length > 0 ? fetchTheSportsDB(THE_SPORTS_DB_KEYS, today) : Promise.resolve([]),
      SPORTSDATA_IO_KEYS.length > 0 ? fetchSportsDataIO(SPORTSDATA_IO_KEYS, today) : Promise.resolve([]),
      RAPID_API_KEYS.length > 0 ? fetchAPIFootballRapid(RAPID_API_KEYS, 'fixtures?live=all') : Promise.resolve([])
    ]);

    console.log(`[SYNC] Gathered Fixtures: API-Football: ${apiFootballFixtures.length}, Sportmonks: ${sportmonkFixtures.length}, Football-Data: ${footballDataFixtures.length}, TheSportsDB: ${sportsDbFixtures.length}, SportsDataIO: ${sportsDataIoFixtures.length}, RapidAPI: ${rapidApiFixtures.length}`);

    // ── Step 2: Merge fixtures from all sources safely ──────────
    let combinedFixtures: Fixture[] = [];
    
    // Add them in priority order. Less complete first, most complete last (to overwrite with better data).
    combinedFixtures = mergeFixtureArrays(combinedFixtures, sportsDataIoFixtures);
    combinedFixtures = mergeFixtureArrays(combinedFixtures, sportsDbFixtures);
    combinedFixtures = mergeFixtureArrays(combinedFixtures, footballDataFixtures);
    combinedFixtures = mergeFixtureArrays(combinedFixtures, sportmonkFixtures);
    combinedFixtures = mergeFixtureArrays(combinedFixtures, rapidApiFixtures);
    combinedFixtures = mergeFixtureArrays(combinedFixtures, apiFootballFixtures); // Highest priority

    // ── Step 3: Merge odds from The Odds API ─────────────────────────────
    combinedFixtures = mergeOdds(combinedFixtures, oddsData);

    // ── Step 4: Fetch API-Football odds for live fixtures still missing odds ──
    const combinedApiFootballKeys = [...API_FOOTBALL_KEYS, ...RAPID_API_KEYS]; 
    if (combinedApiFootballKeys.length > 0) {
      const fixtureMissingOdds = combinedFixtures
        .filter(f => f.status === 'live' && !f.odds_1 && f.external_id)
        .map(f => ({ id: f.external_id!, home: f.home_team, away: f.away_team }))
        .slice(0, 50); 
      
      if (fixtureMissingOdds.length > 0) {
        console.log(`[SYNC] Fetching API-Football odds for ${fixtureMissingOdds.length} live fixtures missing odds...`);
        const apiFootballOdds = await fetchAPIFootballOdds(combinedApiFootballKeys, fixtureMissingOdds);
        
        let enrichedCount = 0;
        combinedFixtures = combinedFixtures.map(f => {
          const odds = f.external_id ? apiFootballOdds.get(f.external_id) : null;
          if (odds) {
            enrichedCount++;
            return {
              ...f,
              odds_1: f.odds_1 || odds.odds_1,
              odds_x: f.odds_x || odds.odds_x,
              odds_2: f.odds_2 || odds.odds_2,
              odds_over: f.odds_over || odds.odds_over,
              odds_under: f.odds_under || odds.odds_under,
              odds_over_15: f.odds_over_15 || odds.odds_over_15,
              odds_under_15: f.odds_under_15 || odds.odds_under_15,
              odds_over_35: f.odds_over_35 || odds.odds_over_35,
              odds_under_35: f.odds_under_35 || odds.odds_under_35,
              odds_dc_1x: f.odds_dc_1x || odds.odds_dc_1x,
              odds_dc_12: f.odds_dc_12 || odds.odds_dc_12,
              odds_dc_x2: f.odds_dc_x2 || odds.odds_dc_x2,
              odds_dnb_1: f.odds_dnb_1 || odds.odds_dnb_1,
              odds_dnb_2: f.odds_dnb_2 || odds.odds_dnb_2,
              odds_btts_yes: f.odds_btts_yes || odds.odds_btts_yes,
              odds_btts_no: f.odds_btts_no || odds.odds_btts_no,
            };
          }
          return f;
        });
        console.log(`[SYNC] Enriched ${enrichedCount} fixtures with API-Football odds`);
      }
    }

    // ── Step 5: Upsert leagues ───────────────────────────────────────────
    const uniqueLeagues = Array.from(
      combinedFixtures.reduce((map, f) => {
        if (f.league_id && !map.has(f.league_id)) {
          map.set(f.league_id, {
            id: f.league_id,
            name: f.league_name,
            flag_url: f.league_flag
          });
        }
        return map;
      }, new Map<number, any>()).values()
    );

    if (uniqueLeagues.length > 0) {
      console.log(`[SYNC] Upserting ${uniqueLeagues.length} leagues...`);
      const { error: leagueError } = await supabase
        .from('leagues')
        .upsert(uniqueLeagues, { onConflict: 'id' });
      
      if (leagueError) {
        console.warn('[SYNC] League upsert warning (non-fatal):', leagueError.message);
      }
    }

    // ── Step 6: Upsert fixtures ──────────────────────────────────────────
    const withOdds = combinedFixtures.filter(f => f.odds_1 != null).length;
    console.log(`[SYNC] Upserting ${combinedFixtures.length} fixtures (${withOdds} with odds)...`);
    
    const { data, error: upsertError } = await supabase
      .from('fixtures')
      .upsert(combinedFixtures, { onConflict: 'id' })
      .select();

    if (upsertError) throw upsertError;

    const result = { 
      success: true, 
      count: data?.length || 0,
      leagues_synced: uniqueLeagues.length,
      fixtures_synced: combinedFixtures.length,
      live_count: combinedFixtures.filter(f => f.status === 'live').length,
      with_odds: withOdds,
    };
    
    console.log(`[SYNC] Complete:`, JSON.stringify(result));

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[SYNC] Error:', error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
