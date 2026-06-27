import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams, useParams } from "react-router-dom";
import { SPORTS } from "@/lib/constants";
import { useFixtures, groupByLeague } from "@/hooks/useFixtures";
import { LayoutGrid, ChevronDown, RefreshCw } from "lucide-react";
import MatchRow from "@/components/betting/MatchRow";
import { Skeleton } from "@/components/ui/skeleton";

const generateDates = () => {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      day:  i === 0 ? "Today" : days[d.getDay()],
      date: d.getDate().toString(),
      iso:  d.toISOString().split("T")[0],
    };
  });
};

const Sports = () => {
  const queryClient = useQueryClient();
  const { id: routeLeagueId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedSport  = searchParams.get("sport")  || "football";
  const selectedLeague = searchParams.get("league") || "";
  const dates          = generateDates();
  const [activeDate, setActiveDate] = useState(dates[0]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // ── Hook ──────────────────────────────────────────────────────────────────
  const { data: matches = [], isLoading, isFetching } = useFixtures({
    sport: selectedSport === "live" ? "all" : selectedSport,
    status: selectedSport === "live" ? "live" : "all",
    leagueId: routeLeagueId,
    leagueName: selectedLeague,
    date: selectedSport === "live" ? undefined : activeDate.iso,
    refetchInterval: 30000,
  });

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      queryClient.invalidateQueries({ queryKey: ["fixtures"] });
    } finally {
      setIsRefreshing(false);
    }
  }, [queryClient]);

  const liveCount = matches.filter(m => m.status === "live").length;
  const grouped = groupByLeague(matches);

  return (
    <div className="p-4 space-y-4 min-h-screen">
      {/* Date Tabs */}
      <div className="flex items-center gap-1 bg-[#1e2124] p-1 rounded-lg overflow-x-auto no-scrollbar">
        {dates.map(d => (
          <button
            key={d.iso}
            onClick={() => setActiveDate(d)}
            className={`flex flex-col items-center justify-center min-w-[80px] py-1.5 rounded-md transition-all ${
              activeDate.iso === d.iso
                ? "bg-[#2a2d32] text-[#f7b916]"
                : "text-[#9ba3af] hover:bg-white/5"
            }`}
          >
            <span className="text-[10px] font-black uppercase tracking-widest">{d.day}</span>
            <span className="text-[15px] font-black">{d.date}</span>
          </button>
        ))}
      </div>

      {/* Sport Categories */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {SPORTS.map(s => {
          const Icon = s.icon;
          return (
            <button
              key={s.value}
              onClick={() => setSearchParams({ sport: s.value })}
              className={`flex flex-col items-center justify-center min-w-[90px] h-20 rounded-xl transition-all border relative ${
                selectedSport === s.value
                  ? "bg-[#1e2124] border-[#f7b916] text-[#f7b916]"
                  : "bg-[#16181a] border-white/5 text-[#9ba3af] hover:bg-[#1e2124]"
              }`}
            >
              {s.value === "live" && liveCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
              )}
              <Icon className={`w-7 h-7 mb-1 ${selectedSport === s.value ? "text-[#f7b916]" : "text-[#f7b916]/50"}`} />
              <span className="text-[10px] font-black uppercase tracking-tighter">{s.name}</span>
              {s.value === "live" && liveCount > 0 && (
                <span className="text-[9px] font-black text-red-400">{liveCount} live</span>
              )}
            </button>
          );
        })}
        <button
          onClick={() => setSearchParams({})}
          className={`flex flex-col items-center justify-center min-w-[90px] h-20 rounded-xl transition-all border ${
            !searchParams.has("sport") && !searchParams.has("league")
              ? "bg-[#1e2124] border-[#f7b916] text-[#f7b916]"
              : "bg-[#16181a] border-white/5 text-[#9ba3af] hover:bg-[#1e2124]"
          }`}
        >
          <LayoutGrid className={`w-7 h-7 mb-2 ${!searchParams.has("sport") && !searchParams.has("league") ? "text-[#f7b916]" : "text-[#f7b916]/50"}`} />
          <span className="text-[10px] font-black uppercase tracking-tighter">All</span>
        </button>
      </div>

      {/* Match List */}
      <div className="bg-[#1e2124] rounded-xl border border-white/5">
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-black uppercase tracking-widest text-[#f7b916]">
              {matches.length > 0 && routeLeagueId
                ? matches[0].league_name
                : selectedLeague
                ? selectedLeague
                : selectedSport === "live"
                ? "Live Now"
                : activeDate.day === "Today"
                ? "Today's Matches"
                : `${activeDate.day} ${activeDate.date}`}
            </h2>
            {matches.length > 0 && (
              <span className="text-[11px] text-[#5c6269] font-bold">{matches.length} matches</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing || isFetching}
              className="p-1.5 rounded text-[#5c6269] hover:text-[#f7b916] transition-colors disabled:opacity-40"
              title="Refresh fixtures"
            >
              <RefreshCw className={`w-4 h-4 ${(isRefreshing || isFetching) ? "animate-spin" : ""}`} />
            </button>
            <div className="bg-[#16181a] rounded-md px-3 py-1.5 flex items-center gap-2 border border-white/5">
              <span className="text-[11px] font-bold text-white">1X2</span>
              <ChevronDown className="w-4 h-4 text-white/40" />
            </div>
          </div>
        </div>

        <div className="divide-y divide-white/5 bg-[#16181a] rounded-b-xl">
          {isLoading ? (
            <div className="p-8 space-y-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton width={42} height={42} radius="pill" />
                  <div className="flex-1 space-y-2">
                    <Skeleton height={14} radius={0.25} />
                    <Skeleton height={14} radius={0.25} />
                  </div>
                  <div className="flex gap-1">
                    <Skeleton width={54} height={40} radius={0.375} />
                    <Skeleton width={54} height={40} radius={0.375} />
                    <Skeleton width={54} height={40} radius={0.375} />
                  </div>
                </div>
              ))}
            </div>
          ) : matches.length === 0 ? (
            <div className="p-16 text-center">
              <p className="text-[#9ba3af] font-bold text-sm">No matches for this selection</p>
              <p className="text-[#5c6269] text-xs mt-1">Try another date or sport</p>
              <button
                onClick={handleRefresh}
                className="mt-4 px-4 py-2 bg-[#f7b916] text-black text-xs font-black rounded-md hover:bg-[#f7b916]/90 transition-colors"
              >
                Load Fresh Data
              </button>
            </div>
          ) : (
            grouped.map(({ leagueName, leagueFlag, tier, items }) => (
              <div key={leagueName}>
                <div className="flex items-center gap-2 px-4 py-2 bg-[#1a1d21] border-b border-white/5">
                  {leagueFlag?.startsWith("http") ? (
                    <img src={leagueFlag} alt={leagueName} className="w-4 h-4 object-contain rounded-sm"
                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                  ) : (
                    <span className="text-[10px]">⚽</span>
                  )}
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#9ba3af]">
                    {leagueName}
                  </span>
                  {tier === 1 && (
                    <span className="text-[8px] font-black text-[#f7b916] bg-[#f7b916]/10 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                      TOP
                    </span>
                  )}
                  <span className="ml-auto text-[9px] text-[#5c6269]">{items.length}</span>
                </div>
                {items.map(match => <MatchRow key={match.id} match={match} />)}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Sports;
