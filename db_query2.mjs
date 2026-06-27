import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zwzyhcnckqfrmqiadjxi.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp3enloY25ja3Fmcm1xaWFkanhpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3Njk3NDg5NCwiZXhwIjoyMDkyNTUwODk0fQ.rgGb8PKkYx7I7uKtMjJLacudV99Ncbn52zLR9nVyrhg';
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
