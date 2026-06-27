import { Outlet, useLocation } from "react-router-dom";
import Header from "./Header";
import SportsSidebar from "./SportsSidebar";
import BetslipPanel from "@/components/betting/BetslipPanel";
import MobileBetslipDrawer from "@/components/betting/MobileBetslipDrawer";

const BETTING_PAGES = ["/live", "/sports"];

const Layout = () => {
  const { pathname } = useLocation();
  const isBettingPage = BETTING_PAGES.some(p => pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p + "?"));

  if (isBettingPage) {
    return (
      <div className="h-screen flex flex-col bg-[#1a1d21] text-white overflow-hidden">
        <Header />
        <div className="flex flex-1 overflow-hidden">
          {/* LEFT SIDEBAR */}
          <aside className="hidden lg:flex w-[220px] shrink-0 flex-col border-r border-white/[0.06] overflow-y-auto bg-[#1a1d21]">
            <SportsSidebar />
          </aside>

          {/* CENTER CONTENT */}
          <main className="flex-1 overflow-y-auto min-w-0">
            <Outlet />
          </main>

          {/* RIGHT BETSLIP - Desktop only */}
          <aside className="hidden lg:flex w-[290px] shrink-0 flex-col border-l border-white/[0.06] bg-[#1a1d21] overflow-y-auto">
            <BetslipPanel />
          </aside>
        </div>

        {/* MOBILE BETSLIP DRAWER */}
        <MobileBetslipDrawer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0d0f] text-white flex flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-white/5 py-6 text-center text-xs text-[#5c6269]">
        © {new Date().getFullYear()} Gagnant365. Official Betting Partner of AS Monaco. 18+
      </footer>
    </div>
  );
};

export default Layout;
