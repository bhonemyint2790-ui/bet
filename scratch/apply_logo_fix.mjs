import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import fs from 'fs'
dotenv.config()

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

async function applyFix() {
  console.log('Applying casino logo fixes...')
  const sql = fs.readFileSync('supabase/migrations/012_update_casino_logos.sql', 'utf8')
  
  // Supabase JS doesn't support raw SQL easily unless we use an RPC or a custom function.
  // Since we don't have a 'db_execute' RPC, we'll do individual updates.
  
  const updates = [
    { title: 'Gates of Olympus', url: 'https://cdn.softswiss.net/i/s2/pragmaticexternal/vs20olympgate.png' },
    { title: 'Sweet Bonanza', url: 'https://cdn.softswiss.net/i/s2/pragmaticexternal/vs20fruitsw.png' },
    { title: 'The Dog House', url: 'https://cdn.softswiss.net/i/s2/pragmaticexternal/vs20doghouse.png' },
    { title: 'Wolf Gold', url: 'https://cdn.softswiss.net/i/s2/pragmaticexternal/vs25wolfgold.png' },
    { title: 'Big Bass Bonanza', url: 'https://cdn.softswiss.net/i/s2/pragmaticexternal/vs10bbbonanza.png' },
    { title: 'Starburst', url: 'https://cdn.softswiss.net/i/s2/netent/starburst_not_mobile.png' },
    { title: 'Gonzo\'s Quest', url: 'https://cdn.softswiss.net/i/s2/netent/gonzos_quest_not_mobile.png' },
    { title: 'Aviator', url: 'https://spribe.co/img/games/aviator/aviator-cover.png' },
    { title: 'JetX', url: 'https://static.smartsoft-gaming.com/assets/games/JetX/v2/JetX_1.jpg' },
    { title: 'Lightning Roulette', url: 'https://cms-resources.evorg.com/media/lightning-roulette.jpg' }
  ]

  for (const update of updates) {
    const { error } = await supabase
      .from('casino_games')
      .update({ image_url: update.url })
      .eq('title', update.title)
    
    if (error) {
      console.error(`Error updating ${update.title}:`, error.message)
    } else {
      console.log(`Updated ${update.title}`)
    }
  }

  console.log('Done.')
}

applyFix()
