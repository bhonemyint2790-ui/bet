import { createContext, useContext, useState, useEffect } from "react";

export interface Selection {
  id: string;
  matchId: string | number;
  matchName: string;
  market: string;    // "1X2", "O/U"
  type: string;      // "Home", "Draw", "Away", "Over 2.5", "Under 2.5"
  value: string;     // odds
}

interface BetslipContextType {
  selections: Selection[];
  addSelection: (selection: Selection) => void;
  removeSelection: (id: string) => void;
  clearBetslip: () => void;
  isSelected: (id: string) => boolean;
  totalOdds: number;
}

const BetslipContext = createContext<BetslipContextType | undefined>(undefined);

export const BetslipProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selections, setSelections] = useState<Selection[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("betslipSelections");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setSelections(parsed);
      }
    } catch { setSelections([]); }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("betslipSelections", JSON.stringify(selections));
    } catch {}
  }, [selections]);

  const addSelection = (selection: Selection) => {
    setSelections((prev) => {
      // Toggle off if already selected
      if (prev.find((s) => s.id === selection.id)) {
        return prev.filter((s) => s.id !== selection.id);
      }
      // Replace same match+market (only one selection per market per match)
      const filtered = prev.filter((s) => !s.id.startsWith(`${selection.matchId}-${selection.market}-`));
      return [...filtered, selection];
    });
  };

  const removeSelection = (id: string) =>
    setSelections((prev) => prev.filter((s) => s.id !== id));

  const clearBetslip = () => {
    setSelections([]);
    try { localStorage.removeItem("betslipSelections"); } catch {}
  };

  const isSelected = (id: string) => selections.some((s) => s.id === id);

  const totalOdds =
    selections.length > 0
      ? parseFloat(
          selections.reduce((acc, s) => acc * (parseFloat(s.value) || 1), 1).toFixed(2)
        )
      : 0;

  return (
    <BetslipContext.Provider
      value={{ selections, addSelection, removeSelection, clearBetslip, isSelected, totalOdds }}
    >
      {children}
    </BetslipContext.Provider>
  );
};

export const useBetslip = () => {
  const context = useContext(BetslipContext);
  if (!context) throw new Error("useBetslip must be used within a BetslipProvider");
  return context;
};
