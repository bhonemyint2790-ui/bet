import { ChevronRight } from "lucide-react";

const SectionTitle = ({ title, more }: { title: string; more?: boolean }) => (
  <div className="flex items-center justify-between mt-8 mb-3">
    <h2 className="text-xs font-bold tracking-[0.15em] uppercase text-foreground/90">{title}</h2>
    {more && (
      <button className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        More <ChevronRight className="w-3 h-3" />
      </button>
    )}
  </div>
);

export default SectionTitle;
