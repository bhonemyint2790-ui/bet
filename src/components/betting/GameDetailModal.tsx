import { useEffect, useState, useCallback } from "react";
import { Clock, TrendingUp, AlertCircle, Radio, MapPin, X, Shield, Target, Hash, Users } from "lucide-react";
import { useBetslip } from "@/context/BetslipContext";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { formatOdds } from "@/lib/utils";

export interface GameDetailProps {
  match: {
    id: string | number;
    home_team: string;
    away_team: string;
    home_logo?: string | null;
    away_logo?: string | null;
    home_score?: number;
    away_score?: number;
    score_h?: number;
    score_a?: number;
    starting_at?: string;
    status: string;
    league_name?: string;
    league_flag?: string | null;
    minute?: number | null;
    odds_1?: string | number | null;
    odds_x?: string | number | null;
    odds_2?: string | number | null;
    odds_over?: string | number;
    odds_under?: string | number;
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
    totals_point?: number;
    overround?: number;
    tier?: number;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const teamInitials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join("") || "FC";

const TeamCrest = ({ logo, name, size = "lg" }: { logo?: string | null; name: string; size?: "md" | "lg" }) => {
  const [failed, setFailed] = useState(false);
  const sizeClass = size === "lg" ? "w-16 h-16 text-sm" : "w-9 h-9 text-[10px]";

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt={name}
        className={`${sizeClass} rounded-full bg-[#101316] object-contain border border-white/15 shadow-xl`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className={`${sizeClass} rounded-full bg-[#20242a] border border-white/15 flex items-center justify-center font-black text-white/50 shadow-xl`}>
      {teamInitials(name)}
    </div>
  );
};



const parseOdds = (value: string | number | null | undefined): number => {
  if (value == null) return 0;
  const parsed = typeof value === "number" ? value : parseFloat(String(value));
  return !isNaN(parsed) && parsed > 0 ? parsed : 0;
};

// Derive additional markets from 1X2 odds
function deriveMarkets(match: GameDetailProps["match"]) {
  const o1 = parseOdds(match.odds_1);
  const oX = parseOdds(match.odds_x);
  const o2 = parseOdds(match.odds_2);
  const hasOdds = o1 > 0 && oX > 0 && o2 > 0;

  const markets: {
    key: string;
    label: string;
    icon: typeof Shield;
    options: { label: string; type: string; odds: string; market: string }[];
  }[] = [];

  // 1X2 always first
  markets.push({
    key: "1x2",
    label: "1X2",
    icon: Target,
    options: [
      { label: `${match.home_team} Win`, type: "Home", odds: formatOdds(match.odds_1), market: "1X2" },
      { label: "Draw", type: "Draw", odds: formatOdds(match.odds_x), market: "1X2" },
      { label: `${match.away_team} Win`, type: "Away", odds: formatOdds(match.odds_2), market: "1X2" },
    ],
  });

  // Over/Under 1.5 — only when real odds exist
  if (match.odds_over_15 && match.odds_under_15) {
    markets.push({
      key: "ou15",
      label: "Over/Under 1.5",
      icon: TrendingUp,
      options: [
        { label: "Over 1.5", type: "Over 1.5", odds: formatOdds(match.odds_over_15), market: "O/U 1.5" },
        { label: "Under 1.5", type: "Under 1.5", odds: formatOdds(match.odds_under_15), market: "O/U 1.5" },
      ],
    });
  }

  // Over/Under 2.5 — only when real odds exist
  if (match.odds_over && match.odds_under) {
    markets.push({
      key: "ou25",
      label: "Over/Under 2.5",
      icon: TrendingUp,
      options: [
        { label: "Over 2.5", type: "Over 2.5", odds: formatOdds(match.odds_over), market: "O/U 2.5" },
        { label: "Under 2.5", type: "Under 2.5", odds: formatOdds(match.odds_under), market: "O/U 2.5" },
      ],
    });
  }

  // Over/Under 3.5 — only when real odds exist
  if (match.odds_over_35 && match.odds_under_35) {
    markets.push({
      key: "ou35",
      label: "Over/Under 3.5",
      icon: TrendingUp,
      options: [
        { label: "Over 3.5", type: "Over 3.5", odds: formatOdds(match.odds_over_35), market: "O/U 3.5" },
        { label: "Under 3.5", type: "Under 3.5", odds: formatOdds(match.odds_under_35), market: "O/U 3.5" },
      ],
    });
  }

  // BTTS (Both Teams To Score) — only when real odds exist
  if (match.odds_btts_yes && match.odds_btts_no) {
    markets.push({
      key: "btts",
      label: "Both Teams To Score",
      icon: Hash,
      options: [
        { label: "Yes", type: "BTTS Yes", odds: formatOdds(match.odds_btts_yes), market: "BTTS" },
        { label: "No", type: "BTTS No", odds: formatOdds(match.odds_btts_no), market: "BTTS" },
      ],
    });
  }

  // Double Chance — strictly from database
  if (match.odds_dc_1x && match.odds_dc_12 && match.odds_dc_x2) {
    markets.push({
      key: "dc",
      label: "Double Chance",
      icon: Shield,
      options: [
        { label: "1 or Draw", type: "1X", odds: formatOdds(match.odds_dc_1x), market: "DC" },
        { label: "1 or 2", type: "12", odds: formatOdds(match.odds_dc_12), market: "DC" },
        { label: "Draw or 2", type: "X2", odds: formatOdds(match.odds_dc_x2), market: "DC" },
      ],
    });
  }

  // Draw No Bet — strictly from database
  if (match.odds_dnb_1 && match.odds_dnb_2) {
    markets.push({
      key: "dnb",
      label: "Draw No Bet",
      icon: Users,
      options: [
        { label: match.home_team, type: "DNB Home", odds: formatOdds(match.odds_dnb_1), market: "DNB" },
        { label: match.away_team, type: "DNB Away", odds: formatOdds(match.odds_dnb_2), market: "DNB" },
      ],
    });
  }

  return markets;
}

const GameDetailModal = ({ match, open, onOpenChange }: GameDetailProps) => {
  const { addSelection, selections, removeSelection } = useBetslip();
  const { user, profile } = useAuth();
  const [timeLeft, setTimeLeft] = useState("");
  const [canBet, setCanBet] = useState(true);
  const [activeMarketKey, setActiveMarketKey] = useState("1x2");

  const close = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  // Lock body scroll when open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // ESC key handler
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, close]);

