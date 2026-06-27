import { Star, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useBetslip } from "@/context/BetslipContext";
import GameDetailModal from "./GameDetailModal";
import type { Selection } from "@/context/BetslipContext";

export interface Match {
  id: string | number;
  home_team: string;
  away_team: string;
  home_logo?: string | null;
  away_logo?: string | null;
  home_score?: number;
  away_score?: number;
  score_h?: number;
  score_a?: number;
  time?: string;
  date?: string;
  starting_at?: string;
  status: string;
  league_name?: string;
  league_flag?: string | null;
  league_id?: number;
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
  totals_point?: number;
  minute?: number | null;
  overround?: number;
  tier?: number;
}

const LeagueFlag = ({ flag, name }: { flag?: string | null; name?: string }) => {
  if (flag) {
    return (
      <img
        src={flag}
        alt={name || "league"}
        className="w-4 h-3 object-cover rounded-[1px]"
        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
      />
    );
  }
  return <span className="text-[10px]">⚽</span>;
};

const teamInitials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join("") || "FC";

const TeamLogo = ({ logo, name, className = "w-5 h-5" }: { logo?: string | null; name: string; className?: string }) => {
  const [failed, setFailed] = useState(false);

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt={name}
        className={`object-contain ${className}`}
        onError={() => setFailed(true)}
      />
    );
  }

  // CLEAN NEUTRAL INITIALS — no gold/yellow placeholder icons
  return (
    <span className={`rounded-full bg-[#252830] border border-white/10 text-[8px] font-black text-white/50 flex items-center justify-center ${className}`}>
      {teamInitials(name)}
    </span>
  );
};

const OddsButton = ({
  label,
  value,
  onClick,
  active,
}: {
  label?: string;
  value: string | number | null | undefined;
  onClick?: () => void;
  active?: boolean;
}) => {
  const parsedValue = typeof value === 'number' ? value : parseFloat(String(value ?? ""));
  const displayValue = !isNaN(parsedValue) && parsedValue > 0 ? parsedValue.toFixed(2) : "-";

  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onClick) onClick();
      }}
      className={`flex flex-col items-center justify-center min-w-[54px] h-10 rounded-md border transition-all group/odd ${
        active
          ? "bg-[#f7b916] text-black border-[#f7b916] shadow-[0_0_15px_rgba(247,185,22,0.3)]"
          : "bg-[#1e2124] border-white/10 hover:bg-[#2a2e33] hover:border-[#f7b916]/50"
      }`}
    >
      {label && (
        <span className={`text-[10px] font-bold ${active ? "text-black/60" : "text-[#5c6269] group-hover/odd:text-[#f7b916]/70"}`}>
          {label}
        </span>
      )}
      <span className={`text-sm font-black tabular-nums ${active ? "text-black" : "text-[#f7b916]"}`}>
        {displayValue}
      </span>
    </button>
  );
};

// Additional compact odds display for extra markets
const CompactOddsBtn = ({
  label,
  value,
  onClick,
  active,
}: {
  label: string;
  value: string;
  onClick?: () => void;
  active?: boolean;
}) => (
  <button
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();
      if (onClick) onClick();
    }}
    className={`flex items-center gap-1.5 min-w-[80px] h-8 rounded-md border px-2 transition-all text-[11px] ${
      active
        ? "bg-[#f7b916] text-black border-[#f7b916] shadow-[0_0_10px_rgba(247,185,22,0.2)]"
        : "bg-[#1e2124] border-white/10 hover:bg-[#2a2e33] hover:border-[#f7b916]/50"
    }`}
  >
    <span className={`font-semibold truncate ${active ? "text-black/60" : "text-[#5c6269]"}`}>{label}</span>
    <span className={`font-black tabular-nums ml-auto ${active ? "text-black" : "text-[#f7b916]"}`}>{value}</span>
  </button>
);

