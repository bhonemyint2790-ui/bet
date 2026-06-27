import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Gift, Menu, ChevronDown, FileText, LogOut, Wallet, X, Zap, Trophy, Dice5, MonitorPlay, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const NAV_ITEMS = [
  { label: "Live", to: "/live", dot: true, icon: Zap },
  { label: "Sports", to: "/sports", icon: Trophy },
  { label: "Casino", to: "/casino", icon: Dice5 },
  { label: "Live Casino", to: "/live-casino", icon: MonitorPlay },
];

const Header = () => {
  const [time, setTime] = useState(new Date());
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, profile, loading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Close mobile menu on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const initials = (profile?.username || "U").slice(0, 2).toUpperCase();
  const displayName = profile?.username || "User";
  const balance = profile?.balance;

  return (
    <>
      <header className="w-full bg-[#16181a] border-b border-white/5 z-50 sticky top-0">
        <div className="flex items-center justify-between px-4 lg:px-6 h-16">
          {/* Logo */}
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center">
              <div className="flex flex-col">
                <span className="text-[#f7b916] font-black text-2xl leading-none italic tracking-tighter">GAGNANT</span>
                <span className="text-[#f7b916] font-black text-lg leading-none tracking-tighter -mt-1 ml-4">365</span>
              </div>
            </Link>

            <div className="hidden md:flex items-center gap-4 pl-6 border-l border-white/10">
              <div className="text-[10px] uppercase leading-tight tracking-tighter">
                <div className="text-[#5c6269] font-bold">Official Betting Partner</div>
                <div className="font-black text-white">of AS MONACO</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-[#f7b916] flex items-center justify-center shadow-[0_0_20px_rgba(247,185,22,0.2)]">
                <Gift className="w-6 h-6 text-black" />
              </div>
            </div>

            {/* Desktop Nav — real Links */}
            <nav className="hidden lg:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-4 py-2 rounded-lg text-[13px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                      active
                        ? "bg-[#f7b916] text-black"
                        : "text-[#9ba3af] hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {item.dot && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {/* Bet History */}
            <Link
              to="/bet-history"
              className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-white/5 transition-colors text-[#9ba3af] border border-white/5"
              title="Bet History"
            >
              <FileText className="w-5 h-5" />
            </Link>

            {user ? (
              <>
                {/* Balance chip */}
                <div className="hidden sm:flex items-center gap-1.5 bg-[#1e2124] border border-white/5 rounded-lg px-3 h-10">
                  <Wallet className="w-4 h-4 text-[#f7b916]" />
                  <span className="text-sm font-black text-white tabular-nums">
                    {loading ? (
                      <span className="opacity-50 animate-pulse">---.--</span>
                    ) : (
                      `TND ${(balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    )}
                  </span>
                </div>

                {/* User dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 px-3 h-10 rounded-lg hover:bg-white/5 transition-colors">
                      <Avatar className="w-8 h-8 border border-[#f7b916]/50">
                        <AvatarFallback className="bg-[#f7b916] text-black font-black text-sm">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <ChevronDown className="w-3.5 h-3.5 text-[#5c6269]" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60 bg-[#1e1e1e] border-[#333] text-white">
                    <div className="flex items-center gap-3 p-3 border-b border-[#333]">
                      <Avatar className="w-9 h-9 border border-[#f7b916]/50">
                        <AvatarFallback className="bg-[#f7b916] text-black font-black">{initials}</AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col min-w-0">
                        <span className="font-black text-sm truncate">{displayName}</span>
                        <span className="text-[11px] text-[#f7b916] font-bold">
                          {loading ? "Loading balance..." : `TND ${(balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                        </span>
                      </div>
                    </div>
                    
                    {(profile?.role === 'super_admin' || profile?.role === 'admin' || profile?.role === 'agent') && (
                      <DropdownMenuItem asChild className="cursor-pointer focus:bg-white/5 text-[#f7b916] hover:text-[#ffd700]">
                        <Link to="/admin" className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4" />
                          <span>Management</span>
                        </Link>
                      </DropdownMenuItem>
                    )}

                    <DropdownMenuItem asChild className="cursor-pointer focus:bg-white/5 text-[#9ba3af] hover:text-white">
                      <Link to="/bet-history" className="flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        <span>Bet History</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="bg-[#333]" />
                    <DropdownMenuItem
                      className="flex items-center gap-2 cursor-pointer focus:bg-white/5 text-red-400 hover:text-red-300"
                      onClick={handleLogout}
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => navigate("/login")}
                  className="bg-[#f7b916] hover:bg-[#ffd700] text-black font-black uppercase text-[11px] px-6 h-10 shadow-lg shadow-[#f7b916]/20 border-none rounded-lg"
                >
                  Sign In
                </Button>
                <Button
                  onClick={() => navigate("/register")}
                  variant="outline"
                  className="hidden sm:flex bg-transparent border border-[#333] text-[#9ba3af] hover:text-white hover:border-[#555] font-black uppercase text-[11px] px-4 h-10 rounded-lg"
                >
                  Register
                </Button>
              </div>
            )}

            <div className="hidden md:block text-[14px] font-black text-white tabular-nums min-w-[70px] text-right">
              {time.toLocaleTimeString("en-US", { hour12: false })}
            </div>

            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-lg hover:bg-white/5 transition-colors text-[#9ba3af]"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile nav drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)}>
          <div
            className="absolute right-0 top-0 h-full w-72 bg-[#16181a] border-l border-white/5 p-6 pt-20 flex flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {user && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#1e2124] border border-white/5 mb-4">
                <Avatar className="w-10 h-10 border border-[#f7b916]/50">
                  <AvatarFallback className="bg-[#f7b916] text-black font-black">{initials}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-black text-white">{displayName}</div>
                  <div className="text-[#f7b916] font-bold text-sm">
                    {loading ? "---.--" : `TND ${(balance ?? 0).toFixed(2)}`}
                  </div>
                </div>
              </div>
            )}

            {(profile?.role === 'super_admin' || profile?.role === 'admin' || profile?.role === 'agent') && (
              <Link
                to="/admin"
                className="flex items-center gap-3 px-4 py-3 rounded-xl font-black uppercase text-sm text-[#f7b916] hover:bg-white/5 transition-all"
              >
                <ShieldCheck className="w-5 h-5" />
                Management
              </Link>
            )}

            {NAV_ITEMS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl font-black uppercase text-sm transition-all ${
                    active ? "bg-[#f7b916] text-black" : "text-[#9ba3af] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.dot && <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />}
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </Link>
              );
            })}
            <Link
              to="/bet-history"
              className="flex items-center gap-3 px-4 py-3 rounded-xl font-black uppercase text-sm text-[#9ba3af] hover:bg-white/5 hover:text-white transition-all"
            >
              <FileText className="w-5 h-5" />
              Bet History
            </Link>
            <div className="mt-auto">
              {user ? (
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-500/10 font-black uppercase text-sm transition-all"
                >
                  <LogOut className="w-5 h-5" />
                  Sign Out
                </button>
              ) : (
                <div className="space-y-2">
                  <Link
                    to="/login"
                    className="w-full flex items-center justify-center px-4 py-3 rounded-xl bg-[#f7b916] text-black font-black uppercase text-sm"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="w-full flex items-center justify-center px-4 py-3 rounded-xl border border-[#333] text-[#9ba3af] font-black uppercase text-sm"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
