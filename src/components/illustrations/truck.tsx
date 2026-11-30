/**
 * Hand-drawn, brand-matched truck illustrations (pure SVG, no external assets).
 * Coordinate system for <TruckGraphic>: 640 × 210, wheels resting on y = 204.
 */

type TruckGraphicProps = {
  trailer?: string;
  cab?: string;
  label?: string;
  labelColor?: string;
  lightsOn?: boolean;
  spinning?: boolean;
};

const WHEELS = [86, 140, 478, 566];

export function TruckGraphic({
  trailer = "var(--color-gold)",
  cab = "var(--color-ink)",
  label = "GOLD TRUCK",
  labelColor = "var(--color-ink)",
  lightsOn = false,
  spinning = false,
}: TruckGraphicProps) {
  return (
    <g>
      {/* Shadow */}
      <ellipse cx="320" cy="206" rx="300" ry="6" fill="rgb(15 20 18 / 0.18)" />

      {/* Trailer */}
      <rect x="18" y="30" width="410" height="140" rx="10" fill={trailer} />
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1={58 + i * 42} y1="38" x2={58 + i * 42} y2="162" stroke="rgb(15 20 18 / 0.09)" strokeWidth="3" />
      ))}
      <rect x="18" y="30" width="410" height="14" rx="7" fill="rgb(255 255 255 / 0.25)" />
      <text
        x="223"
        y="118"
        textAnchor="middle"
        className="font-display"
        fontSize="54"
        fontStyle="italic"
        fill={labelColor}
        letterSpacing="1"
      >
        {label}
      </text>
      <text x="223" y="142" textAnchor="middle" fontFamily="var(--font-geist-mono)" fontSize="11" letterSpacing="5" fill={labelColor} opacity="0.65">
        HAULAGE · LOGISTICS · FOUNDATION
      </text>

      {/* Chassis + mudguards */}
      <rect x="18" y="170" width="568" height="12" rx="3" fill="var(--color-ink)" />
      {WHEELS.map((cx) => (
        <path key={cx} d={`M${cx - 29} 178a29 29 0 0 1 58 0`} fill="none" stroke="var(--color-ink)" strokeWidth="6" />
      ))}
      <rect x="26" y="168" width="26" height="22" rx="3" fill="var(--color-ink)" />

      {/* Cab */}
      <path d="M440 176V72q0-14 14-14h70q22 0 34 17l36 46q12 3 12 19v36z" fill={cab} />
      <path d="M528 72h12q8 0 13 7l30 40h-55z" fill="#cfe3da" />
      <path d="M528 72h12q8 0 13 7l8 10-33 25z" fill="rgb(255 255 255 / 0.45)" />
      <rect x="460" y="72" width="54" height="40" rx="4" fill="#cfe3da" opacity="0.9" />
      <line x1="520" y1="68" x2="520" y2="170" stroke="rgb(255 255 255 / 0.12)" strokeWidth="2" />
      <rect x="494" y="126" width="18" height="4" rx="2" fill="rgb(255 255 255 / 0.35)" />
      {/* Exhaust stack + mirror */}
      <rect x="446" y="18" width="9" height="50" rx="3" fill="#8a8f8c" />
      <rect x="584" y="84" width="5" height="34" rx="2" fill={cab} />
      {/* Grille, bumper, lights */}
      <rect x="596" y="138" width="14" height="30" rx="3" fill="#3a403d" />
      <rect x="590" y="166" width="24" height="12" rx="3" fill="#8a8f8c" />
      <circle cx="601" cy="130" r="6" fill={lightsOn ? "#fff3c4" : "var(--color-gold)"} />
      {lightsOn && <path d="M607 126 L700 104 L700 160 L607 134z" fill="url(#beam)" opacity="0.75" />}
      <rect x="20" y="150" width="8" height="14" rx="2" fill="var(--color-clay)" />

      {/* Wheels */}
      {WHEELS.map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="182" r="23" fill="var(--color-ink)" />
          <g className={spinning ? "wheel-spin" : undefined} style={{ transformOrigin: `${cx}px 182px` }}>
            <circle cx={cx} cy="182" r="12" fill="#c9ccca" />
            {[0, 72, 144, 216, 288].map((deg) => (
              <circle
                key={deg}
                cx={cx + 7 * Math.cos((deg * Math.PI) / 180)}
                cy={182 + 7 * Math.sin((deg * Math.PI) / 180)}
                r="1.8"
                fill="var(--color-ink)"
              />
            ))}
          </g>
          <circle cx={cx} cy="182" r="3.5" fill="var(--color-gold)" />
        </g>
      ))}
    </g>
  );
}