const MatchRow = ({ match }: { match: Match }) => {
  const isLive = match.status === "live" || match.status === "LIVE";
  const { addSelection, removeSelection, selections } = useBetslip();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const homeScore = match.score_h ?? match.home_score ?? 0;
  const awayScore = match.score_a ?? match.away_score ?? 0;

  const matchDisplayName = `${match.home_team} vs ${match.away_team}`;

  const handleOddsClick = (market: string, type: string, value: string | number | null | undefined) => {
    if (!value || value === "-") return;
    const parsedValue = typeof value === 'number' ? value : parseFloat(String(value));
    if (isNaN(parsedValue) || parsedValue <= 0) return;
    const strValue = parsedValue.toFixed(2);
    const id = `${match.id}-${market}-${type}`;
    const selection: Selection = {
      id,
      matchId: match.id,
      matchName: matchDisplayName,
      market,
      type,
      value: strValue,
    };
    const isSelected = selections.some(s => s.id === id);
    if (isSelected) {
      removeSelection(id);
    } else {
      addSelection(selection);
    }
  };

  const o1 = typeof match.odds_1 === 'number' ? match.odds_1 : parseFloat(String(match.odds_1 ?? ""));
  const oX = typeof match.odds_x === 'number' ? match.odds_x : parseFloat(String(match.odds_x ?? ""));
  const o2 = typeof match.odds_2 === 'number' ? match.odds_2 : parseFloat(String(match.odds_2 ?? ""));
  const has1X2 = !isNaN(o1) && !isNaN(oX) && !isNaN(o2) && o1 > 0 && oX > 0 && o2 > 0;

  // Derive Double Chance strictly from database
  let dc1X = "-", dc12 = "-", dcX2 = "-";
  let hasDC = false;
  if (match.odds_dc_1x && match.odds_dc_12 && match.odds_dc_x2) {
    dc1X = parseFloat(String(match.odds_dc_1x)).toFixed(2);
    dc12 = parseFloat(String(match.odds_dc_12)).toFixed(2);
    dcX2 = parseFloat(String(match.odds_dc_x2)).toFixed(2);
    hasDC = true;
  }

  const matchTime = match.time ||
    (match.starting_at
      ? new Date(match.starting_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
      : "--:--");

  // Count available markets
  let marketCount = 0;
  if (has1X2) marketCount += 1;
  if (hasDC) marketCount += 1;
  if (match.odds_dnb_1 && match.odds_dnb_2) marketCount += 1;
  if (match.odds_over && match.odds_under) marketCount += 1;

  return (
    <div
      onClick={() => setDetailsOpen(true)}
      className="group flex flex-col sm:flex-row items-stretch gap-2 p-3 bg-[#16181a] hover:bg-[#1c1f22] border-b border-white/5 transition-all duration-200 cursor-pointer"
    >
      {/* Match Info Section */}
      <div className="flex flex-1 items-center gap-4 min-w-0">
        <div className="flex flex-col items-center justify-center min-w-[42px] gap-1 px-1">
          <div className="flex items-center gap-1">
            <div className="relative w-8 h-8 shrink-0">
              <TeamLogo logo={match.home_logo} name={match.home_team} className="absolute left-0 top-0 w-5 h-5" />
              <TeamLogo logo={match.away_logo} name={match.away_team} className="absolute bottom-0 right-0 w-5 h-5" />
            </div>
            {isLive ? (
              <span className="bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-sm animate-pulse">
                LIVE {match.minute != null ? `${match.minute}'` : ""}
              </span>
            ) : (
              <span className="text-[11px] font-bold text-[#5c6269] tabular-nums">{matchTime}</span>
            )}
          </div>
          <button
            onClick={(e) => e.stopPropagation()}
            className="text-[#5c6269]/50 hover:text-[#f7b916] transition-colors mt-1"
          >
            <Star className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 opacity-60">
            <LeagueFlag flag={match.league_flag} name={match.league_name} />
            <span className="text-[10px] text-[#5c6269] font-bold uppercase tracking-widest truncate">
              {match.league_name} {isLive && "• LIVE"}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold text-white/90 truncate">{match.home_team}</span>
              {isLive && <span className="text-[14px] font-black text-[#f7b916] tabular-nums ml-2">{homeScore}</span>}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold text-white/90 truncate">{match.away_team}</span>
              {isLive && <span className="text-[14px] font-black text-[#f7b916] tabular-nums ml-2">{awayScore}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Markets Section — Full sportsbook display */}
      <div className="flex items-center gap-3 sm:ml-4 mt-2 sm:mt-0 flex-wrap">
        {/* 1X2 Market */}
        <div className="flex gap-1">
          <OddsButton
            label="1"
            value={match.odds_1}
            onClick={() => handleOddsClick("1X2", "Home", match.odds_1)}
            active={selections.some(s => s.id === `${match.id}-1X2-Home`)}
          />
          <OddsButton
            label="X"
            value={match.odds_x}
            onClick={() => handleOddsClick("1X2", "Draw", match.odds_x)}
            active={selections.some(s => s.id === `${match.id}-1X2-Draw`)}
          />
          <OddsButton
            label="2"
            value={match.odds_2}
            onClick={() => handleOddsClick("1X2", "Away", match.odds_2)}
            active={selections.some(s => s.id === `${match.id}-1X2-Away`)}
          />
        </div>

        {/* Over/Under Market — visible on md+ (was hidden until xl) */}
        {match.odds_over && match.odds_under && (
          <div className="hidden md:flex gap-1 items-center px-3 border-l border-white/10">
            <div className="flex flex-col items-end mr-2">
              <span className="text-[9px] text-[#5c6269] font-black uppercase leading-none mb-0.5">O/U</span>
              <span className="text-[10px] text-white font-bold leading-none">{match.totals_point}</span>
            </div>
            <OddsButton
              value={match.odds_over}
              onClick={() => handleOddsClick("O/U", `Over ${match.totals_point}`, match.odds_over!)}
              active={selections.some(s => s.id === `${match.id}-O/U-Over ${match.totals_point}`)}
            />
            <OddsButton
              value={match.odds_under}
              onClick={() => handleOddsClick("O/U", `Under ${match.totals_point}`, match.odds_under!)}
              active={selections.some(s => s.id === `${match.id}-O/U-Under ${match.totals_point}`)}
            />
          </div>
        )}

        {/* Double Chance — visible on lg+ strictly from database */}
        {hasDC && (
          <div className="hidden lg:flex gap-1 items-center px-3 border-l border-white/10">
            <div className="flex flex-col items-end mr-2">
              <span className="text-[9px] text-[#5c6269] font-black uppercase leading-none mb-0.5">DC</span>
            </div>
            <CompactOddsBtn
              label="1X"
              value={dc1X}
              onClick={() => handleOddsClick("DC", "1X", dc1X)}
              active={selections.some(s => s.id === `${match.id}-DC-1X`)}
            />
            <CompactOddsBtn
              label="12"
              value={dc12}
              onClick={() => handleOddsClick("DC", "12", dc12)}
              active={selections.some(s => s.id === `${match.id}-DC-12`)}
            />
            <CompactOddsBtn
              label="X2"
              value={dcX2}
              onClick={() => handleOddsClick("DC", "X2", dcX2)}
              active={selections.some(s => s.id === `${match.id}-DC-X2`)}
            />
          </div>
        )}

        {/* More Markets indicator + expand */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setDetailsOpen(true);
          }}
          className="flex items-center justify-center gap-1 h-10 rounded-md bg-[#1e2124] hover:bg-[#2a2e33] border border-white/10 text-[#5c6269] hover:text-[#f7b916] transition-colors ml-1 px-2"
        >
          {marketCount > 0 && (
            <span className="text-[9px] font-black text-[#f7b916]/60">+{marketCount}</span>
          )}
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Game Detail Modal */}
      <GameDetailModal match={match} open={detailsOpen} onOpenChange={setDetailsOpen} />
    </div>
  );
};

export default MatchRow;
