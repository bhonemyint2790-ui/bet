import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { callEdgeFunction } from "@/lib/edge";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  token: string | null;
  login: (identifier: string, password: string) => Promise<{ error?: string }>;
  register: (username: string, password: string) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  transferBalance: (receiverId: string, amount: number, type: "deposit" | "withdrawal") => Promise<{ success: boolean; balance?: number; error?: string }>;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isAgent: boolean;
}

export interface UserProfile {
  id: string;
  username: string | null;
  phone: string | null;
  full_name: string | null;
  avatar_url: string | null;
  balance: number;
  role: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("auth_token"));
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";
  const isSuperAdmin = profile?.role === "super_admin";
  const isAgent = profile?.role === "agent";

  // Initialize from token on mount
  useEffect(() => {
    const storedToken = localStorage.getItem("auth_token");
    if (storedToken) {
      setToken(storedToken);
      fetchProfile(storedToken);
    } else {
      setLoading(false);
    }
  }, []);

  // Subscribe to real-time balance updates
  useEffect(() => {
    if (!token) return;

    const channel = supabase
      .channel("profile-updates")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${user?.id}`,
        },
        (payload) => {
          if (payload.new && payload.new.id === user?.id) {
            setProfile((prev) => {
              if (prev && prev.balance !== payload.new.balance) {
                return { ...prev, balance: payload.new.balance };
              }
              return prev;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [token, user?.id]);

  const fetchProfile = async (authToken: string) => {
    try {
      setLoading(true);
      const data = await callEdgeFunction<{ success: boolean; profile: any }>("auth-profile", {
        token: authToken,
      });

      if (data.profile) {
        setProfile(data.profile);
        setUser({
          id: data.profile.id,
          email: `${data.profile.username}@gagnant365.local`,
          user_metadata: { username: data.profile.username },
        } as any);
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
      localStorage.removeItem("auth_token");
      setToken(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (token) await fetchProfile(token);
  };

  const transferBalance = async (targetUserId: string, amount: number, type: 'deposit' | 'withdrawal') => {
    try {
      if (!token) throw new Error("Not authenticated");

      const response = await callEdgeFunction<{ error?: string; balance?: number }>("transfer-funds", {
        body: { targetUserId, amount, type },
        token
      });

      if (response.error) throw new Error(response.error);
      
      // Update local profile balance if relevant
      if (profile && profile.id === targetUserId) {
        setProfile({ ...profile, balance: response.balance || 0 });
      }
      
      return { success: true, balance: response.balance };
    } catch (error: any) {
      console.error('Transfer failed:', error);
      return { success: false, error: error.message };
    }
  };

  const login = async (identifier: string, password: string) => {
    try {
      setLoading(true);

      const data = await callEdgeFunction<{
        success: boolean;
        token: string;
        user: { id: string; username: string; balance: number; role: string };
        error?: string;
      }>("auth-login", {
        body: { identifier, password },
      });

      // Store token
      localStorage.setItem("auth_token", data.token);
      setToken(data.token);

      // Set user and profile from response
      if (data.user) {
        setProfile({
          id: data.user.id,
          username: data.user.username,
          balance: data.user.balance,
          role: data.user.role || "client",
          phone: null,
          full_name: null,
          avatar_url: null,
        });
        setUser({
          id: data.user.id,
          email: `${data.user.username}@gagnant365.local`,
          user_metadata: { username: data.user.username },
        } as any);
      }

      const from = (location.state as any)?.from?.pathname || "/";
      navigate(from, { replace: true });
      return {};
    } catch (err: any) {
      console.error("Login exception:", err);
      setLoading(false);
      return { error: err.message || "Login failed" };
    } finally {
      setLoading(false);
    }
  };

  const register = async (username: string, password: string) => {
    try {
      setLoading(true);

      const data = await callEdgeFunction<{
        success: boolean;
        token?: string;
        user?: { id: string; username: string; balance: number; role: string };
        error?: string;
      }>("auth-register", {
        body: { username, password },
      });

      if (data.token) {
        localStorage.setItem("auth_token", data.token);
        setToken(data.token);

        if (data.user) {
          setProfile({
            id: data.user.id,
            username: data.user.username,
            balance: data.user.balance,
            role: "client",
            phone: null,
            full_name: null,
            avatar_url: null,
          });
          setUser({
            id: data.user.id,
            email: `${data.user.username}@gagnant365.local`,
            user_metadata: { username: data.user.username },
          } as any);
        }

        const from = (location.state as any)?.from?.pathname || "/";
        navigate(from, { replace: true });
      }

      return {};
    } catch (err: any) {
      return { error: err.message || "Registration failed" };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    localStorage.removeItem("auth_token");
    setToken(null);
    setProfile(null);
    setUser(null);
    navigate("/");
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        token,
        login,
        register,
        logout,
        refreshProfile,
        transferBalance,
        isAdmin,
        isSuperAdmin,
        isAgent,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
