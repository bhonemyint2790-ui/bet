import { X, CheckCircle, Clock, XCircle, HelpCircle, Share2 } from "lucide-react";
import { toast } from "sonner";

interface TicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: any;
}

const statusMeta: Record<string, { label: string; color: string; Icon: any }> = {
  pending: { label: "Pending", color: "text-[#f7b916] bg-[#f7b916]/10", Icon: Clock },
  won: { label: "Won", color: "text-green-400 bg-green-400/10", Icon: CheckCircle },
  lost: { label: "Lost", color: "text-red-400 bg-red-400/10", Icon: XCircle },
  void: { label: "Void", color: "text-[#9ba3af] bg-white/5", Icon: HelpCircle },
};

const TicketModal = ({ isOpen, onClose, ticket }: TicketModalProps) => {
  if (!isOpen || !ticket) return null;

  const meta = statusMeta[ticket.status] || statusMeta.pending;
  const selections = Array.isArray(ticket.selections) ? ticket.selections : [];

  const copyCode = () => {
    navigator.clipboard.writeText(ticket.code);
    toast.success("Ticket code copied!");
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#1e2124] w-full max-w-md rounded-2xl border border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="relative p-6 text-center border-b border-white/5 bg-white/[0.02]">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-[#5c6269] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex flex-col items-center gap-1">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#5c6269]">Betting Ticket</div>
            <div className="text-xl font-black text-white font-mono tracking-wider">{ticket.code}</div>
            <div className={`mt-2 flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase ${meta.color}`}>
              <meta.Icon className="w-3.5 h-3.5" />
              {meta.label}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
          {/* Selections */}
          <div className="space-y-3">
            {selections.map((s: any, idx: number) => (
              <div key={idx} className="bg-white/[0.02] border border-white/5 rounded-xl p-4">
                <div className="text-[10px] font-black text-[#5c6269] uppercase mb-1 truncate">
                  {s.matchName}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-sm font-black text-white">{s.type}</span>
                    <span className="text-[10px] font-bold text-[#f7b916]/60 uppercase tracking-widest">
                      {s.market}
                    </span>
                  </div>
                  <span className="text-lg font-black text-[#f7b916]">@{s.value || s.odds}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Details */}
          <div className="space-y-4 pt-4 border-t border-white/5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#5c6269] uppercase">Stake</span>
              <span className="text-sm font-black text-white italic tracking-widest">TND {parseFloat(ticket.stake).toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#5c6269] uppercase">Total Odds</span>
              <span className="text-sm font-black text-white italic tracking-widest">{ticket.total_odds}</span>
            </div>
            <div className="flex items-center justify-between p-4 bg-[#f7b916]/5 border border-[#f7b916]/10 rounded-xl">
              <span className="text-xs font-black text-[#f7b916] uppercase">Potential Win</span>
              <span className="text-lg font-black text-[#f7b916] italic tracking-widest">TND {parseFloat(ticket.potential_win).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white/[0.02] border-t border-white/5 flex gap-3">
          <button 
            onClick={copyCode}
            className="flex-1 flex items-center justify-center gap-2 bg-[#f7b916] hover:bg-[#f7b916]/90 text-black py-3.5 rounded-xl font-black uppercase italic tracking-widest text-[12px] transition-all"
          >
            <Share2 className="w-4 h-4" />
            Share Ticket
          </button>
        </div>
      </div>
    </div>
  );
};

export default TicketModal;
