import { useMemo } from "react";
import { MapPin, Navigation } from "lucide-react";

interface Props {
  seed: string;
  sector: string;
  district: string;
  status?: string;
}

// Deterministic pseudo-random from a string seed so the same request always
// renders the same little map.
const hashSeed = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
};

export const PickupMiniMap = ({ seed, sector, district, status }: Props) => {
  const { pin, streets, blocks, sectorPath } = useMemo(() => {
    const rnd = hashSeed(seed + sector + district);
    // Pin location inside the sector polygon (kept inside 30..270 x 30..150)
    const pin = { x: 60 + rnd() * 200, y: 50 + rnd() * 90 };
    // A few "streets" — diagonal lines crossing the canvas
    const streets = Array.from({ length: 5 }, () => ({
      x1: rnd() * 300,
      y1: rnd() * 180,
      x2: rnd() * 300,
      y2: rnd() * 180,
    }));
    // A few "building blocks"
    const blocks = Array.from({ length: 7 }, () => ({
      x: 20 + rnd() * 240,
      y: 20 + rnd() * 130,
      w: 14 + rnd() * 28,
      h: 10 + rnd() * 20,
      r: rnd() * 4,
    }));
    // Soft sector outline (rounded blob)
    const sectorPath =
      "M30,40 C60,20 220,15 270,45 C295,70 290,140 250,160 C190,178 70,175 35,150 C10,125 5,70 30,40 Z";
    return { pin, streets, blocks, sectorPath };
  }, [seed, sector, district]);

  const isLive = status === "In Progress";

  return (
    <div className="relative rounded-xl overflow-hidden border border-border bg-[hsl(var(--accent))]">
      <svg
        viewBox="0 0 300 180"
        className="w-full h-40 block"
        role="img"
        aria-label={`Mini map showing pickup location in ${sector}, ${district}`}
      >
        <defs>
          <pattern id={`grid-${seed}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth="0.5"
              opacity="0.6"
            />
          </pattern>
          <linearGradient id={`sector-${seed}`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary) / 0.18)" />
            <stop offset="100%" stopColor="hsl(var(--primary) / 0.05)" />
          </linearGradient>
        </defs>

        {/* base */}
        <rect width="300" height="180" fill="hsl(var(--background))" />
        <rect width="300" height="180" fill={`url(#grid-${seed})`} />

        {/* sector area */}
        <path
          d={sectorPath}
          fill={`url(#sector-${seed})`}
          stroke="hsl(var(--primary))"
          strokeWidth="1.2"
          strokeDasharray="4 3"
        />

        {/* streets */}
        {streets.map((s, i) => (
          <line
            key={i}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke="hsl(var(--muted-foreground))"
            strokeWidth="1.4"
            opacity="0.45"
          />
        ))}

        {/* blocks */}
        {blocks.map((b, i) => (
          <rect
            key={i}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx={b.r}
            fill="hsl(var(--muted))"
            opacity="0.7"
          />
        ))}

        {/* sector label */}
        <text
          x="14"
          y="22"
          fontSize="9"
          fontWeight="600"
          fill="hsl(var(--primary))"
          style={{ textTransform: "uppercase", letterSpacing: 1 }}
        >
          {sector} • {district}
        </text>

        {/* live route to pin (only when In Progress) */}
        {isLive && (
          <line
            x1="20"
            y1="160"
            x2={pin.x}
            y2={pin.y}
            stroke="hsl(var(--primary))"
            strokeWidth="2"
            strokeDasharray="5 4"
          >
            <animate
              attributeName="stroke-dashoffset"
              from="0"
              to="-18"
              dur="1s"
              repeatCount="indefinite"
            />
          </line>
        )}

        {/* pulse ring */}
        <circle cx={pin.x} cy={pin.y} r="10" fill="hsl(var(--primary) / 0.25)">
          <animate attributeName="r" values="8;16;8" dur="2.2s" repeatCount="indefinite" />
          <animate
            attributeName="opacity"
            values="0.55;0;0.55"
            dur="2.2s"
            repeatCount="indefinite"
          />
        </circle>
        {/* pin dot */}
        <circle
          cx={pin.x}
          cy={pin.y}
          r="5"
          fill="hsl(var(--primary))"
          stroke="hsl(var(--background))"
          strokeWidth="2"
        />
      </svg>

      {/* Overlay legend */}
      <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 px-2 py-1 rounded-md bg-background/85 backdrop-blur border border-border text-[10px] font-medium">
        <MapPin className="h-3 w-3 text-primary" />
        Pickup point
      </div>
      {isLive && (
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 px-2 py-1 rounded-md bg-primary text-primary-foreground text-[10px] font-semibold shadow-soft">
          <Navigation className="h-3 w-3" />
          Collector en route
        </div>
      )}
    </div>
  );
};