  // Calculate time remaining
  useEffect(() => {
    const updateTimer = () => {
      const now = new Date().getTime();
      const isLive = match.status === "live" || match.status === "LIVE";

      // CRITICAL FIX: If live, always allow betting
      if (isLive) {
        setCanBet(true);
        setTimeLeft(`Live - ${match.minute ?? "?"}'`);
        return;
      }

      // If no starting_at data, assume upcoming — DO NOT default to closed
      if (!match.starting_at) {
        setCanBet(true);
        setTimeLeft("Upcoming");
        return;
      }

      const gameStart = new Date(match.starting_at).getTime();
      const diff = gameStart - now;

      // Only close betting if the match has EXPLICITLY started (diff <= 0 AND status is not upcoming)
      if (diff <= 0) {
        // Check if the match status explicitly indicates it's finished
        const finishedStatuses = ["finished", "FT", "AET", "PEN", "CANC", "ABD", "AWD", "WO", "PST", "SUSP"];
        if (finishedStatuses.includes(match.status)) {
          setCanBet(false);
          setTimeLeft("Match finished");
          return;
        }
        // Match time passed but not explicitly finished — could be starting soon or just started
        // Allow betting for live matches or recently started
        setCanBet(true);
        setTimeLeft("Starting soon");
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      if (days > 0) {
        setTimeLeft(`${days}d ${hours}h`);
      } else if (hours > 0) {
        setTimeLeft(`${hours}h ${mins}m`);
      } else {
        setTimeLeft(`${mins}m ${secs}s`);
      }

      setCanBet(true);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [match.starting_at, match.status, match.minute]);

  const handleBet = (market: string, type: string, odds: string) => {
    if (!user) {
      toast.error("Please sign in to place a bet");
      return;
    }
    if (!canBet) {
      toast.error("Betting is closed for this match");
      return;
    }

    const parsedValue = parseFloat(odds);
    if (isNaN(parsedValue) || parsedValue <= 0 || odds === "-") {
      toast.error("Invalid odds");
      return;
    }

    const id = `${match.id}-${market}-${type}`;
    const isSelected = selections.some(s => s.id === id);

    if (isSelected) {
      removeSelection(id);
      toast.info("Removed from betslip");
    } else {
      addSelection({
        id,
        matchId: match.id,
        matchName: `${match.home_team} vs ${match.away_team}`,
        market,
        type,
        value: parsedValue.toFixed(2),
      });
      toast.success(`Added to betslip: ${type} @ ${parsedValue.toFixed(2)}`);
    }
  };

  const homeScore = match.score_h ?? match.home_score ?? 0;
  const awayScore = match.score_a ?? match.away_score ?? 0;
  const isLive = match.status === "live" || match.status === "LIVE";
  
  const o1 = typeof match.odds_1 === "number" ? match.odds_1 : parseFloat(String(match.odds_1 ?? ""));
  const oX = typeof match.odds_x === "number" ? match.odds_x : parseFloat(String(match.odds_x ?? ""));
  const o2 = typeof match.odds_2 === "number" ? match.odds_2 : parseFloat(String(match.odds_2 ?? ""));
  const has1X2 = !isNaN(o1) && !isNaN(oX) && !isNaN(o2) && o1 > 0 && oX > 0 && o2 > 0;

  const markets = deriveMarkets(match);
  
  // CRITICAL FIX: Allow betting if ANY market has valid odds, not just 1X2
  // Check if at least one market has at least one valid option with real odds
  const hasAnyValidMarket = markets.some(m => m.options.some(opt => opt.odds !== "-"));
  
  const activeMarket = markets.find(m => m.key === activeMarketKey) || markets[0];

  if (!open) return null;

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm animate-in fade-in-0 duration-200"
        onClick={close}
        aria-label="Close modal"
      />

      {/* Modal content */}
      <div
        className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none"
      >
        <div
          className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#121212] border border-[#2a2a2a] rounded-xl shadow-2xl pointer-events-auto animate-in zoom-in-95 slide-in-from-bottom-4 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button — HIGHEST z-index, always visible */}
          <button
            onClick={close}
            className="absolute right-3 top-3 z-[110] w-8 h-8 rounded-full bg-black/60 hover:bg-white/15 border border-white/20 flex items-center justify-center text-white/70 hover:text-white transition-all"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-2 px-5 pt-5 pr-14">
            <h2 className="text-white text-lg font-bold">Match Centre</h2>
            {match.league_flag && (
              <img src={match.league_flag} alt={match.league_name} className="w-5 h-5 rounded-[1px]"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
            )}
            <span className="text-[11px] text-[#5c6269]">{match.league_name}</span>
          </div>
          <p className="text-[#9ba3af] text-sm px-5 mt-1">
            {match.home_team} vs {match.away_team}
          </p>

          <div className="space-y-4 text-white px-5 pb-5 mt-4">
            {/* Match Stage */}
            <div
              className="relative overflow-hidden rounded-lg border border-white/10 min-h-[260px]"
              style={{
                background:
                  "linear-gradient(180deg, rgba(18,18,18,0.95) 0%, rgba(15,48,31,0.94) 42%, rgba(16,77,43,0.98) 100%)",
              }}
            >
              <div className="absolute inset-x-0 top-0 h-12 bg-[repeating-linear-gradient(90deg,rgba(247,185,22,0.15)_0_14px,rgba(255,255,255,0.06)_14px_28px)]" />
              <div className="absolute left-8 right-8 bottom-6 h-28 rounded-[50%] border border-white/20" />
              <div className="absolute left-1/2 bottom-6 h-32 border-l border-white/20" />
              <div className="absolute left-12 right-12 bottom-0 h-36 border-x border-t border-white/20 rounded-t-full" />
              <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/45 to-transparent" />

              <div className="relative z-[1] grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-5 sm:p-7 min-h-[260px]">
                <div className="flex flex-col items-center text-center gap-3 min-w-0">
                  <TeamCrest logo={match.home_logo} name={match.home_team} />
                  <h3 className="text-base sm:text-xl font-black leading-tight max-w-[220px]">{match.home_team}</h3>
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/50">Home</span>
                </div>

                <div className="flex flex-col items-center gap-2 px-2 sm:px-6">
                  <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                    isLive ? "bg-red-500 text-white" : "bg-black/35 text-[#f7b916] border border-[#f7b916]/30"
                  }`}>
                    {isLive ? <Radio className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {isLive ? `Live ${match.minute != null ? `${match.minute}'` : ""}` : "Upcoming"}
                  </div>
                  <div className="flex items-center gap-3 sm:gap-5">
                    <span className="text-4xl sm:text-6xl font-black text-[#f7b916] tabular-nums">{isLive ? homeScore : "-"}</span>
                    <span className="text-white/35 font-black">:</span>
                    <span className="text-4xl sm:text-6xl font-black text-[#f7b916] tabular-nums">{isLive ? awayScore : "-"}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-white/60">
                    <MapPin className="w-3.5 h-3.5 text-[#f7b916]" />
                    <span className="font-bold">
                      {isLive
                        ? "Live match feed"
                        : match.starting_at
                        ? new Date(match.starting_at).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                          })
                        : "Kickoff pending"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-center text-center gap-3 min-w-0">
                  <TeamCrest logo={match.away_logo} name={match.away_team} />
                  <h3 className="text-base sm:text-xl font-black leading-tight max-w-[220px]">{match.away_team}</h3>
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/50">Away</span>
                </div>
              </div>
            </div>

            {/* Betting Timer & Status */}
            <div className={`rounded-lg p-4 flex items-center justify-between ${
              canBet && hasAnyValidMarket ? "bg-green-500/10 border border-green-500/20" : "bg-red-500/10 border border-red-500/20"
            }`}>
              <div className="flex items-center gap-2">
                <Clock className={`w-5 h-5 ${canBet && hasAnyValidMarket ? "text-green-500" : "text-red-500"}`} />
                <span className={`font-bold ${canBet && hasAnyValidMarket ? "text-green-500" : "text-red-500"}`}>
                  {!hasAnyValidMarket ? "Odds Unavailable" : canBet ? "Betting Open" : "Betting Closed"}
                </span>
              </div>
              <span className={`text-sm font-mono font-bold ${canBet && hasAnyValidMarket ? "text-green-400" : "text-red-400"}`}>
                {timeLeft}
              </span>
            </div>

            {!hasAnyValidMarket && canBet && (
              <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 flex items-start gap-2 mt-2">
                <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-yellow-200">
                  Markets are currently suspended or odds are unavailable for this match.
                </p>
              </div>
            )}

            {!canBet && !isLive && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-start gap-2 mt-2">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-200">
                  Betting is closed for this match. The game has ended.
                </p>
              </div>
            )}

            {/* Market Tabs — Full sportsbook experience */}
            <div className="flex gap-1 overflow-x-auto no-scrollbar border-b border-white/10 pb-0">
              {markets.map((m) => (
                <button
                  key={m.key}
                  onClick={() => setActiveMarketKey(m.key)}
                  className={`flex items-center gap-1.5 px-3 py-3 font-bold text-xs whitespace-nowrap transition-all border-b-2 ${
                    activeMarketKey === m.key
                      ? "text-[#f7b916] border-[#f7b916]"
                      : "text-[#9ba3af] border-transparent hover:text-white"
                  }`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              ))}
            </div>

            {/* Active Market Options */}
            {activeMarket && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-[#f7b916] flex items-center gap-2">
                  <activeMarket.icon className="w-4 h-4" />
                  {activeMarket.label}
                </h4>
                <div className={`grid gap-3 ${
                  activeMarket.options.length === 2 ? "grid-cols-2" : "grid-cols-3"
                }`}>
                  {activeMarket.options.map((opt) => {
                    const selectionId = `${match.id}-${opt.market}-${opt.type}`;
                    const isSelected = selections.some(s => s.id === selectionId);
                    const isDisabled = !canBet || opt.odds === "-";

                    return (
                      <button
                        key={opt.type}
                        onClick={() => handleBet(opt.market, opt.type, opt.odds)}
                        disabled={isDisabled}
                        className={`p-3 rounded-lg border transition-all ${
                          isSelected
                            ? "bg-[#f7b916]/15 border-[#f7b916] ring-1 ring-[#f7b916]/30"
                            : isDisabled
                            ? "opacity-50 cursor-not-allowed border-white/5 bg-[#1a1a1a]"
                            : "border-white/10 hover:border-[#f7b916] hover:bg-[#1a1a1a] bg-[#161616]"
                        }`}
                      >
                        <div className="text-xs text-[#9ba3af] mb-1 truncate">{opt.label}</div>
                        <div className={`text-lg font-black ${
                          isSelected ? "text-[#f7b916]" : "text-[#f7b916]"
                        }`}>
                          {opt.odds}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Margin Info */}
            {match.overround && (
              <div className="bg-[#1a1a1a] rounded-lg p-3 flex items-center gap-2 text-xs text-[#9ba3af]">
                <TrendingUp className="w-4 h-4" />
                <span>Overround: {Number(match.overround).toFixed(1)}%</span>
              </div>
            )}

            {/* Balance Info */}
            <div className="bg-[#1a1a1a] rounded-lg p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[#9ba3af]">Your Balance:</span>
                <span className="font-bold text-[#f7b916]">TND {(profile?.balance ?? 0).toFixed(2)}</span>
              </div>
              {!user && (
                <p className="text-xs text-red-400">Sign in to place bets</p>
              )}
              {user && (
                <button
                  onClick={close}
                  className="w-full bg-[#f7b916] text-black font-bold py-2.5 rounded-lg hover:bg-[#e6a40e] transition-colors"
                >
                  Close & View Betslip
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default GameDetailModal;
