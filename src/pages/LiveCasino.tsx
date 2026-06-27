import { useState, useEffect } from "react";
import { callEdgeFunction } from "@/lib/edge";
import GameCard from "@/components/casino/GameCard";
import { Search, ChevronDown } from "lucide-react";

const providers = [
  "ALL",
  "PRAGMATIC PLAY",
  "ABSOLUTELY LIVE GAMING",
  "EZUGI",
  "EVOLUTION",
  "TVBET",
  "VIVOGAMING"
];

const LiveCasino = () => {
  const [active, setActive] = useState("ALL");

  const [tables, setTables] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTables = async () => {
      try {
        const response = await callEdgeFunction<any[]>('get-casino-games', { body: {} });
        // category in DB is 'live_casino', not 'live'
        const liveGames = response.filter((g: any) => g.category === 'live_casino');
        setTables(liveGames);
      } catch (err) {
        console.error('Failed to fetch tables:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchTables();
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#0f1113]">
      {/* Banner */}
      <div className="relative w-full aspect-[21/9] max-h-[400px] overflow-hidden">
        <img 
          src="https://images.unsplash.com/photo-1518893063132-36e46dbe2498?q=80&w=1200&auto=format&fit=crop" 
          className="w-full h-full object-cover" 
          alt="Monopoly Live" 
        />
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
           <div className="text-center">
              <h1 className="text-5xl font-black text-white italic uppercase tracking-tighter mb-4 drop-shadow-2xl">Monopoly Live</h1>
              <button className="bg-[#f7b916] text-black px-8 py-3 rounded-full font-black uppercase italic hover:scale-105 transition-transform shadow-xl">Play Now</button>
           </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Providers Filter */}
        <div className="flex items-center justify-between">
           <div className="text-[11px] font-black uppercase text-[#9ba3af] tracking-widest italic mb-2 ml-1">Providers</div>
        </div>
        
        <div className="flex items-center gap-2 bg-[#1e2124] p-1.5 rounded-lg border border-white/5 overflow-x-auto scrollbar-hide">
           {providers.map((p) => (
             <button
               key={p}
               onClick={() => setActive(p)}
               className={`px-4 py-2.5 rounded-md text-[10px] font-black uppercase tracking-tight transition-all whitespace-nowrap ${
                 active === p 
                 ? "bg-[#2d3136] text-white border border-white/10 shadow-lg" 
                 : "text-[#9ba3af] hover:text-white"
               }`}
             >
               {p}
             </button>
           ))}
           <button className="ml-auto p-2.5 text-[#9ba3af]">
             <ChevronDown className="w-4 h-4" />
           </button>
        </div>

        {/* Game Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3 pt-4">
          {tables.map((t, i) => (
            <GameCard key={t.id || i} title={t.title} img={t.image_url} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default LiveCasino;
