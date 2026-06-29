const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');
const axios = require('axios');

dotenv.config({ path: './.env' });

const app = express();
const PORT = process.env.PORT || 3001;

// Supabase Setup — service role for administrative operations
const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { error: 'Too many requests' }
});

app.use(cors({
  origin: ['https://bet-lyart.vercel.app', 'http://localhost:3000', 'http://localhost:5173', 'http://localhost:3001'],
  credentials: true
}));
app.use(express.json());

// --- ROUTES ---

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ---------------------------------------------------------------------------
// Football Sync — Delegates to get-fixtures edge function (single source of truth)
// The edge function handles all API calls: API-Football, The Odds API, Football-Data
// The server no longer duplicates this logic to avoid double API quota consumption.
// ---------------------------------------------------------------------------
app.post('/api/sync/football', async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      throw new Error('SUPABASE environment variables not configured');
    }

    const response = await axios.post(
      `${SUPABASE_URL}/functions/v1/get-fixtures`,
      {},
      {
        headers: {
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000 // 60s — edge function needs time for multiple API calls
      }
    );

    console.log(`[sync] get-fixtures completed: ${response.data.count} fixtures, ${response.data.odds_entries} odds entries`);
    res.json({
      message: 'Sync successful',
      count: response.data.count,
      odds_entries: response.data.odds_entries,
      timestamp: response.data.timestamp
    });
  } catch (error) {
    console.error('[sync] Football sync error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ---------------------------------------------------------------------------
// Automated Bet Settlement — Called by cron or manually
// Finds all recently finished fixtures and settles pending bets against them
// ---------------------------------------------------------------------------
app.post('/api/settle/auto', async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      throw new Error('SUPABASE environment variables not configured');
    }

    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: 'Authorization required for settlement' });
    }

    const response = await axios.post(
      `${SUPABASE_URL}/functions/v1/settle-bets`,
      req.body || {},
      {
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );

    console.log(`[settle] Auto-settlement: ${response.data.fixtures_processed} fixtures processed`);
    res.json(response.data);
  } catch (error) {
    console.error('[settle] Settlement error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ---------------------------------------------------------------------------
// Agent Report — Proxies to agent-report edge function
// ---------------------------------------------------------------------------
app.post('/api/reports/agent', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'Authorization required' });

    const response = await axios.post(
      `${SUPABASE_URL}/functions/v1/agent-report`,
      req.body || {},
      {
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json'
        },
        timeout: 15000
      }
    );

    res.json(response.data);
  } catch (error) {
    console.error('[reports] Agent report error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ---------------------------------------------------------------------------
// Cron-style auto-sync: Every 10 minutes, sync fixtures from edge function
// This keeps the DB fresh without requiring manual API calls
// ---------------------------------------------------------------------------
const SYNC_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

async function runAutoSync() {
  try {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      console.warn('[auto-sync] Skipping: SUPABASE env vars missing');
      return;
    }
    const response = await axios.post(
      `${SUPABASE_URL}/functions/v1/get-fixtures`,
      {},
      {
        headers: {
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );
    console.log(`[auto-sync] ${new Date().toISOString()} — Synced ${response.data.count} fixtures`);
  } catch (err) {
    console.error('[auto-sync] Failed:', err.message);
  }
}

app.listen(PORT, () => {
  console.log(`Betting Backend running on port ${PORT}`);
  // Start auto-sync on boot, then repeat
  runAutoSync();
  setInterval(runAutoSync, SYNC_INTERVAL_MS);
});
