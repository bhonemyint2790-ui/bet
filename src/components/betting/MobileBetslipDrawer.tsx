import { useState, useEffect } from "react";
import { useBetslip } from "@/context/BetslipContext";
import { useAuth } from "@/context/AuthContext";
import { X, Wallet, ChevronUp } from "lucide-react";
import BetslipPanel from "./BetslipPanel";

/**
 * Mobile-optimized betslip drawer with persistent wallet balance display.
 * Shows as a bottom sheet on mobile/tablet. Auto-opens when selections are added.
 */
const MobileBetslipDrawer = () => {
  const { selections } = useBetslip();
  const { profile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  // Auto-open drawer when selections are added
  useEffect(() => {
    if (selections.length > 0) {
      setIsOpen(true);
    }
  }, [selections]);

  return (
    <>
      {/* Floating balance + betslip button — always visible on mobile when logged in */}
      {!isOpen && (
        <div className="fixed bottom-6 right-4 z-[99] flex flex-col items-end gap-2 lg:hidden">
          {/* Balance chip */}
          {profile && (
            <div className="flex items-center gap-1.5 bg-[#1a1d21] border border-[#f7b916]/20 rounded-full px-3 py-1.5 shadow-lg">
              <Wallet className="w-3.5 h-3.5 text-[#f7b916]" />
              <span className="text-xs font-black text-[#f7b916]">
                TND {(profile.balance ?? 0).toFixed(2)}
              </span>
            </div>
          )}

          {/* Betslip count button — only when selections exist */}
          {selections.length > 0 && (
            <button
              onClick={() => setIsOpen(true)}
              className="w-14 h-14 rounded-full bg-[#f7b916] text-black flex items-center justify-center font-black text-lg shadow-xl hover:bg-[#f7b916]/90 transition-all animate-bounce"
            >
              {selections.length}
            </button>
          )}
        </div>
      )}

      {/* Bottom sheet drawer */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setIsOpen(false)}
          />

          {/* Drawer */}
          <div className="fixed bottom-0 left-0 right-0 z-[101] lg:hidden max-h-[90vh] bg-[#1a1d21] border-t border-white/10 rounded-t-2xl overflow-hidden flex flex-col">
            {/* Handle bar, balance & close */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 bg-[#1a1d21] shrink-0">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
                <span className="text-xs font-black uppercase tracking-widest text-white">
                  Betslip
                  {selections.length > 0 && (
                    <span className="ml-2 text-[#f7b916]">({selections.length})</span>
                  )}
                </span>
              </div>

              {/* Live balance always visible in drawer header */}
              {profile && (
                <div className="flex items-center gap-1.5 bg-[#f7b916]/10 border border-[#f7b916]/20 rounded-full px-3 py-1">
                  <Wallet className="w-3 h-3 text-[#f7b916]" />
                  <span className="text-[11px] font-black text-[#f7b916]">
                    TND {(profile.balance ?? 0).toFixed(2)}
                  </span>
                </div>
              )}

              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>

            {/* Betslip content */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              <BetslipPanel />
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default MobileBetslipDrawer;
