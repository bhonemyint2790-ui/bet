import { useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Link } from "react-router-dom";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || "/";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    if (!identifier.trim() || !password) {
      setError("Please fill in all fields");
      setIsLoading(false);
      return;
    }

    const result = await login(identifier, password);

    if (result?.error) {
      setError(result.error);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] flex flex-col">
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="flex flex-col">
              <span className="text-[#f7b916] font-black text-4xl leading-none italic tracking-tighter">GAGNANT</span>
              <span className="text-white font-black text-2xl leading-none tracking-tighter -mt-1 ml-4">365</span>
            </div>
            <p className="text-[#5c6269] text-sm mt-2">Official Betting Partner</p>
          </div>

          <Card className="bg-[#1a1a1a] border-[#2a2a2a] shadow-2xl shadow-black/50">
            <CardHeader className="pb-4">
              <CardTitle className="text-white text-xl font-black uppercase tracking-wider">
                Sign In
              </CardTitle>
              <CardDescription className="text-[#9ba3af]">
                Enter your credentials to access your account
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <Alert variant="destructive" className="bg-[#2a1010] border-[#c53030] text-red-400">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="identifier" className="text-[#9ba3af] text-sm font-bold uppercase tracking-wider">
                    Username
                  </Label>
                  <Input
                    id="identifier"
                    type="text"
                    placeholder="Enter username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="bg-[#111] border-[#333] text-white placeholder:text-[#5c6269] focus:border-[#f7b916] focus:ring-[#f7b916] h-12"
                    disabled={isLoading}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-[#9ba3af] text-sm font-bold uppercase tracking-wider">
                    Password
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-[#111] border-[#333] text-white placeholder:text-[#5c6269] focus:border-[#f7b916] focus:ring-[#f7b916] h-12"
                    disabled={isLoading}
                    required
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Link
                    to="/forgot-password"
                    className="text-[#f7b916] text-xs font-bold hover:text-[#ffd700] transition-colors uppercase tracking-wide"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-[#f7b916] hover:bg-[#ffd700] text-black font-black uppercase text-sm h-12 shadow-lg shadow-[#f7b916]/20 border-none rounded-lg transition-all duration-200"
                  disabled={isLoading}
                >
                  {isLoading ? "Signing in..." : "Sign In"}
                </Button>

                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#333]"></div>
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-[#1a1a1a] px-2 text-[#5c6269] font-bold">Or</span>
                  </div>
                </div>

                <Link
                  to={from}
                  className="w-full flex items-center justify-center gap-2 bg-transparent border border-[#333] text-[#9ba3af] hover:text-white hover:border-[#555] font-black uppercase text-sm h-12 rounded-lg transition-all duration-200"
                >
                  Continue as Guest
                </Link>

                <p className="text-center text-[#5c6269] text-xs pt-4">
                  Don't have an account?{" "}
                  <Link to="/register" className="text-[#f7b916] hover:text-[#ffd700] font-bold uppercase">
                    Register
                  </Link>
                </p>
              </form>
            </CardContent>
          </Card>

          <p className="text-center text-[#5c6269] text-[10px] uppercase tracking-wider mt-6">
            18+ Play Responsibly
          </p>
        </div>
      </div>
    </div>
  );
}
