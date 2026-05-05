import { factions } from '../data';

export default function Legend() {
  return (
    <div className="pointer-events-none absolute bottom-6 left-5 z-10 flex w-56 flex-col gap-2 border border-white/10 bg-neutral-950/80 p-4 backdrop-blur-md">
      <h4 className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Factions</h4>
      <div className="custom-scrollbar pointer-events-auto flex max-h-[48vh] flex-col gap-2 overflow-y-auto pr-2">
        {factions.map((faction) => (
          <div key={faction.id} className="flex items-center gap-3 text-[10px] font-bold uppercase text-slate-300">
            <span
              className="h-1 w-4 flex-shrink-0"
              style={{ backgroundColor: faction.color }}
            />
            <span className="truncate font-mono tracking-wider">
              {faction.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
