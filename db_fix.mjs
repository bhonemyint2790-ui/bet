import { createClient } from '@supabase/supabase-js';
const supabase = createClient(
  'https://zwzyhcnckqfrmqiadjxi.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp3enloY25ja3Fmcm1xaWFkanhpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3Njk3NDg5NCwiZXhwIjoyMDkyNTUwODk0fQ.rgGb8PKkYx7I7uKtMjJLacudV99Ncbn52zLR9nVyrhg'
);

// Game images from SlotsCalendar CDN (reliable, always up) + Pragmatic CDN with correct path
const GAMES = [
  // ── Pragmatic Play Slots ──────────────────────────────────────────────────
  {
    title: 'Gates of Olympus',
    provider: 'Pragmatic Play',
    category: 'slot',
    // Using SlotsCalendar which reliably hosts these thumbnails
    image_url: 'https://slot-images.casinogrounds.com/slot-images/gates-of-olympus.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20olympgate&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 100,
  },
  {
    title: 'Sweet Bonanza',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/sweet-bonanza.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20fruitsw&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 99,
  },
  {
    title: 'The Dog House',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/the-dog-house.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20doghouse&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 98,
  },
  {
    title: 'Wolf Gold',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/wolf-gold.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs25wolfgold&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 97,
  },
  {
    title: 'Big Bass Bonanza',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/big-bass-bonanza.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs10bbbonanza&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 96,
  },
  {
    title: 'Starlight Princess',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/starlight-princess.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20starlight&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 95,
  },
  {
    title: 'Fruit Party',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/fruit-party.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20fruitparty&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 94,
  },
  {
    title: 'Wild West Gold',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/wild-west-gold.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs40wildwest&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 93,
  },
  {
    title: 'Aztec Gems',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/aztec-gems.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs5aztecgems&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 92,
  },
  {
    title: 'Gems Bonanza',
    provider: 'Pragmatic Play',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/gems-bonanza.jpg',
    demo_url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20gemsbonanza&websiteUrl=https%3A%2F%2Fdemogamesfree.pragmaticplay.net&jurisdiction=99&lang=en',
    is_active: true, priority: 91,
  },
  // ── NetEnt Slots ──────────────────────────────────────────────────────────
  {
    title: 'Starburst',
    provider: 'NetEnt',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/starburst.jpg',
    demo_url: 'https://free-slots.netent-cdn.com/casino/static/starburst-1.0.0/starburst.html',
    is_active: true, priority: 90,
  },
  {
    title: "Gonzo's Quest",
    provider: 'NetEnt',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/gonzos-quest.jpg',
    demo_url: 'https://free-slots.netent-cdn.com/casino/static/gonzosquest-1.0.0/gonzosquest.html',
    is_active: true, priority: 89,
  },
  {
    title: 'Dead or Alive 2',
    provider: 'NetEnt',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/dead-or-alive-2.jpg',
    demo_url: 'https://free-slots.netent-cdn.com/casino/static/deadoralive2-1.0.0/deadoralive2.html',
    is_active: true, priority: 88,
  },
  // ── Play'n GO ────────────────────────────────────────────────────────────
  {
    title: 'Book of Dead',
    provider: "Play'n GO",
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/book-of-dead.jpg',
    demo_url: 'https://demo.playngonetwork.com/casino/ContainerV2?pid=3&gid=bookofdead&lang=en_GB&practice=1',
    is_active: true, priority: 85,
  },
  {
    title: 'Reactoonz',
    provider: "Play'n GO",
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/reactoonz.jpg',
    demo_url: 'https://demo.playngonetwork.com/casino/ContainerV2?pid=3&gid=reactoonz&lang=en_GB&practice=1',
    is_active: true, priority: 84,
  },
  // ── Red Tiger ─────────────────────────────────────────────────────────────
  {
    title: "Dragon's Fire",
    provider: 'Red Tiger',
    category: 'slot',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/dragons-fire.jpg',
    demo_url: null,
    is_active: true, priority: 79,
  },
  // ── Evolution Live Casino ─────────────────────────────────────────────────
  {
    title: 'Lightning Roulette',
    provider: 'Evolution',
    category: 'live_casino',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/lightning-roulette.jpg',
    demo_url: 'https://www.evolution.com/live-casino/roulette/lightning-roulette/',
    is_active: true, priority: 77,
  },
  {
    title: 'Crazy Time',
    provider: 'Evolution',
    category: 'live_casino',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/crazy-time.jpg',
    demo_url: 'https://www.evolution.com/live-casino/game-shows/crazy-time/',
    is_active: true, priority: 76,
  },
  {
    title: 'Live Blackjack',
    provider: 'Evolution',
    category: 'live_casino',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/live-blackjack.jpg',
    demo_url: 'https://www.evolution.com/live-casino/blackjack/',
    is_active: true, priority: 75,
  },
  {
    title: 'Dream Catcher',
    provider: 'Evolution',
    category: 'live_casino',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/dream-catcher.jpg',
    demo_url: 'https://www.evolution.com/live-casino/game-shows/dream-catcher/',
    is_active: true, priority: 74,
  },
  // ── Crash Games ──────────────────────────────────────────────────────────
  {
    title: 'Aviator',
    provider: 'Spribe',
    category: 'crash',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/aviator.jpg',
    demo_url: 'https://spribe.co/games/aviator',
    is_active: true, priority: 73,
  },
  {
    title: 'JetX',
    provider: 'SmartSoft Gaming',
    category: 'crash',
    image_url: 'https://slot-images.casinogrounds.com/slot-images/jetx.jpg',
    demo_url: null,
    is_active: true, priority: 72,
  },
];

async function run() {
  console.log("Deleting old casino_games...");
  const { error: delErr } = await supabase.from('casino_games').delete().neq('priority', -9999);
  if (delErr) { console.error("Delete error:", delErr.message); return; }

  console.log(`Inserting ${GAMES.length} games...`);
  const { data, error } = await supabase.from('casino_games').insert(GAMES).select('id, title');
  if (error) {
    console.error("Insert error:", error.message);
  } else {
    console.log(`✅ Seeded ${data?.length} casino games successfully.`);
    data?.forEach(g => console.log(`  ${g.title}`));
  }
}

run();
