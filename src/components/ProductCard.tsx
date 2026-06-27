import { Link } from "react-router-dom";

interface Props { label: string; img: string; to: string }

const ProductCard = ({ label, img, to }: Props) => (
  <Link
    to={to}
    className="relative flex items-center justify-between overflow-hidden rounded-xl bg-surface-2 h-36 px-6 group transition-all duration-300 hover:shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
  >
    {/* Dark gradient overlay */}
    <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent z-10" />
    
    <span className="relative z-20 text-base font-extrabold uppercase tracking-widest text-foreground group-hover:text-primary transition-colors">
      {label}
    </span>
    
    <img
      src={img}
      alt={label}
      width={240}
      height={240}
      loading="lazy"
      className="absolute right-0 top-1/2 -translate-y-1/2 h-full w-auto object-contain transition-all duration-500 group-hover:scale-110 group-hover:-rotate-3 opacity-90 group-hover:opacity-100"
    />
  </Link>
);

export default ProductCard;
