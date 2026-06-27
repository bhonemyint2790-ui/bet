// Check remaining API-Football quota
const res = await fetch('https://v3.football.api-sports.io/status', {
  headers: { 'x-apisports-key': '391bceb974d32d8bb77a998f56ac4e0c' }
});
const data = await res.json();
console.log("Plan:", data.response.subscription.plan);
console.log("Requests today:", data.response.requests.current, "/", data.response.requests.limit_day);
console.log("Remaining:", data.response.requests.limit_day - data.response.requests.current);
