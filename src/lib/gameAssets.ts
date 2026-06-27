import g1 from "@/assets/game-aviator.jpg";
import g2 from "@/assets/game-wildbears.jpg";
import g3 from "@/assets/game-madhit.jpg";
import g4 from "@/assets/game-chef.jpg";
import g5 from "@/assets/game-grimreaper.jpg";
import g6 from "@/assets/live-crazytime.jpg";

export const GAME_ASSETS: Record<string, string> = {
  "Aviator": g1,
  "Wild Bears": g2,
  "Mad Hit": g3,
  "Chef Bonanza": g4,
  "Grim Reaper": g5,
  "Mr. Coin": g3,
  "Crazy Time": g6,
  "Lightning Roulette": g6,
  "Sweet Bonanza": g4,
  "Gates of Olympus": g4,
  "Sugar Rush": g4,
  "Big Bass Splash": g2,
  "Big Bass Bonanza": g2,
  "The Dog House": g2,
  "Wolf Gold": g2,
  "JetX": g1,
};

export const getGameImage = (title: string, remoteUrl: string) => {
  if (GAME_ASSETS[title]) return GAME_ASSETS[title];
  
  // Fuzzy match
  const key = Object.keys(GAME_ASSETS).find(k => title.toLowerCase().includes(k.toLowerCase()));
  if (key) return GAME_ASSETS[key];
  
  return remoteUrl;
};
