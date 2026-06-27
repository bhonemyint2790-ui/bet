import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export default function ForgotPassword() {
  const navigate = useNavigate();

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
              <CardTitle className="text-white text-xl font-black uppercase tracking-wider flex items-center gap-2">
                <AlertCircle className="w-6 h-6 text-[#f7b916]" />
                Password Reset
              </CardTitle>
              <CardDescription className="text-[#9ba3af]">
                Account Recovery Information
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-[#111] border border-[#333] rounded-lg p-6 text-center space-y-4 mb-6">
                <p className="text-white text-sm">
                  For security reasons, password resets must be processed by our support team.
                </p>
                <p className="text-[#9ba3af] text-sm">
                  Please contact an administrator or reach out to support with your username to reset your password.
                </p>
              </div>

              <Button
                onClick={() => navigate("/login")}
                className="w-full bg-[#f7b916] hover:bg-[#ffd700] text-black font-black uppercase text-sm h-12 shadow-lg shadow-[#f7b916]/20 border-none rounded-lg transition-all duration-200"
              >
                Back to Sign In
              </Button>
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
