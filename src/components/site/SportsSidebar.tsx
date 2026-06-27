import { useState, useEffect } from "react";
import { Star, Search, Home, FileText, Zap, ChevronDown } from "lucide-react";
import { Link, useLocation, useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";

const SPORT_ICONS: Record<string, string> = {
  football: "⚽", tennis: "🎾", basketball: "🏀",
  "table-tennis": "🏓", "ice-hockey": "🏒", volleyball: "🏐",
  motorsports: "🏎️", cycling: "🚴", mma: "🥊",
  "american-football": "🏈", baseball: "⚾", badminton: "🏸",
};

// Tier 1 leagues – always shown, always at top
const TOP_LEAGUES = [
  { id: 2, label: "Champions League", sport: "football", tier: 1, flag: "https://media.api-sports.io/football/leagues/2.png" },
  { id: 39, label: "Premier League",   sport: "football", tier: 1, flag: "https://media.api-sports.io/football/leagues/39.png" },
  { id: 140, label: "La Liga",          sport: "football", tier: 1, flag: "https://media.api-sports.io/football/leagues/140.png" },
  { id: 78, label: "Bundesliga",       sport: "football", tier: 1, flag: "https://media.api-sports.io/football/leagues/78.png" },
  { id: 135, label: "Serie A",          sport: "football", tier: 1, flag: "https://media.api-sports.io/football/leagues/135.png" },
  { id: 61, label: "Ligue 1",          sport: "football", tier: 1, flag: "https://media.api-sports.io/football/leagues/61.png" },
  { id: 3, label: "Europa League",    sport: "football", tier: 1, flag: "https://media.api-sports.io/football/leagues/3.png" },
  { id: 848, label: "Conference League",sport: "football", tier: 2, flag: "https://media.api-sports.io/football/leagues/848.png" },
  { id: 40, label: "Championship",     sport: "football", tier: 2, flag: "https://media.api-sports.io/football/leagues/40.png" },
  { id: 88, label: "Eredivisie",       sport: "football", tier: 2, flag: "https://media.api-sports.io/football/leagues/88.png" },
  { id: 94, label: "Primeira Liga",    sport: "football", tier: 2, flag: "https://media.api-sports.io/football/leagues/94.png" },
  { id: 307, label: "Saudi Pro League", sport: "football", tier: 2, flag: "https://media.api-sports.io/football/leagues/307.png" },
];

const SportsSidebar = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [search,         setSearch]         = useState("");
  const [showFavourites, setShowFavourites] = useState(true);
  const [expandedSports, setExpandedSports] = useState<string[]>(["football"]);
  const [sports, setSports] = useState<{ label: string; value: string; icon: string; liveCount: number; count: number }[]>([]);
  const [extraLeagues, setExtraLeagues] = useState<{ id: number; label: string; flag: string; sport: string; tier: number }[]>([]);

  // Active selections for highlighting
  const activeSport  = searchParams.get("sport")  || "";
  const activeLeague = searchParams.get("league") || "";

  useEffect(() => {
    const fetchData = async () => {
      const { data: fixtures } = await supabase
        .from("fixtures")
        .select("sport, league_name, league_flag, status, tier, league_id");

      if (!fixtures?.length) return;

      const sportMap: Record<string, { live: number; total: number }> = {};
      const leagueMap: Record<string, { id: number; flag: string; sport: string; tier: number }> = {};

      fixtures.forEach(f => {
        const s = f.sport || "football";
        if (!sportMap[s]) sportMap[s] = { live: 0, total: 0 };
        sportMap[s].total++;
        if (f.status === "live") sportMap[s].live++;

        if (f.league_name && f.league_id && !leagueMap[f.league_name]) {
          leagueMap[f.league_name] = {
            id:    f.league_id,
            flag:  f.league_flag || "🏁",
            sport: s,
            tier:  f.tier ?? 3,
          };
        }
      });

      setSports(
        Object.keys(sportMap).map(s => ({
          label:     s.charAt(0).toUpperCase() + s.slice(1),
          value:     s,
          icon:      SPORT_ICONS[s] || "🎮",
          liveCount: sportMap[s].live,
          count:     sportMap[s].total,
        }))
      );

      const topLabels = new Set(TOP_LEAGUES.map(l => l.label.toLowerCase()));
      const extra = Object.keys(leagueMap)
        .filter(name => !topLabels.has(name.toLowerCase()))
        .map(name => ({ label: name, id: leagueMap[name].id, flag: leagueMap[name].flag, sport: leagueMap[name].sport, tier: leagueMap[name].tier }))
        .sort((a, b) => a.tier - b.tier || a.label.localeCompare(b.label))
        .slice(0, 8);

      setExtraLeagues(extra);
    };

    fetchData();
  }, []);

  const toggleSport = (val: string) =>
    setExpandedSports(prev => prev.includes(val) ? prev.filter(s => s !== val) : [...prev, val]);

  const handleLeagueClick = (sport: string, id: number) => {
    navigate(`/league/${id}`);
  };

  // Combine and filter leagues
  const allLeagues = [...TOP_LEAGUES, ...extraLeagues];
  const filteredLeagues = allLeagues.filter(l => l.label.toLowerCase().includes(search.toLowerCase()));
  const filteredSports  = sports.filter(s => s.label.toLowerCase().includes(search.toLowerCase()));

  const isLeagueActive = (id: number) =>
    location.pathname === `/league/${id}`;

  return (
    <div className="flex flex-col h-full text-[13px]">

      {/* Quick nav icons */}
      <div className="flex items-center gap-1 p-3 border-b border-white/[0.06]">
        {[
          { icon: Home,     to: "/",            label: undefined },
          { icon: Zap,      to: "/live",        label: "LIVE"    },
          { icon: FileText, to: "/bet-history", label: undefined },
        ].map(({ icon: Icon, to, label }) => {
          const active = location.pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className={`flex-1 flex flex-col items-center justify-center py-2 rounded transition-all gap-0.5 ${
                active ? "bg-[#f7b916] text-black" : "bg-[#252830] text-[#9ba3af] hover:bg-[#2e3138]"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label && <span className="text-[8px] font-black">{label}</span>}
            </Link>
          );
        })}
      </div>

      {/* Search */}
      <div className="p-3 border-b border-white/[0.06]">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#5c6269]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search league or team..."
            className="w-full bg-[#252830] border border-white/[0.06] rounded py-2 pl-8 pr-3 text-[11px] text-white placeholder:text-[#5c6269] focus:outline-none focus:border-[#f7b916]/50 transition-all"
          />
        </div>
      </div>

      {/* Favourites toggle */}
      <button
        onClick={() => setShowFavourites(v => !v)}
        className="flex items-center justify-between px-4 py-2.5 hover:bg-white/[0.03] transition-colors border-b border-white/[0.06]"
      >
        <div className="flex items-center gap-2">
          <Star className="w-3.5 h-3.5 text-[#f7b916]" />
          <span className="text-[12px] font-black uppercase tracking-widest text-white">Leagues</span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-[#5c6269] transition-transform ${showFavourites ? "rotate-180" : ""}`} />
      </button>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {/* TOP LEAGUES */}
        {showFavourites && (
          <div className="border-b border-white/[0.06]">
            <div className="px-4 py-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#f7b916]">Top Leagues</span>
            </div>
            {filteredLeagues.map(l => {
              const active = isLeagueActive(l.id);
              return (
                <button
                  key={l.id || l.label}
                  onClick={() => handleLeagueClick(l.sport, l.id)}
                  className={`w-full flex items-center gap-2.5 px-4 py-1.5 transition-colors group text-left ${
                    active
                      ? "bg-[#f7b916]/10 border-l-2 border-[#f7b916]"
                      : "hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="w-5 h-5 flex items-center justify-center shrink-0">
                    {l.flag.startsWith("http") ? (
                      <img src={l.flag} alt={l.label} className="w-4 h-4 object-contain rounded-sm"
                        onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    ) : (
                      <span className="text-xs">{l.flag}</span>
                    )}
                  </div>
                  <span className={`text-[12px] truncate transition-colors ${
                    active ? "text-[#f7b916] font-bold" : "text-[#c0c7cf] group-hover:text-white"
                  }`}>{l.label}</span>
                  {l.tier === 1 && (
                    <span className="ml-auto text-[8px] text-[#f7b916]/60 font-black">★</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* SPORTS LIST */}
        <div className="mt-2">
          {filteredSports.map(s => {
            const isExpanded = expandedSports.includes(s.value);
            const isActive   = activeSport === s.value && !activeLeague;
            return (
              <div key={s.value} className="border-b border-white/[0.04]">
                <div className="flex items-center">
                  <button
                    onClick={() => toggleSport(s.value)}
                    className={`flex-1 flex items-center gap-2.5 px-4 py-2.5 hover:bg-white/[0.04] transition-colors ${
                      isActive ? "bg-white/[0.03]" : ""
                    }`}
                  >
                    <span className="text-base w-5 text-center">{s.icon}</span>
                    <span className="flex-1 text-left text-[12px] font-bold text-[#c0c7cf]">{s.label}</span>
                    {s.liveCount > 0 ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-black text-red-500 bg-red-500/10 px-1.5 py-0.5 rounded uppercase tracking-tighter">LIVE</span>
                        <span className="text-[11px] font-bold text-[#5c6269]">{s.liveCount}</span>
                      </div>
                    ) : (
                      <span className="text-[11px] font-bold text-[#5c6269]">{s.count}</span>
                    )}
                    <ChevronDown className={`w-3 h-3 text-[#5c6269] transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                  </button>
                </div>
                {isExpanded && (
                  <div className="bg-black/20 py-1">
                    <button
                      onClick={() => setSearchParams({ sport: s.value })}
                      className="w-full text-left flex items-center gap-2 px-10 py-1.5 text-[11px] text-[#9ba3af] hover:text-[#f7b916] transition-colors font-bold"
                    >
                      All {s.label}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default SportsSidebar;
