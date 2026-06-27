import { Home, Play, Trophy, Sprout, Gamepad2 } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

const MainTabs = () => {
  const location = useLocation();

  const { data: liveCount = 0 } = useQuery({
    queryKey: ["live-count"],
    queryFn: async () => {
      const { count } = await supabase
        .from("fixtures")
        .select("*", { count: "exact", head: true })
        .eq("status", "live");
      return count || 0;
    },
    refetchInterval: 30_000,
  });

  const tabs = [
    { label: "Home", icon: Home, path: "/" },
    { label: "Live", icon: Play, path: "/live", badge: liveCount > 0 ? liveCount : undefined },
    { label: "Sports", icon: Trophy, path: "/sports" },
    { label: "Casino", icon: Sprout, path: "/casino" },
    { label: "Live Casino", icon: Gamepad2, path: "/live-casino" },
  ];

  return (
    <div className="sticky top-[60px] z-40 bg-surface/95 backdrop-blur-md border-b border-border/50 shadow-sm">
      <div className="max-w-[1400px] mx-auto px-4">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => {
            const isActive = location.pathname === tab.path;
            const Icon = tab.icon;
            return (
              <Link
                key={tab.path}
                to={tab.path}
                className={`relative flex items-center gap-2 px-6 py-3 text-[11px] font-bold uppercase tracking-widest transition-all duration-300 ${
                  isActive
                    ? "text-primary border-b-2 border-primary bg-primary/5"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface-2/50"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "animate-pulse" : ""}`} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="ml-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground animate-in fade-in zoom-in">
                    {tab.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MainTabs;
