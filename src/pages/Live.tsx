import { useState } from "react";
import { ChevronDown, Wifi } from "lucide-react";
import { SPORTS } from "@/lib/constants";
import { useFixtures } from "@/hooks/useFixtures";
import MatchRow from "@/components/betting/MatchRow";
import { Skeleton } from "@/components/ui/skeleton";

const Live = () => {
  const [activeSport, setActiveSport] = useState("football");

  const { data: matches = [], isLoading } = useFixtures({
    sport: activeSport,
    status: "live",
    refetchInterval: 15000,
  });


  return (
    <div className="p-3 space-y-3 min-h-screen">
      {/* Live indicator */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          <span className="text-[11px] font-black uppercase tracking-widest text-red-500">Live Now</span>
          <span className="bg-red-500/10 text-red-500 text-[10px] font-black px-1.5 rounded-full">{matches.length}</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-[#5c6269]">
          <Wifi className="w-3 h-3 text-green-500" />
          <span>Real-time</span>
        </div>
      </div>

      {/* Sport Filter */}
      <div className="flex items-center gap-1 overflow-x-auto bg-[#1e2124] rounded-lg p-2 border border-white/5">
        {SPORTS.map((s) => (
          <button
            key={s.value}
            onClick={() => setActiveSport(s.value)}
            className={`flex flex-col items-center gap-1 px-3 py-1.5 min-w-[64px] text-xs rounded-md transition-all ${
              activeSport === s.value
                ? "text-[#f7b916] bg-[#f7b916]/10 border-b-2 border-[#f7b916]"
                : "text-[#9ba3af] hover:text-white hover:bg-white/5"
            }`}
          >
            <span className="text-lg"><s.icon /></span>
            <span className="font-bold tracking-tight">{s.name}</span>
          </button>
        ))}
      </div>

      {/* Market selectors */}
      <div className="grid grid-cols-2 gap-2">
        <button className="flex items-center justify-between bg-[#1e2124] border border-white/5 rounded-lg px-3 py-2 text-sm text-white">
          1x2 <ChevronDown className="w-4 h-4 text-[#5c6269]" />
        </button>
        <button className="flex items-center justify-between bg-[#1e2124] border border-white/5 rounded-lg px-3 py-2 text-sm text-white">
          Total (2.5) <ChevronDown className="w-4 h-4 text-[#5c6269]" />
        </button>
      </div>

      {/* Match list */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-3 bg-[#16181a] rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <Skeleton width={20} height={20} radius="rounded" />
                <Skeleton width={120} height={12} radius={0.25} />
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((j) => <Skeleton key={j} height={28} radius={0.375} />)}
              </div>
            </div>
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="p-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.02] flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">⚽</span>
          </div>
          <p className="text-[#9ba3af] font-bold text-sm">No live matches right now</p>
          <p className="text-[#5c6269] text-xs mt-1">Check back soon or visit Sports for upcoming matches</p>
        </div>
      ) : (
        <div className="space-y-2">
          {matches.map((m, i) => <MatchRow key={m.id || i} match={m} />)}
        </div>
      )}
    </div>
  );
};

export default Live;
