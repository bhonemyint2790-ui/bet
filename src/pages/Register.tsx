import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Link } from "react-router-dom";

export default function Register() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    if (!username.trim() || !password) {
      setError("Please fill in all fields");
      setIsLoading(false);
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      setIsLoading(false);
      return;
    }

    const result = await register(username, password);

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
                Create Account
              </CardTitle>
              <CardDescription className="text-[#9ba3af]">
                Join Gagnant365 today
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
                  <Label htmlFor="username" className="text-[#9ba3af] text-sm font-bold uppercase tracking-wider">
                    Username
                  </Label>
                  <Input
                    id="username"
                    type="text"
                    placeholder="Choose a username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="bg-[#111] border-[#333] text-white placeholder:text-[#5c6269] focus:border-[#f7b916] focus:ring-[#f7b916] h-12"
                    disabled={isLoading}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-password" className="text-[#9ba3af] text-sm font-bold uppercase tracking-wider">
                    Password
                  </Label>
                  <Input
                    id="reg-password"
                    type="password"
                    placeholder="Create a password (min 6 characters)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-[#111] border-[#333] text-white placeholder:text-[#5c6269] focus:border-[#f7b916] focus:ring-[#f7b916] h-12"
                    disabled={isLoading}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full bg-[#f7b916] hover:bg-[#ffd700] text-black font-black uppercase text-sm h-12 shadow-lg shadow-[#f7b916]/20 border-none rounded-lg transition-all duration-200"
                  disabled={isLoading}
                >
                  {isLoading ? "Creating Account..." : "Create Account"}
                </Button>

                <p className="text-center text-[#5c6269] text-xs pt-4">
                  Already have an account?{" "}
                  <Link to="/login" className="text-[#f7b916] hover:text-[#ffd700] font-bold uppercase">
                    Sign In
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
