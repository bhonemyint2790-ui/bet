import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
}

function Skeleton({ className, width, height, radius, style, ...props }: SkeletonProps) {
  const customStyle: React.CSSProperties = {
    ...style,
    width: width ? (typeof width === "number" ? `${width}px` : width) : undefined,
    height: height ? (typeof height === "number" ? `${height}px` : height) : undefined,
    borderRadius: radius === "rounded" ? "9999px" : radius === "pill" ? "9999px" : (typeof radius === "number" ? `${radius}px` : (radius || undefined)),
  };

  return (
    <div 
      className={cn("animate-pulse bg-white/[0.06] rounded-md", className)} 
      style={customStyle}
      {...props} 
    />
  );
}

export { Skeleton };
