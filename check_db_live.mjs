import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkLiveFixtures() {
  const { data, count, error } = await supabase
    .from("fixtures")
    .select("*", { count: "exact" })
    .eq("status", "live");

  if (error) {
    console.error("Error fetching live fixtures:", error);
    return;
  }

  console.log(`Total live fixtures in DB: ${count}`);
  if (data && data.length > 0) {
    console.log("Sample live fixture:", JSON.stringify(data[0], null, 2));
    // console.log("All live fixture IDs:", data.map(f => f.id).join(', '));
  } else {
    console.log("No live fixtures found in DB.");
  }

  const { count: totalCount } = await supabase.from("fixtures").select("*", { count: "exact", head: true });
  console.log(`Total fixtures in DB: ${totalCount}`);
}

checkLiveFixtures();
