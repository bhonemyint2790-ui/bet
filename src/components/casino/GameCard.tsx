import { useState } from "react";
import { Play, Star } from "lucide-react";
import { getGameImage } from "@/lib/gameAssets";

interface Props {
  title: string;
  img: string;
  provider?: string;
  rtp?: number;
  gameType?: string;
  demoUrl?: string | null;
  onPlay?: () => void;
}

const GameCard = ({ title, img, provider, rtp, gameType, demoUrl, onPlay }: Props) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [starred, setStarred] = useState(false);
  
  const resolvedImg = getGameImage(title, img);

  const handlePlay = () => {
    if (demoUrl) {
      window.open(demoUrl, "_blank", "noopener,noreferrer");
    } else if (onPlay) {
      onPlay();
    }
  };

  const typeColor: Record<string, string> = {
    slot: "bg-[#f7b916]/20 text-[#f7b916]",
    live_casino: "bg-green-500/20 text-green-400",
    crash: "bg-red-500/20 text-red-400",
  };
  const typeLabel: Record<string, string> = {
    slot: "Slot",
    live_casino: "Live",
    crash: "Crash",
  };

  return (
    <div
      onClick={handlePlay}
      className="group relative overflow-hidden rounded-xl bg-[#1a1d21] cursor-pointer border border-white/5 hover:border-[#f7b916]/30 transition-all duration-300 hover:shadow-xl hover:shadow-black/40"
    >
      {/* Game image */}
      <div className="relative aspect-[3/4] overflow-hidden">
        {!imgFailed && resolvedImg ? (
          <img
            src={resolvedImg}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1e2124] to-[#252830] flex items-center justify-center">
            <span className="text-4xl">🎰</span>
          </div>
        )}

        {/* Overlay on hover */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-end pb-4 gap-2">
          <button
            className="flex items-center gap-2 bg-[#f7b916] text-black text-xs font-black uppercase px-5 py-2.5 rounded-full shadow-lg hover:bg-[#f7b916]/90 transition-all"
          >
            <Play className="w-3.5 h-3.5 fill-black" />
            {demoUrl ? "Play Demo" : "Coming Soon"}
          </button>
        </div>

        {/* Game type badge */}
        {gameType && (
          <div className={`absolute top-2 left-2 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide ${typeColor[gameType] || "bg-white/10 text-white/60"}`}>
            {typeLabel[gameType] || gameType}
          </div>
        )}

        {/* Favorite */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setStarred((v) => !v);
          }}
          className="absolute top-2 right-2 p-1 rounded-full bg-black/40 hover:bg-black/70 transition-colors"
        >
          <Star
            className={`w-3.5 h-3.5 transition-colors ${starred ? "fill-[#f7b916] text-[#f7b916]" : "text-white/40"}`}
          />
        </button>
      </div>

      {/* Info */}
      <div className="p-2.5 space-y-0.5">
        <p className="text-[12px] font-bold text-white truncate">{title}</p>
        <div className="flex items-center justify-between">
          {provider && <span className="text-[10px] text-[#5c6269] truncate">{provider}</span>}
          {rtp && (
            <span className="text-[9px] text-green-500/70 font-bold ml-auto shrink-0">
              RTP {rtp}%
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default GameCard;
