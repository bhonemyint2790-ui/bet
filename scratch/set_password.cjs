const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function setPassword() {
  const userId = 'd4a7ebe5-0a9a-4d3d-a590-5bf4ef54f9eb';
  const newPassword = '123456789987654321';

  console.log(`Setting new password for user ID: ${userId}...`);
  
  const { data, error } = await supabase.auth.admin.updateUserById(
    userId,
    { password: newPassword }
  );

  if (error) {
    console.error("Error setting password:", error.message);
  } else {
    console.log("SUCCESS: Password has been updated for admin@gagnant365.com");
  }
}

setPassword();
