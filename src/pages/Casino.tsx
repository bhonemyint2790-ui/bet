import { useState, useEffect, useMemo } from "react";
import {
  Search,
  SlidersHorizontal,
  Gamepad2,
  Zap,
  MonitorPlay,
  Dice5,
  TrendingUp,
  Star,
  Wallet,
} from "lucide-react";
import { callEdgeFunction } from "@/lib/edge";
import { useAuth } from "@/context/AuthContext";
import GameCard from "@/components/casino/GameCard";
import HeroCarousel from "@/components/HeroCarousel";

// No local demo URL builder needed — demo_url comes directly from the database

const GAME_TYPE_TABS = [
  { key: "all", label: "All Games", icon: Gamepad2 },
  { key: "slot", label: "Slots", icon: Dice5 },
  { key: "live_casino", label: "Live Casino", icon: MonitorPlay },
  { key: "crash", label: "Crash", icon: TrendingUp },
];

const PROVIDER_TABS = [
  "All",
  "Pragmatic Play",
  "NetEnt",
  "Play'n GO",
  "Habanero",
  "Red Tiger",
  "Evolution",
  "Spribe",
];

const Casino = () => {
  const { profile } = useAuth();
  const [activeType, setActiveType] = useState("all");
  const [activeProvider, setActiveProvider] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [games, setGames] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchGames = async () => {
      try {
        const response = await callEdgeFunction<any[]>("get-casino-games", { body: {} });
        setGames(Array.isArray(response) ? response : []);
      } catch (err: any) {
        console.error("Failed to fetch casino games:", err);
        setError("Unable to load games. Please try again later.");
        setGames([]);
      } finally {
        setLoading(false);
      }
    };
    fetchGames();
  }, []);

  const filteredGames = useMemo(() => {
    let result = games;
    if (activeType !== "all") result = result.filter(g => g.category === activeType);
    if (activeProvider !== "All") result = result.filter(g => g.provider === activeProvider);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        g =>
          g.title?.toLowerCase().includes(q) ||
          g.provider?.toLowerCase().includes(q)
      );
    }
    return result.sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }, [games, activeType, activeProvider, searchQuery]);

  const gameCounts = useMemo(() => ({
    all: games.length,
    slot: games.filter(g => g.category === "slot").length,
    live_casino: games.filter(g => g.category === "live_casino").length,
    crash: games.filter(g => g.category === "crash").length,
  }), [games]);

  return (
    <div className="flex flex-col min-h-screen bg-[#0f1113]">
      {/* Mobile Balance Banner — always visible on mobile */}
      {profile && (
        <div className="lg:hidden flex items-center justify-between px-4 py-2.5 bg-[#1a1d21] border-b border-white/5">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#f7b916]" />
            <span className="text-xs text-[#9ba3af] font-bold">Your Balance</span>
          </div>
          <span className="text-sm font-black text-[#f7b916]">
            TND {(profile.balance ?? 0).toFixed(2)}
          </span>
        </div>
      )}

      <div className="m-4">
        <HeroCarousel />
      </div>

      <div className="px-4 space-y-4 pb-16">
        {/* Game Type Tabs */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {GAME_TYPE_TABS.map(tab => {
            const Icon = tab.icon;
            const count = gameCounts[tab.key as keyof typeof gameCounts];
            return (
              <button
                key={tab.key}
                onClick={() => setActiveType(tab.key)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border whitespace-nowrap transition-all ${
                  activeType === tab.key
                    ? "bg-[#f7b916] text-black border-[#f7b916] font-black shadow-lg shadow-[#f7b916]/20"
                    : "bg-[#1e2124] border-white/5 text-[#9ba3af] hover:text-white hover:border-white/10"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[12px] font-bold uppercase tracking-wide">{tab.label}</span>
                {!loading && count > 0 && (
                  <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                    activeType === tab.key ? "bg-black/20 text-black" : "bg-white/10 text-white/60"
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Toolbar: Provider filter + Search */}
        {!loading && games.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1">
              {PROVIDER_TABS.map(p => (
                <button
                  key={p}
                  onClick={() => setActiveProvider(p)}
                  className={`flex-shrink-0 text-[10px] font-black uppercase px-3 py-1.5 rounded-lg border transition-all ${
                    activeProvider === p
                      ? "bg-[#f7b916]/15 border-[#f7b916]/40 text-[#f7b916]"
                      : "bg-[#1e2124] border-white/5 text-[#5c6269] hover:text-white"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setShowSearch(v => !v)}
                className={`p-2.5 rounded-xl border transition-all ${
                  showSearch ? "bg-[#f7b916]/15 border-[#f7b916]/30 text-[#f7b916]" : "bg-[#1e2124] border-white/5 text-[#5c6269] hover:text-white"
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                onClick={() => setShowFilter(v => !v)}
                className="p-2.5 rounded-xl bg-[#1e2124] border border-white/5 text-[#5c6269] hover:text-white transition-all"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Search input */}
        {showSearch && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5c6269]" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search games or providers..."
              className="w-full bg-[#1e2124] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-[#5c6269] focus:outline-none focus:border-[#f7b916]/40"
              autoFocus
            />
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {[...Array(18)].map((_, i) => (
              <div key={i} className="aspect-[3/4] rounded-xl bg-[#1e2124] animate-pulse" />
            ))}
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="rounded-xl bg-red-500/5 border border-red-500/20 p-6 text-center">
            <p className="text-red-400 text-sm font-bold">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-3 px-4 py-2 bg-red-500/10 text-red-400 text-xs font-black rounded-lg hover:bg-red-500/20"
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty DB state — only show if no games at all */}
        {!loading && !error && games.length === 0 && (
          <div className="rounded-2xl bg-[#1e2124] border border-white/5 p-12 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-[#f7b916]/10 flex items-center justify-center">
                <Gamepad2 className="w-10 h-10 text-[#f7b916]" />
              </div>
              <div>
                <h2 className="text-xl font-black text-white uppercase tracking-tight">
                  Casino Coming Soon
                </h2>
                <p className="text-[#9ba3af] text-sm mt-2 max-w-sm mx-auto">
                  We're integrating with top game providers — Pragmatic Play, NetEnt, Evolution, and more. 
                  Live games, slots, and crash games launching soon.
                </p>
              </div>
              <div className="flex items-center gap-6 mt-4">
                {["🎰 Slots", "🎲 Live Casino", "🚀 Crash Games"].map(label => (
                  <div key={label} className="flex flex-col items-center gap-1">
                    <span className="text-2xl">{label.split(" ")[0]}</span>
                    <span className="text-[10px] text-[#5c6269] font-bold uppercase tracking-wider">
                      {label.split(" ").slice(1).join(" ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Games Grid */}
        {!loading && filteredGames.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {filteredGames.map((g, i) => (
              <GameCard
                key={g.id || i}
                title={g.title}
                img={g.image_url}
                provider={g.provider}
                rtp={g.rtp}
                gameType={g.category}
                demoUrl={g.demo_url || null}
              />
            ))}
          </div>
        )}

        {/* No results for active filter */}
        {!loading && games.length > 0 && filteredGames.length === 0 && (
          <div className="py-16 text-center">
            <p className="text-[#9ba3af] font-bold text-sm">
              No games found
              {searchQuery ? ` for "${searchQuery}"` : ""}
              {activeProvider !== "All" ? ` from ${activeProvider}` : ""}
            </p>
            <button
              onClick={() => {
                setActiveProvider("All");
                setActiveType("all");
                setSearchQuery("");
              }}
              className="mt-4 px-4 py-2 bg-[#f7b916] text-black text-xs font-black rounded-lg"
            >
              Show All Games
            </button>
          </div>
        )}

        {/* Featured section header */}
        {!loading && filteredGames.length > 0 && (
          <div className="flex items-center gap-2 pt-4">
            <Star className="w-4 h-4 text-[#f7b916]" />
            <span className="text-xs font-black uppercase tracking-widest text-[#5c6269]">
              {filteredGames.length} games available
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default Casino;
