import { SignJWT, jwtVerify } from "https://esm.sh/jose@5.2.0";
import { corsHeaders } from "./cors.ts";


const JWT_SECRET_STRING = Deno.env.get("JWT_SECRET") || "";
const secret = new TextEncoder().encode(JWT_SECRET_STRING);
const JWT_EXPIRY = "7d";

export async function generateToken(userId: string, username: string): Promise<string> {
  return await new SignJWT({ userId, username })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRY)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<{ valid: boolean; data?: any; error?: string }> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return { valid: true, data: payload };
  } catch (err: any) {
    return { valid: false, error: err.message };
  }
}

export function extractToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") return null;
  return parts[1];
}

export function unauthorized(message = "Missing or invalid authentication token") {
  return new Response(JSON.stringify({ error: message }), {
    status: 401,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

