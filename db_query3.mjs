import { createClient } from '@supabase/supabase-js';
const supabase = createClient(
  'https://sijvqezthszxojtqzami.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpanZxZXp0aHN6eG9qdHF6YW1pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2MjYyMjksImV4cCI6MjA5ODIwMjIyOX0.pWWoVLh8T7CDl1Wuhmv4MCmEpRB6Jz28JCrXk2MAWjE'
);

async function run() {
  console.log("=== FIXTURES ===");
  const { data: fx } = await supabase.from('fixtures').select('id, home_team, away_team, status, odds_1, odds_x, odds_2, starting_at');
  console.log("Total:", fx?.length);
  const withOdds = fx?.filter(f => f.odds_1 && f.odds_x && f.odds_2).length;
  console.log("With full 1X2 odds:", withOdds);
  if (fx?.length > 0) {
    fx.slice(0,3).forEach(f => console.log(`  ${f.status} | ${f.home_team} vs ${f.away_team} | odds: ${f.odds_1}/${f.odds_x}/${f.odds_2} | start: ${f.starting_at}`));
  }

  console.log("\n=== CASINO GAMES ===");
  const { data: games } = await supabase.from('casino_games').select('title, provider, image_url, demo_url').limit(5);
  console.log("Sample:");
  games?.forEach(g => console.log(`  ${g.title} | img: ${g.image_url?.substring(0,60)} | demo: ${g.demo_url?.substring(0,50) || 'NONE'}`));
}
run();
