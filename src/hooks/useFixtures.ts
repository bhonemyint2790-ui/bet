import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { normalizeFixtureRanking } from "@/lib/footballPriority";

export interface Fixture {
  id: string;
  sport: string;
  status: string;
  starting_at: string;
  home_team: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  home_logo?: string | null;
  away_logo?: string | null;
  league_name: string;
  league_flag: string;
  league_id?: number;
  priority_score: number;
  tier: number;
  odds_1?: string | number | null;
  odds_x?: string | number | null;
  odds_2?: string | number | null;
  odds_over?: string | number | null;
  odds_under?: string | number | null;
  odds_dc_1x?: string | number | null;
  odds_dc_12?: string | number | null;
  odds_dc_x2?: string | number | null;
  odds_dnb_1?: string | number | null;
  odds_dnb_2?: string | number | null;
  odds_btts_yes?: string | number | null;
  odds_btts_no?: string | number | null;
  odds_over_15?: string | number | null;
  odds_under_15?: string | number | null;
  odds_over_35?: string | number | null;
  odds_under_35?: string | number | null;
  totals_point?: number | null;
  overround?: number;
  time?: string;
  minute?: number | null;
  score_h?: number | null;
  score_a?: number | null;
}

interface UseFixturesOptions {
  sport?: string;
  status?: "live" | "upcoming" | "all";
  leagueId?: string;
  leagueName?: string;
  date?: string; // ISO date string (YYYY-MM-DD)
  limit?: number;
  refetchInterval?: number;
}

export function useFixtures(options: UseFixturesOptions = {}) {
  const {
    sport = "football",
    status = "all",
    leagueId,
    leagueName,
    date,
    limit,
    refetchInterval = 30000,
  } = options;

  const queryClient = useQueryClient();

  const queryKey = ["fixtures", sport, status, leagueId, leagueName, date, limit];

  const query = useQuery<Fixture[]>({
    queryKey,
    queryFn: async () => {
      let q = supabase
        .from("fixtures")
        .select("*")
        .order("priority_score", { ascending: false })
        .order("starting_at", { ascending: true });

      // Only filter by sport when explicitly not "all"
      // CRITICAL: many fixtures may have sport=null or sport='football'
      // Don't filter when sport is "all" or "live"
      if (sport && sport !== "all" && sport !== "live") {
        q = q.or(`sport.eq.${sport},sport.is.null`);
      }

      if (status === "live") {
        q = q.eq("status", "live");
      } else if (status === "upcoming") {
        // Upcoming means NOT finished and NOT live
        // We include common "not started" codes or matches with valid odds
        q = q.or("status.eq.upcoming,status.eq.NS,status.eq.TBD,status.eq.POST,odds_1.gt.0");
        const finishedList = '("finished","FT","AET","PEN","CANC","ABD","AWD","WO")';
        q = q.not("status", "in", finishedList);
        q = q.neq("status", "live");
      } else if (status === "all") {
        // In "all" mode, we still usually want to hide finished matches unless explicitly requested
        const finishedList = '("finished","FT","AET","PEN","CANC","ABD","AWD","WO")';
        q = q.not("status", "in", finishedList);
      }

      if (date) {
        // When a specific date is provided, show matches for that 24h window (UTC)
        const dayStart = new Date(`${date}T00:00:00Z`);
        const dayEnd = new Date(`${date}T23:59:59Z`);
        q = q
          .gte("starting_at", dayStart.toISOString())
          .lte("starting_at", dayEnd.toISOString());
      } else if (status === "upcoming") {
        // If no date and status is upcoming, show everything from NOW onwards
        q = q.gte("starting_at", new Date().toISOString());
      }

      if (leagueId) {
        q = q.eq("league_id", leagueId);
      }

      if (leagueName) {
        q = q.ilike("league_name", `%${leagueName}%`);
      }

      if (limit) {
        q = q.limit(limit);
      } else {
        // Default: show up to 1000 matches to capture all worldwide leagues and future matches
        q = q.limit(1000);
      }

      const { data, error } = await q;
      if (error) throw error;

      return (data || []).map((m: any) => {
        const homeLogo = m.home_logo || null;
        const awayLogo = m.away_logo || null;
        const leagueFlag = m.league_flag || null;

        return normalizeFixtureRanking({
          ...m,
          home_logo: homeLogo,
          away_logo: awayLogo,
          league_name: m.league_name || "Other",
          league_flag: leagueFlag,
          time: m.starting_at
            ? new Date(m.starting_at).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "--:--",
          // Normalize score fields
          score_h: m.score_h ?? m.home_score ?? null,
          score_a: m.score_a ?? m.away_score ?? null,
        });
      });
    },
    refetchInterval,
    staleTime: refetchInterval / 2,
  });

  // Real-time subscription
  useEffect(() => {
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;
    let retryCount = 0;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const connect = () => {
      const channelName = `fixtures-realtime-${sport}-${status}-${date || "all"}`;

      channel = supabase
        .channel(channelName)
        .on("postgres_changes", { event: "*", schema: "public", table: "fixtures" }, () => {
          queryClient.invalidateQueries({ queryKey: ["fixtures"] });
        })
        .subscribe((subStatus, err) => {
          if (subStatus === "SUBSCRIBED") {
            retryCount = 0;
          } else if (subStatus === "CHANNEL_ERROR" || subStatus === "TIMED_OUT") {
            console.error(`[Realtime] ${subStatus}:`, err);
            if (channel) {
              supabase.removeChannel(channel);
              channel = null;
            }
            const delay = Math.min(1000 * Math.pow(2, retryCount), 30000);
            retryCount++;
            retryTimeout = setTimeout(connect, delay);
          }
        });
    };

    connect();

    return () => {
      if (retryTimeout) clearTimeout(retryTimeout);
      if (channel) supabase.removeChannel(channel);
    };
  }, [queryClient, sport, status, date]);

  return query;
}

export function groupByLeague(matches: Fixture[]) {
  const map = new Map<
    string,
    { leagueName: string; leagueFlag: string; tier: number; priorityScore: number; items: Fixture[] }
  >();
  for (const m of matches) {
    const name = m.league_name || "Other";
    if (!map.has(name)) {
      map.set(name, {
        leagueName: name,
        leagueFlag: m.league_flag || "",
        tier: m.tier ?? 3,
        priorityScore: m.priority_score ?? 20,
        items: [],
      });
    }
    map.get(name)!.items.push(m);
    map.get(name)!.priorityScore = Math.max(map.get(name)!.priorityScore, m.priority_score ?? 20);
    map.get(name)!.tier = Math.min(map.get(name)!.tier, m.tier ?? 3);
  }
  return [...map.values()].sort(
    (a, b) =>
      a.tier - b.tier ||
      b.priorityScore - a.priorityScore ||
      a.leagueName.localeCompare(b.leagueName)
  );
}
