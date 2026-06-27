import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
dotenv.config()

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)

async function check() {
  const { data, error } = await supabase
    .from('fixtures')
    .select('*')
    .limit(10)
    .order('starting_at', { ascending: false })

  if (error) {
    console.error(error)
    return
  }

  console.log(`Found ${data.length} fixtures:`)
  data.forEach(f => {
    console.log(`- ${f.home_team} vs ${f.away_team} | Start: ${f.starting_at} | Status: ${f.status} | Odds: ${f.odds_1}`)
  })
}

check()
