import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useFixtures } from "@/hooks/useFixtures";
import HeroCarousel from "@/components/HeroCarousel";
import SectionTitle from "@/components/SectionTitle";
import ProductCard from "@/components/ProductCard";
import GameCard from "@/components/casino/GameCard";
import MatchRow from "@/components/betting/MatchRow";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import sport from "@/assets/product-sport.png";
import casino from "@/assets/product-casino.png";
import liveCasino from "@/assets/product-live-casino.png";

const MatchListHeader = () => (
  <div className="hidden xl:flex items-center justify-end gap-1.5 p-2 bg-[#1e2124] border-b border-white/5">
    <div className="w-[218px] flex items-center justify-between bg-[#2a2d32] hover:bg-[#32363b] cursor-pointer px-3 py-1.5 rounded transition-colors">
      <span className="text-[11px] font-bold text-white">1x2</span>
      <ChevronDown className="w-3.5 h-3.5 text-white/50" />
    </div>
    <div className="w-[186px] flex items-center justify-between bg-[#2a2d32] hover:bg-[#32363b] cursor-pointer px-3 py-1.5 rounded transition-colors">
      <span className="text-[11px] font-bold text-white">Total</span>
      <ChevronDown className="w-3.5 h-3.5 text-white/50" />
    </div>
    <div className="w-8 ml-1" />
  </div>
);

const Home = () => {

  // Fetch upcoming matches (next matches in DB, any date)
  const { data: todayMatches = [] } = useFixtures({
    sport: "football",
    status: "upcoming",
    limit: 6,
  });

  // Fetch live matches
  const { data: liveMatches = [] } = useFixtures({
    sport: "football",
    status: "live",
    limit: 4,
  });

  // Fetch Casino Games
  const { data: homeCasinoGames = [] } = useQuery<any[]>({
    queryKey: ["home-casino-games"],
    queryFn: async () => {
      const { data } = await supabase
        .from("casino_games")
        .select("*")
        .eq("is_active", true)
        .eq("category", "slot")
        .order("priority", { ascending: false })
        .limit(6);
      return data || [];
    }
  });

  // Fetch Live Casino Games
  const { data: homeLiveGames = [] } = useQuery<any[]>({
    queryKey: ["home-live-games"],
    queryFn: async () => {
      const { data } = await supabase
        .from("casino_games")
        .select("*")
        .eq("is_active", true)
        .eq("category", "live_casino")
        .order("priority", { ascending: false })
        .limit(6);
      return data || [];
    }
  });

  return (
    <div className="pb-20">
      <div className="mb-10">
        <HeroCarousel />
      </div>

      <div className="px-4 lg:px-6">
        {/* Live matches strip */}
      {liveMatches.length > 0 && (
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              <SectionTitle title="Live Now" />
              <span className="bg-red-500/10 text-red-500 text-[10px] font-black px-2 py-0.5 rounded-full">
                {liveMatches.length}
              </span>
            </div>
            <Link to="/live" className="text-[11px] font-black text-[#f7b916] uppercase tracking-widest hover:underline">
              All Live →
            </Link>
          </div>
          <div className="bg-[#16181a] rounded-xl border border-white/5 overflow-hidden">
            <MatchListHeader />
            <div className="divide-y divide-white/5">
              {liveMatches.map((m) => <MatchRow key={m.id} match={m} />)}
            </div>
          </div>
        </section>
      )}

      {/* Today's matches */}
      {todayMatches.length > 0 && (
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <SectionTitle title="Upcoming Matches" />
            <Link to="/sports" className="text-[11px] font-black text-[#f7b916] uppercase tracking-widest hover:underline">
              All Sports →
            </Link>
          </div>
          <div className="bg-[#16181a] rounded-xl border border-white/5 overflow-hidden">
            <MatchListHeader />
            <div className="divide-y divide-white/5">
              {todayMatches.map((m) => <MatchRow key={m.id} match={m} />)}
            </div>
          </div>
        </section>
      )}

      <section className="mb-12">
        <SectionTitle title="Products" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 mt-4">
          <ProductCard label="Sport" img={sport} to="/sports" />
          <ProductCard label="Casino" img={casino} to="/casino" />
          <ProductCard label="Live Casino" img={liveCasino} to="/live-casino" />
        </div>
      </section>

      {homeCasinoGames.length > 0 && (
        <section className="mb-12">
          <SectionTitle title="Casino Games" more />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mt-6">
            {homeCasinoGames.map((g) => (
              <GameCard key={g.id} title={g.title} img={g.image_url} provider={g.provider} gameType={g.category} demoUrl={g.demo_url} />
            ))}
          </div>
        </section>
      )}

      {homeLiveGames.length > 0 && (
        <section className="mb-12">
          <SectionTitle title="Live Casino" more />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mt-6">
            {homeLiveGames.map((g) => (
              <GameCard key={g.id} title={g.title} img={g.image_url} provider={g.provider} gameType={g.category} demoUrl={g.demo_url} />
            ))}
          </div>
        </section>
      )}
    </div>
  </div>
);
};

export default Home;
