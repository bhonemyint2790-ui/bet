const axios = require('axios');
axios.get("https://api.sportmonks.com/v3/football/fixtures/between/2026-05-04/2026-05-11?api_token=Lqf360hMOrh5jR2i9Q1oTq2L4hQ8v9dJ4i2vQ6X4bM9eX8mP5hX4mP3jQ&include=odds").then(res => {
  const match = res.data.data.find(m => m.odds && m.odds.length > 0);
  console.log(JSON.stringify(match ? match.odds.map(o => o.name) : [], null, 2));
}).catch(console.log);
