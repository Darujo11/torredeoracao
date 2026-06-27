import { forwardRef } from "react";

interface AchievementCardShareProps {
  title: string;
  description: string;
  imageUrl?: string;
  copies: number;
  userName: string;
}

export const AchievementCardShare = forwardRef<HTMLDivElement, AchievementCardShareProps>(
  function AchievementCardShare({ title, description, imageUrl, copies, userName }, ref) {
    return (
      <div
        ref={ref}
        className="fixed -left-[9999px] top-0 w-[1080px] h-[1350px] p-16 bg-[hsl(222_35%_8%)] text-white"
      >
        <div className="h-full rounded-[42px] border border-white/15 bg-white/5 p-12 flex flex-col">
          <p className="text-3xl uppercase tracking-[0.25em] text-amber-300 mb-8">Carta de Conquista</p>

          <div className="rounded-[32px] overflow-hidden border border-white/20 aspect-[3/4] bg-black/20">
            {imageUrl ? (
              <img src={imageUrl} alt={title} className="h-full w-full object-contain bg-black/10" />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-5xl text-white/50">{title}</div>
            )}
          </div>

          <div className="mt-10">
            <h2 className="text-6xl font-serif leading-tight">{title}</h2>
            <p className="mt-5 text-3xl text-white/80 leading-relaxed">{description}</p>
          </div>

          <div className="mt-auto grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/20 bg-white/5 p-6">
              <p className="text-xl text-white/70">Cópias desta carta</p>
              <p className="text-5xl font-semibold mt-2">x{copies}</p>
            </div>
            <div className="rounded-2xl border border-white/20 bg-white/5 p-6">
              <p className="text-xl text-white/70">Intercessor(a)</p>
              <p className="text-4xl font-semibold mt-2 truncate">{userName}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
