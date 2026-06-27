import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { callEdgeFunction } from "@/lib/edge";
import { FileText, Clock, CheckCircle, XCircle, AlertCircle, HelpCircle, Share2, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useState } from "react";
import TicketModal from "@/components/betting/TicketModal";

const statusMeta: Record<string, { label: string; color: string; Icon: any }> = {
  pending: { label: "Pending", color: "text-[#f7b916] bg-[#f7b916]/10", Icon: Clock },
  won: { label: "Won", color: "text-green-400 bg-green-400/10", Icon: CheckCircle },
  lost: { label: "Lost", color: "text-red-400 bg-red-400/10", Icon: XCircle },
  void: { label: "Void", color: "text-[#9ba3af] bg-white/5", Icon: HelpCircle },
  cashout: { label: "Cashed Out", color: "text-blue-400 bg-blue-400/10", Icon: AlertCircle },
};

const BetHistory = () => {
  const { user } = useAuth();
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [activeTicket, setActiveTicket] = useState<any>(null);
  const [ticketCode, setTicketCode] = useState("");

  const handleViewTicket = async (code: string) => {
    try {
      const data = await callEdgeFunction<{ success: boolean; ticket: any }>(
        "get-ticket",
        {
          body: { code },
        }
      );
      setActiveTicket(data.ticket);
      setShowTicketModal(true);
    } catch (err: any) {
      toast.error(err.message || "Failed to load ticket");
    }
  };

  const { data: bets = [], isLoading } = useQuery<any[]>({
    queryKey: ["bet-history", user?.id],
    queryFn: async () => {
      const authToken = localStorage.getItem("auth_token");
      const payload = await callEdgeFunction<{ data: any[] }>("bet-history", {
        token: authToken,
      });
      return payload.data || [];
    },
    enabled: !!user,
  });

  const totalStaked = bets.reduce((a, b) => a + parseFloat(b.stake || 0), 0);
  const totalWon = bets.filter((b) => b.status === "won").reduce((a, b) => a + parseFloat(b.potential_win || 0), 0);
  const pendingCount = bets.filter((b) => b.status === "pending").length;

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto mt-16 text-center">
        <p className="text-[#9ba3af] mb-4">Please sign in to view your bet history</p>
        <Link to="/login" className="px-6 py-3 bg-[#f7b916] text-black font-black rounded-xl text-sm">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-[#f7b916]" />
          <h1 className="text-xl font-black uppercase tracking-widest text-white">Bet History</h1>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total Staked", value: `TND ${totalStaked.toFixed(2)}`, color: "text-white" },
          { label: "Total Won", value: `TND ${totalWon.toFixed(2)}`, color: "text-green-400" },
          { label: "Pending", value: pendingCount.toString(), color: "text-[#f7b916]" },
        ].map((s) => (
          <div key={s.label} className="bg-[#1e2124] rounded-xl p-4 border border-white/5 text-center">
            <div className={`text-xl font-black tabular-nums ${s.color}`}>{s.value}</div>
            <div className="text-[10px] font-bold text-[#5c6269] uppercase mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* List */}
      <div className="bg-[#1e2124] rounded-xl border border-white/5 overflow-hidden">
        <div className="p-4 border-b border-white/5">
          <span className="text-[11px] font-black uppercase tracking-widest text-[#f7b916]">
            {bets.length} bets
          </span>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-[#5c6269] text-sm">Loading…</div>
        ) : bets.length === 0 ? (
          <div className="p-16 text-center">
            <FileText className="w-12 h-12 text-[#5c6269]/20 mx-auto mb-4" />
            <p className="text-[#9ba3af] font-bold">No bets yet</p>
            <p className="text-[#5c6269] text-xs mt-1">Start betting to see your history here</p>
            <Link to="/sports" className="mt-4 inline-block px-6 py-2 bg-[#f7b916] text-black font-black rounded-xl text-sm">
              Browse Sports
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {bets.map((bet) => {
              const meta = statusMeta[bet.status] || statusMeta.pending;
              const copyToClipboard = (text: string) => {
                navigator.clipboard.writeText(text);
                toast.success("Ticket code copied!");
              };

              return (
                <div key={bet.id} className="p-4 hover:bg-white/[0.02] transition-colors flex flex-col gap-3">
                  <div className="flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-white text-sm truncate">{bet.match_name}</div>
                      <div className="text-[10px] text-[#5c6269] mt-0.5 flex items-center gap-2">
                        <span className="text-[#9ba3af] font-mono bg-white/5 px-1.5 py-0.5 rounded">{bet.bet_code}</span>
                        <span>•</span>
                        <span className="text-[#9ba3af]">{bet.market}</span>
                        <span>•</span>
                        <span className="text-[#f7b916] font-bold">{bet.selection}</span>
                        <span>•</span>
                        <span>@{bet.odds}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-black text-white tabular-nums">TND {parseFloat(bet.stake).toFixed(2)}</div>
                      {bet.status === "won" && (
                        <div className="text-[11px] font-black text-green-400">+TND {parseFloat(bet.potential_win).toFixed(2)}</div>
                      )}
                    </div>
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${meta.color}`}>
                      <meta.Icon className="w-3 h-3" />
                      {meta.label}
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <div className="text-[10px] text-[#5c6269]">
                      {new Date(bet.created_at).toLocaleString("en-GB", { 
                        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" 
                      })}
                    </div>
                    <div className="flex items-center gap-4">
                      <button 
                        onClick={() => {
                          setTicketCode(bet.bet_code);
                          handleViewTicket(bet.bet_code);
                        }}
                        className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#f7b916] hover:text-white transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        View Ticket
                      </button>
                      <button 
                        onClick={() => copyToClipboard(bet.bet_code)}
                        className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#9ba3af] hover:text-white transition-colors"
                      >
                        <Share2 className="w-3 h-3" />
                        Share Code
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TicketModal 
        isOpen={showTicketModal} 
        onClose={() => setShowTicketModal(false)} 
        ticket={activeTicket} 
      />
    </div>
  );
};

export default BetHistory;
