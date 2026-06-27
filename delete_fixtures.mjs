import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
console.log("Deleting all fixtures...");
const { error } = await supabase.from('fixtures').delete().neq('id', 0);
if (error) console.error("Error:", error);
else console.log("Done.");
