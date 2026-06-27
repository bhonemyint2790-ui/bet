import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, PlayCircle } from "lucide-react";
import heroBonus from "@/assets/hero-bonus-new.png";
import heroCasino from "@/assets/hero-casino-new.png";

const slides = [
  { 
    img: heroBonus, 
    title: "400% WELCOME BONUS", 
    subtitle: "ON YOUR FIRST DEPOSIT! JOIN & BET NOW",
    cta: "Claim Bonus",
    color: "from-[#f7b916]",
    hex: "#f7b916"
  },
  { 
    img: heroCasino, 
    title: "LIVE CASINO", 
    subtitle: "EXPERIENCE THE THRILL WITH REAL DEALERS",
    cta: "Play Now",
    color: "from-[#f7b916]",
    hex: "#f7b916"
  },
];

const HeroCarousel = () => {
  const [i, setI] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const prev = () => setI((i - 1 + slides.length) % slides.length);
  const next = () => setI((i + 1) % slides.length);

  useEffect(() => {
    if (isHovered) return;
    const timer = setInterval(next, 5000);
    return () => clearInterval(timer);
  }, [i, isHovered]);

  return (
    <div 
      className="relative w-full group overflow-hidden rounded-2xl shadow-2xl border border-white/5"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="relative h-[300px] sm:h-[400px] md:h-[520px] w-full">
        {slides.map((slide, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-all duration-1000 ease-in-out transform ${
              index === i ? "opacity-100 scale-100" : "opacity-0 scale-110 pointer-events-none"
            }`}
          >
            <img
              src={slide.img}
              alt={slide.title}
              className="w-full h-full object-cover"
            />
            {/* Rich Gradients */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/40 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
            
            {/* Decorative Element */}
            <div className={`absolute top-0 left-0 w-1 h-full bg-gradient-to-b ${slide.color} to-transparent opacity-50`} />

            {/* Slide Content Overlay */}
            <div className="absolute inset-y-0 left-0 flex flex-col justify-center px-8 md:px-20 max-w-2xl z-10">
               <div className="flex items-center gap-2 mb-4 animate-in slide-in-from-left duration-500">
                 <span className="w-8 h-[2px]" style={{ backgroundColor: slide.hex }} />
                 <span className="text-[10px] font-black uppercase tracking-[0.3em]" style={{ color: slide.hex }}>Limited Offer</span>
               </div>
               
               <h2 className="text-4xl md:text-7xl font-black text-white italic tracking-tighter leading-[0.9] mb-4 drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)] animate-in slide-in-from-left duration-700 delay-100">
                 {slide.title}
               </h2>
               
               <p className="text-sm md:text-lg text-white/70 font-bold mb-8 max-w-md animate-in slide-in-from-left duration-700 delay-200">
                 {slide.subtitle}
               </p>

               <div className="flex items-center gap-4 animate-in slide-in-from-left duration-700 delay-300">
                 <button 
                   className="text-black font-black px-10 py-4 rounded-xl uppercase text-sm shadow-[0_10px_30px_rgba(0,0,0,0.3)] hover:scale-105 transition-all flex items-center gap-2 group/btn"
                   style={{ backgroundColor: slide.hex }}
                 >
                   {slide.cta}
                   <PlayCircle className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
                 </button>
                 <button className="bg-white/10 backdrop-blur-md text-white font-bold px-10 py-4 rounded-xl uppercase text-sm border border-white/10 hover:bg-white/20 transition-all">
                   Details
                 </button>
               </div>
            </div>
          </div>
        ))}
      </div>

      {/* Navigation Controls */}
      <button
        onClick={prev}
        className="absolute left-6 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black/40 backdrop-blur-xl border border-white/10 text-white flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 hover:bg-[#f7b916] hover:text-black hover:scale-110 z-20"
      >
        <ChevronLeft className="w-7 h-7" />
      </button>
      <button
        onClick={next}
        className="absolute right-6 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black/40 backdrop-blur-xl border border-white/10 text-white flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 hover:bg-[#f7b916] hover:text-black hover:scale-110 z-20"
      >
        <ChevronRight className="w-7 h-7" />
      </button>

      {/* Modern Progress Indicators */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex gap-3 z-20">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => setI(index)}
            className="group relative h-1.5 rounded-full overflow-hidden transition-all duration-500 bg-white/20 hover:bg-white/40 w-12"
          >
            <div 
              className={`absolute inset-0 bg-[#f7b916] transition-all duration-[5000ms] ease-linear ${
                index === i ? "translate-x-0" : "-translate-x-full"
              }`}
              style={{ transitionDuration: index === i && !isHovered ? "5000ms" : "0ms" }}
            />
          </button>
        ))}
      </div>
    </div>
  );
};

export default HeroCarousel;
