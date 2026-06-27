import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const { data: qData, error: qError } = await supabase.from('casino_games').select('*').limit(1);
console.log(qError || Object.keys(qData[0] || {}));
