import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatOdds(value: string | number | null | undefined): string {
  const parsed = typeof value === "number" ? value : parseFloat(String(value));
  return !isNaN(parsed) && parsed > 0 ? parsed.toFixed(2) : "-";
}
