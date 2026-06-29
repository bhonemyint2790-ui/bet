import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://sijvqezthszxojtqzami.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpanZxZXp0aHN6eG9qdHF6YW1pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2MjYyMjksImV4cCI6MjA5ODIwMjIyOX0.pWWoVLh8T7CDl1Wuhmv4MCmEpRB6Jz28JCrXk2MAWjE';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data, error } = await supabase.from('fixtures').select('id, home_team, status, starting_at, odds_1');
  console.log("Total:", data?.length);
  const now = new Date().getTime();
  const diffs = data?.map(f => {
      const start = new Date(f.starting_at).getTime();
      return { ...f, diff: start - now };
  }).filter(f => f.diff <= 0);
  console.log("Started or starting soon:", diffs?.length);
  console.log("Some of them:", diffs?.slice(0, 5));
}
run();
