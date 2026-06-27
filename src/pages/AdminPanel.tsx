import { useState, useEffect, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { callEdgeFunction } from "@/lib/edge";
import { 
  Users, 
  Search, 
  ArrowRightLeft, 
  History, 
  TrendingUp, 
  ShieldCheck,
  UserPlus,
  Wallet,
  Loader2,
  Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";

interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  role: string;
  balance: number;
}

interface Transaction {
  id: string;
  created_at: string;
  amount: number;
  type: string;
  description: string;
  user_id: string;
}

const AdminPanel = () => {
  const { profile, token, isSuperAdmin, isAdmin, isAgent, transferBalance } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [transferLoading, setTransferLoading] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  
  // Transfer Form State
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [amount, setAmount] = useState("");
  const [transferType, setTransferType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [description, setDescription] = useState("");
  const [stats, setStats] = useState({ newUsers: 0, volume: 0 });
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("client");
  const [newInitialBalance, setNewInitialBalance] = useState("");

  useEffect(() => {
    if (isAdmin || isSuperAdmin || isAgent) {
      fetchRecentTransactions();
      searchUsers("");
      fetchStats();
    }
  }, [isAdmin, isSuperAdmin, isAgent]);

  const adminRequest = async <T,>(body: Record<string, any>) => {
    if (!token) throw new Error("Not authenticated");
    return callEdgeFunction<T>("admin-users", { body, token });
  };

  const fetchStats = async () => {
    try {
      const data = await adminRequest<{ stats: { newUsers: number; volume: number | string } }>({ action: "stats" });
      setStats({
        newUsers: Number(data.stats?.newUsers || 0),
        volume: Number(data.stats?.volume || 0),
      });
    } catch (err) {
      console.error("Failed to fetch stats:", err);
    }
  };

  const searchUsers = async (query: string) => {
    setLoading(true);
    try {
      const data = await adminRequest<{ users: Profile[] }>({
        action: "list",
        search: query,
        limit: 50,
      });
      setUsers((data.users || []).map((u) => ({ ...u, balance: Number(u.balance || 0) })));
    } catch (err: any) {
      toast.error("Failed to fetch users: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentTransactions = async () => {
    try {
      const data = await adminRequest<{ transactions: Transaction[] }>({
        action: "transactions",
        limit: 20,
      });
      setTransactions((data.transactions || []).map((t) => ({ ...t, amount: Number(t.amount || 0) })));
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleTransfer = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedUser || !amount) return;

    setTransferLoading(true);
    const res = await transferBalance(selectedUser.id, parseFloat(amount), transferType);
    setTransferLoading(false);

    if (res.success) {
      toast.success(`Successfully transferred ${amount} TND to ${selectedUser.username}`);
      setAmount("");
      setDescription("");
      setSelectedUser(null);
      fetchRecentTransactions();
      searchUsers(searchQuery);
    } else {
      toast.error(res.error || "Transfer failed");
    }
  };

  const handleUpdateRole = async (userId: string, newRole: string) => {
    if (userId === profile?.id && profile?.role === "super_admin" && newRole !== "super_admin") {
      if (!confirm("Are you sure you want to demote yourself? You will lose superadmin access.")) {
        return;
      }
    }
    try {
      await adminRequest({
        action: "update_role",
        targetUserId: userId,
        role: newRole,
      });
      toast.success("Role updated successfully");
      searchUsers(searchQuery);
      if (selectedUser?.id === userId) {
        setSelectedUser(prev => prev ? { ...prev, role: newRole } : null);
      }
    } catch (err: any) {
      toast.error("Failed to update role: " + err.message);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!newUsername || !newPassword) return;

    setCreateLoading(true);
    try {
      const data = await adminRequest<{ user: Profile }>({
        action: "create_user",
        username: newUsername,
        password: newPassword,
        role: newRole,
        initialBalance: parseFloat(newInitialBalance) || 0,
      });

      toast.success(`Created ${data.user?.role || newRole}: ${data.user?.username || newUsername}`);
      setNewUsername("");
      setNewPassword("");
      setNewRole("client");
      setNewInitialBalance("");
      searchUsers(searchQuery);
      fetchStats();
    } catch (err: any) {
      toast.error("Failed to create user: " + err.message);
    } finally {
      setCreateLoading(false);
    }
  };

  if (!isAdmin && !isSuperAdmin && !isAgent) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
        <ShieldCheck className="w-16 h-16 text-red-500 mb-4" />
        <h1 className="text-2xl font-black text-white mb-2 uppercase">Access Denied</h1>
        <p className="text-[#9ba3af] max-w-md">
          You do not have the required permissions to access the management panel. 
          Please contact support if you believe this is an error.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-white uppercase tracking-tighter flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-[#f7b916]" />
            Management Panel
          </h1>
          <p className="text-[#9ba3af] text-sm mt-1">
            Logged in as <span className="text-[#f7b916] font-bold uppercase">{profile?.role?.replace("_", " ")}</span>
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="bg-[#1e2124] border border-white/5 rounded-xl px-4 py-2 flex items-center gap-3">
            <Wallet className="w-5 h-5 text-[#f7b916]" />
            <div>
              <div className="text-[10px] text-[#5c6269] uppercase font-bold">Your Balance</div>
              <div className="text-lg font-black text-white tabular-nums">
                TND {profile?.balance.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: User Search & Selection */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-[#16181a] border-white/5 shadow-2xl">
            <CardHeader>
              <CardTitle className="text-white uppercase flex items-center gap-2">
                <Users className="w-5 h-5 text-[#f7b916]" />
                User Management
              </CardTitle>
              <CardDescription className="text-[#5c6269]">
                Search and select a user to manage their account or transfer funds.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative mb-6">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5c6269]" />
                <Input
                  className="pl-10 bg-[#1e2124] border-white/5 text-white placeholder:text-[#5c6269] focus:border-[#f7b916]/50 transition-all"
                  placeholder="Search by username..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    searchUsers(e.target.value);
                  }}
                />
              </div>

              <div className="space-y-2">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 text-[#f7b916] animate-spin" />
                  </div>
                ) : users.length > 0 ? (
                  users.map((u) => (
                    <div 
                      key={u.id}
                      onClick={() => setSelectedUser(u)}
                      className={`flex items-center justify-between p-4 rounded-xl cursor-pointer transition-all border ${
                        selectedUser?.id === u.id 
                        ? "bg-[#f7b916]/10 border-[#f7b916]/50 shadow-[0_0_20px_rgba(247,185,22,0.1)]" 
                        : "bg-[#1e2124]/50 border-white/5 hover:border-white/10 hover:bg-[#1e2124]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="w-10 h-10 border border-white/10">
                          <AvatarFallback className="bg-[#f7b916] text-black font-black uppercase">
                            {u.username?.slice(0, 2) || "U"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-black text-white text-sm uppercase">{u.username || "Unknown"}</div>
                          <div className="text-[10px] text-[#5c6269] font-bold uppercase">{u.role}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-white tabular-nums">TND {u.balance.toLocaleString()}</div>
                        <div className="text-[10px] text-[#5c6269] font-bold">CURRENT BALANCE</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 text-[#5c6269]">
                    <Users className="w-12 h-12 mx-auto mb-2 opacity-20" />
                    <p>No users found matching your search</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="bg-[#16181a] border-white/5">
              <CardContent className="pt-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center">
                  <UserPlus className="w-6 h-6 text-blue-500" />
                </div>
                <div>
                  <div className="text-2xl font-black text-white">{stats.newUsers}</div>
                  <div className="text-[10px] text-[#5c6269] uppercase font-bold tracking-wider">New Registrations (24h)</div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-[#16181a] border-white/5">
              <CardContent className="pt-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-green-500" />
                </div>
                <div>
                  <div className="text-2xl font-black text-white">{stats.volume.toFixed(2)}</div>
                  <div className="text-[10px] text-[#5c6269] uppercase font-bold tracking-wider">Total Volume (24h)</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {isSuperAdmin && (
            <Card className="bg-[#16181a] border-white/5 border-l-4 border-l-[#f7b916]">
              <CardHeader>
                <CardTitle className="text-white uppercase flex items-center gap-2 text-sm">
                  <Zap className="w-4 h-4 text-[#f7b916]" />
                  System Controls
                </CardTitle>
                <CardDescription className="text-[#5c6269]">
                  Manage background services and manual data synchronization.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-4">
                  <Button 
                    onClick={async () => {
                      setLoading(true);
                      try {
                        const res = await fetch(
                          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-fixtures?force=true`,
                          { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY } }
                        );
                        if (res.ok) toast.success("Matches sync triggered successfully");
                        else throw new Error("Sync failed");
                      } catch (err: any) {
                        toast.error("Sync error: " + err.message);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    disabled={loading}
                    className="bg-[#1e2124] hover:bg-[#252830] text-[#f7b916] border border-[#f7b916]/30 font-bold uppercase text-xs h-10"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 mr-2" />}
                    Sync Matches Now
                  </Button>
                  
                  <Button 
                    variant="outline"
                    className="border-white/5 text-[#5c6269] hover:text-white uppercase text-xs font-bold h-10"
                    onClick={() => toast.info("Auto-sync is active (5m interval)")}
                  >
                    Auto-Sync: ON
                  </Button>
                </div>

                <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-4 border-t border-white/5">
                  <Input
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="username"
                    className="bg-[#1e2124] border-white/5 text-white text-xs"
                  />
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="password"
                    className="bg-[#1e2124] border-white/5 text-white text-xs"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="bg-[#1e2124] border border-white/5 rounded-md px-3 py-2 text-xs text-white font-bold outline-none focus:border-[#f7b916]"
                  >
                    <option value="client">CLIENT</option>
                    <option value="agent">AGENT</option>
                    <option value="admin">ADMIN</option>
                    <option value="super_admin">SUPER ADMIN</option>
                  </select>
                  <Input
                    type="number"
                    step="0.01"
                    value={newInitialBalance}
                    onChange={(e) => setNewInitialBalance(e.target.value)}
                    placeholder="initial TND"
                    className="bg-[#1e2124] border-white/5 text-white text-xs"
                  />
                  <Button
                    type="submit"
                    disabled={createLoading || !newUsername || !newPassword}
                    className="bg-[#f7b916] hover:bg-[#ffd700] text-black font-black uppercase text-xs"
                  >
                    {createLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
                    Create
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Actions & History */}
        <div className="space-y-6">
          <Card className="bg-[#16181a] border-white/5 shadow-2xl sticky top-24">
            <CardHeader>
              <CardTitle className="text-white uppercase flex items-center gap-2 text-sm">
                <ArrowRightLeft className="w-4 h-4 text-[#f7b916]" />
                Transfer Funds
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedUser ? (
                <form onSubmit={handleTransfer} className="space-y-4">
                  <div className="p-3 rounded-xl bg-[#1e2124] border border-white/5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-1.5 h-10 rounded-full bg-[#f7b916]" />
                      <div>
                        <div className="text-[10px] text-[#5c6269] uppercase font-bold">User Information</div>
                        <div className="text-sm font-black text-white uppercase">{selectedUser.username}</div>
                        <div className="text-[9px] text-[#f7b916] font-bold uppercase">{selectedUser.role.replace("_", " ")}</div>
                      </div>
                    </div>
                    {isSuperAdmin && (
                      <select 
                        value={selectedUser.role}
                        onChange={(e) => handleUpdateRole(selectedUser.id, e.target.value)}
                        className="bg-[#16181a] border border-white/10 rounded px-2 py-1 text-[10px] text-white font-bold outline-none focus:border-[#f7b916]"
                      >
                        <option value="client">CLIENT</option>
                        <option value="agent">AGENT</option>
                        <option value="admin">ADMIN</option>
                        <option value="super_admin">SUPER ADMIN</option>
                      </select>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] text-[#5c6269] uppercase font-bold ml-1">Amount (TND)</label>
                    <Input
                      type="number"
                      step="0.01"
                      required
                      placeholder="0.00"
                      className="bg-[#1e2124] border-white/5 text-white"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </div>

                  <div className="flex gap-2 p-1 bg-[#1e2124] rounded-lg border border-white/5">
                    <button
                      type="button"
                      onClick={() => setTransferType('deposit')}
                      className={`flex-1 py-2 text-[10px] font-black uppercase rounded-md transition-all ${transferType === 'deposit' ? 'bg-green-500/20 text-green-500 border border-green-500/30' : 'text-[#5c6269] hover:text-white'}`}
                    >
                      Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransferType('withdrawal')}
                      className={`flex-1 py-2 text-[10px] font-black uppercase rounded-md transition-all ${transferType === 'withdrawal' ? 'bg-red-500/20 text-red-500 border border-red-500/30' : 'text-[#5c6269] hover:text-white'}`}
                    >
                      Withdrawal
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] text-[#5c6269] uppercase font-bold ml-1">Description (Optional)</label>
                    <Input
                      placeholder="e.g. Daily Top-up"
                      className="bg-[#1e2124] border-white/5 text-white text-xs"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>

                  <Button 
                    type="submit"
                    disabled={transferLoading || !amount}
                    className="w-full bg-[#f7b916] hover:bg-[#ffd700] text-black font-black uppercase h-12 shadow-lg shadow-[#f7b916]/10"
                  >
                    {transferLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <ArrowRightLeft className="w-4 h-4 mr-2" />
                        Execute Transfer
                      </>
                    )}
                  </Button>
                  
                  <Button 
                    type="button"
                    variant="ghost"
                    onClick={() => setSelectedUser(null)}
                    className="w-full text-[#5c6269] hover:text-white uppercase text-[10px] font-bold"
                  >
                    Cancel
                  </Button>
                </form>
              ) : (
                <div className="text-center py-12 border-2 border-dashed border-white/5 rounded-2xl">
                  <ArrowRightLeft className="w-8 h-8 mx-auto mb-3 text-[#5c6269] opacity-20" />
                  <p className="text-xs text-[#5c6269] uppercase font-bold px-4">
                    Select a user from the list to initiate a transfer
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-[#16181a] border-white/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-white uppercase flex items-center gap-2 text-[10px] tracking-widest font-bold">
                <History className="w-3 h-3 text-[#f7b916]" />
                Recent Transactions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {transactions.length > 0 ? (
                transactions.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                    <div className="flex flex-col">
                      <span className="text-[11px] text-white font-bold truncate max-w-[140px]">
                        {t.description}
                      </span>
                      <span className="text-[9px] text-[#5c6269]">
                        {new Date(t.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                    <span className={`text-[11px] font-black tabular-nums ${t.amount >= 0 ? "text-green-500" : "text-red-500"}`}>
                      {t.amount >= 0 ? "+" : ""}{t.amount.toFixed(2)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-[10px] text-[#5c6269] uppercase font-bold">
                  No activity found
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