export function Truck({ className = "", ...props }: TruckGraphicProps & { className?: string }) {
  return (
    <svg viewBox="0 0 640 210" className={className} role="img" aria-label="Gold Truck articulated lorry">
      <defs>
        <linearGradient id="beam" x1="0" x2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </linearGradient>
      </defs>
      <TruckGraphic {...props} />
    </svg>
  );
}

/** Animated hero strip: truck cruising on a moving road. */
export function RoadStrip() {
  return (
    <div className="relative mt-20 h-48 sm:h-64" aria-hidden>
      {/* road */}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-ink sm:h-20">
        <div className="road-dashes absolute inset-x-0 top-1/2 h-1 -translate-y-1/2" />
      </div>
      {/* speed lines */}
      <div className="absolute bottom-24 left-0 hidden w-1/3 flex-col gap-3 sm:flex">
        {[70, 45, 85].map((w, i) => (
          <span key={i} className="speed-line h-0.5 rounded-full bg-ink/25" style={{ width: `${w}%`, animationDelay: `${i * 0.4}s` }} />
        ))}
      </div>
      <div className="truck-bob absolute bottom-10 left-1/2 w-[min(46rem,92vw)] -translate-x-1/2 sm:bottom-14">
        <Truck spinning className="w-full drop-shadow-[0_20px_25px_rgb(15_20_18/0.25)]" />
      </div>
    </div>
  );
}

/* ---------- Scenes (used in image cards until real photos are provided) ---------- */

export function HighwayScene() {
  return (
    <svg viewBox="0 0 640 480" preserveAspectRatio="xMidYMid slice" className="size-full" role="img" aria-label="Gold Truck on a highway at sunrise">
      <defs>
        <linearGradient id="hw-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7d774" />
          <stop offset="0.6" stopColor="#f3c25a" />
          <stop offset="1" stopColor="#e98b4a" />
        </linearGradient>
        <linearGradient id="beam" x1="0" x2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="640" height="480" fill="url(#hw-sky)" />
      <circle cx="470" cy="210" r="80" fill="#fff1c1" opacity="0.85" />
      <path d="M0 300 Q120 230 240 280 T480 260 T640 270 V480 H0z" fill="#2f5a43" />
      <path d="M0 330 Q160 280 320 320 T640 300 V480 H0z" fill="var(--color-moss)" />
      {/* palm-ish trees */}
      {[60, 110, 560].map((x, i) => (
        <g key={x} transform={`translate(${x} ${300 - i * 6})`} fill="#16301f">
          <rect x="-2" y="-40" width="4" height="44" />
          <path d="M0 -42 q-22 -2 -30 10 q14 -12 30 -6 q-10 -14 -2 -24 q6 14 4 22 q16 -14 30 -4 q-18 -4 -30 6z" />
        </g>
      ))}
      <rect y="360" width="640" height="120" fill="var(--color-ink)" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={i * 80 + 10} y="416" width="44" height="6" rx="3" fill="var(--color-gold)" />
      ))}
      <g transform="translate(110 210) scale(0.72)">
        <TruckGraphic />
      </g>
    </svg>
  );
}

