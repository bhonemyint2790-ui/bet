import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, Loader2, Info, Minus, Search, CheckCircle2, Copy, Ticket } from "lucide-react";
import { useBetslip } from "@/context/BetslipContext";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { callEdgeFunction } from "@/lib/edge";
import { supabase } from "@/lib/supabase";
import { sortFootballFixtures } from "@/lib/footballPriority";
import { formatOdds } from "@/lib/utils";
import { toast } from "sonner";
import TicketModal from "./TicketModal";

const BetslipPanel = () => {
  const { selections, removeSelection, clearBetslip, totalOdds, addSelection } = useBetslip();
  const isSelected = (id: string) => selections.some(s => s.id === id);
  const { user, profile, refreshProfile } = useAuth();
  const navigate  = useNavigate();

  const [stake,       setStake]       = useState("10");
  const [isPlacing,   setIsPlacing]   = useState(false);
  const [placedCode,  setPlacedCode]  = useState("");
  const [lookupCode,  setLookupCode]  = useState("");
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [isLooking,   setIsLooking]   = useState(false);
  const [showTicket,  setShowTicket]  = useState(false);
  const [activeTicket, setActiveTicket] = useState<any>(null);

  const { data: popularBets = [], isLoading: popularLoading } = useQuery({
    queryKey: ["popular-football-bets"],
    queryFn: async () => {
      const { data } = await supabase
        .from("fixtures")
        .select("*")
        .eq("sport", "football")
        .neq("status", "finished")
        .gt("odds_1", 0)
        .order("priority_score", { ascending: false })
        .order("starting_at", { ascending: true })
        .limit(12);

      return sortFootballFixtures(data || [])
        .slice(0, 6)
        .map(m => ({
          id: `popular-${m.id}`,
          matchId: m.id,
          match: `${m.home_team} vs ${m.away_team}`,
          market: "1X2",
          pick: "1",
          odds: formatOdds(m.odds_1),
        }))
        .filter(b => b.odds !== "-");
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const stakeNum      = parseFloat(stake) || 0;
  const potentialWin  = stakeNum * totalOdds;
  const balance       = profile?.balance ?? 0;
  const insufficient  = stakeNum > balance;

  // ── Place Bet ───────────────────────────────────────────────────────────
  const handlePlaceBet = async () => {
      if (!user)               { navigate("/login"); return; }
    if (!selections.length)  { toast.error("Add selections to your betslip"); return; }
    if (stakeNum <= 0)       { toast.error("Enter a valid stake"); return; }
    if (insufficient)        { toast.error(`Insufficient balance: TND ${balance.toFixed(2)}`); return; }

    // Removed hardcoded 500 TND limit - server enforces minimum stake (1.00 TND) and balance constraint
    // Users have full freedom to use their entire balance

    try {
      setIsPlacing(true);
      const authToken = localStorage.getItem("auth_token");
      const data = await callEdgeFunction<{ success: boolean; code: string; potential_win: number }>(
        "bet-place",
        {
          body: {
            selections: selections,
            stake: stakeNum,
            total_odds: totalOdds,
          },
          token: authToken,
        }
      );

      setPlacedCode(data.code);
      
      // Fetch the full ticket data for the modal
      const { data: ticketData } = await supabase
        .from("bet_codes")
        .select("*")
        .eq("code", data.code)
        .single();
      
      setActiveTicket(ticketData);
      setShowTicket(true);

      toast.success(`✅ Bet placed! Code: ${data.code}`);
      clearBetslip();
      await refreshProfile();
    } catch (err: any) {
      toast.error(err.message || "Failed to place bet");
    } finally {
      setIsPlacing(false);
    }
  };

  // ── Lookup Bet Code ─────────────────────────────────────────────────────
  const handleLookup = async () => {
    const code = lookupCode.trim().toUpperCase();
    if (!code) { toast.error("Enter a bet code"); return; }

    setIsLooking(true);
    setLookupResult(null);
    try {
      const { data: betData } = await supabase
        .from("bet_codes")
        .select("*")
        .eq("code", code)
        .single();
      
      if (!betData) throw new Error("Bet code not found");
      
      setLookupResult(betData);
      setActiveTicket(betData);
    } catch (err: any) {
      toast.error(err.message || "Bet code not found");
    } finally {
      setIsLooking(false);
    }
  };

  // ── Copy code to clipboard ──────────────────────────────────────────────
  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).then(() => toast.success("Code copied!")).catch(() => {});
  };

  return (
    <div className="flex flex-col h-full text-[13px]">

      {/* ── FAST CODE / LOOKUP ─────────────────────────────────── */}
      <div className="p-3 border-b border-white/[0.06] space-y-2">
        <div className="flex items-center gap-1.5">
          <Search className="w-3 h-3 text-[#f7b916]" />
          <span className="text-[11px] font-black uppercase tracking-widest text-white">Bet Code Lookup</span>
          <Info className="w-3 h-3 text-[#5c6269]" />
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={lookupCode}
            onChange={e => setLookupCode(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleLookup()}
            placeholder="G365-XXXXXXXX"
            className="flex-1 bg-[#252830] border border-white/[0.08] rounded py-1.5 px-2.5 text-[11px] text-white placeholder:text-[#5c6269] focus:outline-none focus:border-[#f7b916]/50 font-mono"
          />
          <button
            onClick={handleLookup}
            disabled={isLooking}
            className="px-3 py-1.5 bg-[#f7b916] text-black text-[10px] font-black rounded hover:bg-[#f7b916]/90 disabled:opacity-50 transition-all"
          >
            {isLooking ? <Loader2 className="w-3 h-3 animate-spin" /> : "Find"}
          </button>
        </div>

        {/* Lookup result */}
        {lookupResult && (
          <div className="bg-[#2a251a] border border-[#f7b916]/20 rounded p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-[#f7b916] font-black font-mono">{lookupResult.code}</span>
              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase ${
                lookupResult.status === "won"  ? "bg-[#f7b916]/20 text-[#f7b916]" :
                lookupResult.status === "lost" ? "bg-red-500/20 text-red-400"    :
                "bg-[#f7b916]/20 text-[#f7b916]"
              }`}>{lookupResult.status}</span>
            </div>
            <div className="text-[10px] text-[#9ba3af]">
              Stake: <span className="text-white font-bold">TND {parseFloat(lookupResult.stake).toFixed(2)}</span>
              {" · "} Win: <span className="text-[#f7b916] font-bold">TND {parseFloat(lookupResult.potential_win).toFixed(2)}</span>
            </div>
            <button 
              onClick={() => setShowTicket(true)}
              className="w-full mt-1 flex items-center justify-center gap-1.5 py-1.5 bg-[#f7b916]/10 hover:bg-[#f7b916]/20 text-[#f7b916] rounded text-[9px] font-black uppercase tracking-widest transition-all border border-[#f7b916]/10"
            >
              <Ticket className="w-3 h-3" />
              View Full Ticket
            </button>
          </div>
        )}
      </div>

      {/* ── BETSLIP ──────────────────────────────────────────────── */}
      <div className="border-b border-white/[0.06]">
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-[12px] font-black uppercase tracking-widest text-white">Betslip</span>
          {selections.length > 0 && (
            <Minus
              className="w-4 h-4 text-[#5c6269] cursor-pointer hover:text-white transition-colors"
              onClick={clearBetslip}
            />
          )}
        </div>

        {/* ── Placed code confirmation ── */}
        {placedCode && (
          <div className="mx-3 mb-2 bg-[#2a251a] border border-[#f7b916]/30 rounded p-2.5">
            <div className="flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#f7b916]" />
              <span className="text-[10px] font-black text-[#f7b916]">Bet Confirmed</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[12px] font-black text-white">{placedCode}</span>
              <div className="flex gap-2">
                <button onClick={() => setShowTicket(true)} className="text-[#5c6269] hover:text-[#f7b916] transition-colors" title="View Ticket">
                  <Ticket className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => copyCode(placedCode)} className="text-[#5c6269] hover:text-[#f7b916] transition-colors" title="Copy Code">
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-[9px] text-[#5c6269] mt-1">Share this code or view your digital ticket</p>
          </div>
        )}

        {selections.length === 0 ? (
          <div className="flex flex-col items-center py-8 px-4">
            <div className="w-12 h-12 rounded-lg bg-[#252830] flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-[#5c6269]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <p className="text-[12px] text-[#9ba3af] text-center">No selections in the betslip</p>
            <p className="text-[10px] text-[#5c6269] text-center mt-1">Click odds to add a selection</p>
          </div>
        ) : (
          <div className="px-3 pb-3 space-y-2">
            {/* Selections */}
            {selections.map(sel => (
              <div key={sel.id} className="bg-[#252830] rounded p-2.5 relative">
                <button
                  onClick={() => removeSelection(sel.id)}
                  className="absolute top-2 right-2 text-[#5c6269] hover:text-white transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <p className="text-[11px] font-bold text-white pr-5 truncate">{sel.matchName}</p>
                <p className="text-[10px] text-[#9ba3af] mt-0.5">{sel.market} · {sel.type}</p>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[11px] font-black text-[#f7b916]">{sel.value}</span>
                </div>
              </div>
            ))}

            {/* Stake */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#9ba3af]">Stake (TND)</span>
                {user && <span className="text-[10px] text-[#5c6269]">Balance: TND {balance.toFixed(2)}</span>}
              </div>
              <input
                type="number"
                value={stake}
                onChange={e => setStake(e.target.value)}
                min="1"
                className={`w-full bg-[#1a1d21] border rounded py-2 px-3 text-[13px] font-black text-white focus:outline-none transition-all ${
                  insufficient ? "border-red-500/50 focus:border-red-500" : "border-white/[0.08] focus:border-[#f7b916]/50"
                }`}
              />
              <div className="grid grid-cols-4 gap-1">
                {["5", "10", "25", "50"].map(v => (
                  <button
                    key={v}
                    onClick={() => setStake(prev => (parseFloat(prev || "0") + parseFloat(v)).toString())}
                    className="py-1 text-[10px] font-black bg-[#252830] hover:bg-[#2e3138] rounded transition-colors text-[#9ba3af] hover:text-white"
                  >
                    +TND {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-1 pt-1 border-t border-white/[0.06]">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9ba3af]">Selections</span>
                <span className="font-black text-white">{selections.length}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9ba3af]">Total odds</span>
                <span className="font-black text-white">{totalOdds.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9ba3af]">Potential win</span>
                <span className="font-black text-[#f7b916]">TND {potentialWin.toFixed(2)}</span>
              </div>
            </div>

            {/* CTA */}
            {user ? (
              <button
                onClick={handlePlaceBet}
                disabled={isPlacing || !selections.length || stakeNum <= 0 || insufficient}
                className={`w-full py-2.5 rounded font-black text-[13px] uppercase tracking-widest transition-all ${
                  insufficient
                    ? "bg-red-500/20 text-red-400 cursor-not-allowed"
                    : "bg-[#f7b916] text-black hover:bg-[#f7b916]/90 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(22,199,46,0.3)]"
                }`}
              >
                {isPlacing
                  ? <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                  : insufficient
                  ? "Insufficient Balance"
                  : "Place Bet"}
              </button>
            ) : (
              <button
                onClick={() => navigate("/login")}
                className="w-full py-2.5 rounded font-black text-[13px] uppercase tracking-widest bg-[#f7b916] text-black hover:bg-[#f7b916]/90 transition-all"
              >
                Sign In to Bet
              </button>
            )}
            <button onClick={clearBetslip} className="w-full py-1.5 text-[10px] text-[#5c6269] hover:text-white transition-colors">
              Clear betslip
            </button>
          </div>
        )}
      </div>

      {/* ── POPULAR BETS ─────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2 border-b border-white/[0.06]">
          <span className="text-[11px] font-black uppercase tracking-widest text-white">Popular Bets</span>
        </div>
        <div className="divide-y divide-white/[0.04]">
          {popularLoading && (
            <div className="px-3 py-4 text-[11px] text-[#5c6269]">Loading top football markets...</div>
          )}
          {!popularLoading && popularBets.length === 0 && (
            <div className="px-3 py-4 text-[11px] text-[#5c6269]">No top football markets available right now</div>
          )}
          {!popularLoading && popularBets.map((b, i) => {
            const id = b.id || `popular-${i}`;
            return (
              <div
                key={i}
                onClick={() => {
                  if (!isSelected(id)) {
                    addSelection({ id, matchId: b.matchId, matchName: b.match, market: b.market, type: b.pick, value: b.odds });
                  } else {
                    removeSelection(id);
                  }
                }}
                className={`flex items-center gap-2 px-3 py-2.5 hover:bg-white/[0.03] transition-colors cursor-pointer ${isSelected(id) ? "bg-white/[0.05]" : ""}`}
              >
                <div className="w-7 h-7 rounded-full bg-[#252830] flex items-center justify-center shrink-0">
                  <span className="text-xs">⚽</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold text-white truncate">{b.match}</p>
                  <p className="text-[10px] text-[#9ba3af]">{b.market} · {b.pick}</p>
                </div>
                <span className={`text-[12px] font-black shrink-0 ${isSelected(id) ? "text-[#f7b916]" : "text-white"}`}>
                  {b.odds}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <TicketModal 
        isOpen={showTicket}
        onClose={() => setShowTicket(false)}
        ticket={activeTicket}
      />
    </div>
  );
};

export default BetslipPanel;
