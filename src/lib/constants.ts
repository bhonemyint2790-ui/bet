import { Zap, Trophy, Dice5, MonitorPlay } from "lucide-react";

export const SPORTS = [
  { name: "Live", icon: Zap, value: "live" },
  { name: "Football", icon: Trophy, value: "football" },
  { name: "Tennis", icon: Trophy, value: "tennis" },
  { name: "Basketball", icon: Trophy, value: "basketball" },
  { name: "Ice Hockey", icon: Trophy, value: "ice-hockey" },
  { name: "Volleyball", icon: Trophy, value: "volleyball" },
  { name: "Table Tennis", icon: Trophy, value: "table-tennis" },
  { name: "Baseball", icon: Trophy, value: "baseball" },
];

export const NAV_ITEMS = [
  { label: "Live", to: "/live", dot: true, icon: Zap },
  { label: "Sports", to: "/sports", icon: Trophy },
  { label: "Casino", to: "/casino", icon: Dice5 },
  { label: "Live Casino", to: "/live-casino", icon: MonitorPlay },
];