export function DepotScene() {
  return (
    <svg viewBox="0 0 640 480" preserveAspectRatio="xMidYMid slice" className="size-full" role="img" aria-label="Gold Truck depot with trucks at the loading bays">
      <rect width="640" height="480" fill="#e8e2d2" />
      {/* warehouse */}
      <path d="M30 140 L320 70 L610 140 V360 H30z" fill="var(--color-moss)" />
      <path d="M30 140 L320 70 L610 140" fill="none" stroke="var(--color-ink)" strokeWidth="6" />
      <rect x="230" y="104" width="180" height="34" rx="4" fill="var(--color-gold)" />
      <text x="320" y="128" textAnchor="middle" fontFamily="var(--font-geist-mono)" fontSize="15" fontWeight="700" letterSpacing="4" fill="var(--color-ink)">
        DEPOT 07
      </text>
      {[70, 250, 430].map((x) => (
        <g key={x}>
          <rect x={x} y="190" width="140" height="170" fill="#d8d2c2" />
          {Array.from({ length: 10 }, (_, i) => (
            <line key={i} x1={x} x2={x + 140} y1={198 + i * 16} y2={198 + i * 16} stroke="#b9b3a3" strokeWidth="3" />
          ))}
          <rect x={x - 6} y="184" width="152" height="8" fill="var(--color-ink)" />
        </g>
      ))}
      <rect y="360" width="640" height="120" fill="#c8c2b2" />
      <path d="M0 368 H640" stroke="var(--color-gold)" strokeWidth="6" strokeDasharray="30 18" />
      {/* parked trucks (rear view of trailers) */}
      {[
        { x: 82, c: "var(--color-gold)" },
        { x: 442, c: "var(--color-paper)" },
      ].map((t) => (
        <g key={t.x}>
          <rect x={t.x} y="250" width="116" height="150" rx="6" fill={t.c} stroke="var(--color-ink)" strokeWidth="4" />
          <line x1={t.x + 58} y1="254" x2={t.x + 58} y2="396" stroke="var(--color-ink)" strokeWidth="3" />
          <rect x={t.x + 8} y="384" width="14" height="8" rx="2" fill="var(--color-clay)" />
          <rect x={t.x + 94} y="384" width="14" height="8" rx="2" fill="var(--color-clay)" />
          <rect x={t.x + 10} y="400" width="30" height="24" rx="5" fill="var(--color-ink)" />
          <rect x={t.x + 76} y="400" width="30" height="24" rx="5" fill="var(--color-ink)" />
        </g>
      ))}
      {/* stacked crates */}
      <g fill="#b7864a" stroke="#7a5630" strokeWidth="3">
        <rect x="280" y="326" width="44" height="40" />
        <rect x="326" y="326" width="44" height="40" />
        <rect x="303" y="286" width="44" height="40" />
      </g>
    </svg>
  );
}

export function NightScene() {
  return (
    <svg viewBox="0 0 640 480" preserveAspectRatio="xMidYMid slice" className="size-full" role="img" aria-label="Gold Truck driving at night">
      <defs>
        <linearGradient id="nt-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1210" />
          <stop offset="1" stopColor="#1d3a2c" />
        </linearGradient>
        <linearGradient id="beam" x1="0" x2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="640" height="480" fill="url(#nt-sky)" />
      {Array.from({ length: 40 }, (_, i) => (
        <circle key={i} cx={(i * 97) % 640} cy={(i * 53) % 260} r={i % 5 === 0 ? 1.8 : 1} fill="#f3efe4" opacity={0.3 + ((i * 7) % 6) / 10} />
      ))}
      <circle cx="120" cy="90" r="34" fill="#f3efe4" />
      <circle cx="134" cy="82" r="30" fill="#0e1714" />
      <path d="M0 330 L90 280 L170 320 L260 260 L360 320 L450 270 L540 310 L640 280 V480 H0z" fill="#132a1f" />
      <rect y="360" width="640" height="120" fill="#070b0a" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={i * 80 + 30} y="416" width="44" height="6" rx="3" fill="#f3efe4" opacity="0.5" />
      ))}
      <g transform="translate(116 233) scale(0.62)">
        <TruckGraphic lightsOn trailer="#e3a600" />
      </g>
    </svg>
  );
}
