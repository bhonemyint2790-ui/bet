import { createClient } from '@supabase/supabase-js';
const supabase = createClient(
  'https://sijvqezthszxojtqzami.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpanZxZXp0aHN6eG9qdHF6YW1pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2MjYyMjksImV4cCI6MjA5ODIwMjIyOX0.pWWoVLh8T7CDl1Wuhmv4MCmEpRB6Jz28JCrXk2MAWjE'
);

async function run() {
  // Check what the frontend actually fetches: sport=football, excludes finished, ordered by priority
  const now = new Date().toISOString().split('T')[0]; // today
  const dayStart = new Date(`${now}T00:00:00Z`);
  dayStart.setHours(dayStart.getHours() - 12);
  const dayEnd = new Date(`${now}T23:59:59Z`);
  dayEnd.setHours(dayEnd.getHours() + 12);
  
  console.log("Querying for date:", now);
  console.log("Range:", dayStart.toISOString(), "to", dayEnd.toISOString());
  
  const { data, error } = await supabase
    .from('fixtures')
    .select('id, home_team, away_team, status, starting_at, sport, odds_1')
    .or('sport.eq.football,sport.is.null')
    .not('status', 'in', '("finished","FT","AET","PEN","CANC","ABD","AWD","WO")')
    .gte('starting_at', dayStart.toISOString())
    .lte('starting_at', dayEnd.toISOString())
    .limit(500);
  
  if (error) { console.error("Error:", error); return; }
  console.log("Results for TODAY tab:", data?.length || 0);
  if (data?.length > 0) {
    data.forEach(f => console.log(`  ${f.status} | ${f.home_team} vs ${f.away_team} | ${f.starting_at}`));
  }
}
run();
