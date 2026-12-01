import { ApplyButton } from "@/components/apply/apply-context";
import { RoadStrip } from "@/components/illustrations/truck";
import { Logo, Sparkle } from "./brand";

const NAV = [
  { href: "#story", label: "Our story" },
  { href: "#tracks", label: "Grants" },
  { href: "#route", label: "Process" },
  { href: "#founders", label: "Founders" },
  { href: "#faq", label: "FAQ" },
];

export function Nav() {
  return (
    <header className="fixed inset-x-0 top-4 z-40 px-4">
      <nav className="mx-auto flex max-w-6xl items-center justify-between rounded-full border border-ink/10 bg-paper/75 py-2 pr-2 pl-4 shadow-[0_8px_30px_-12px_rgb(15_20_18/0.25)] backdrop-blur-xl">
        <a href="#top" aria-label="Gold Truck Foundation — home">
          <Logo />
        </a>
        <ul className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <li key={item.href}>
              <a href={item.href} className="rounded-full px-4 py-2 text-sm font-medium text-ink/70 transition hover:bg-ink/5 hover:text-ink">
                {item.label}
              </a>
            </li>
          ))}
        </ul>
        <ApplyButton variant="ink" className="pl-5! text-sm">
          Apply
        </ApplyButton>
      </nav>
    </header>
  );
}

export function Hero() {
  return (
    <section id="top" className="grain relative overflow-hidden pt-36 sm:pt-44">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" aria-hidden />
      <div className="absolute top-24 -left-40 size-[32rem] rounded-full bg-gold/30 blur-[120px]" aria-hidden />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-16 px-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="animate-rise">
          <a
            href="#tracks"
            className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white/60 py-1 pr-3 pl-1 text-xs font-medium text-ink/80 backdrop-blur transition hover:border-ink/40"
          >
            <span className="rounded-full bg-moss px-2 py-0.5 font-mono text-[10px] tracking-widest text-gold uppercase">Open</span>
            Cohort 07 closes 31 January 2027
            <span aria-hidden>→</span>
          </a>

          <h1 className="mt-7 font-display text-[clamp(3.2rem,8.5vw,6.8rem)] leading-[0.92] tracking-[-0.02em] text-ink">
            Fuel for startups just{" "}
            <span className="relative inline-block italic">
              starting
              <svg viewBox="0 0 200 20" className="absolute -bottom-1 left-0 w-full text-gold" preserveAspectRatio="none" aria-hidden>
                <path d="M2 14C50 4 150 4 198 12" stroke="currentColor" strokeWidth="6" fill="none" strokeLinecap="round" />
              </svg>
            </span>{" "}
            &amp; ventures already <em className="text-moss">moving.</em>
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink/70">
            Gold Truck has moved goods across borders for over a decade. Now our foundation backs new startups and existing
            ventures worldwide with equity-free grants from $2,000 to $400,000 — plus hands-on operators and a logistics network that keeps
            moving long after the funds land.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-5">
            <ApplyButton />
            <a href="#route" className="group inline-flex items-center gap-2 text-[15px] font-semibold text-ink">
              See how it works
              <span className="transition-transform group-hover:translate-y-0.5" aria-hidden>
                ↓
              </span>
            </a>
          </div>

          <dl className="mt-14 grid max-w-lg grid-cols-3 gap-4 border-t border-ink/15 pt-6 sm:gap-6">
            {[
              ["0%", "equity taken"],
              ["$2K–$400K", "grant range"],
              ["21 days", "to a decision"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className="font-display text-[clamp(1.25rem,6vw,1.875rem)] whitespace-nowrap text-ink sm:text-4xl">{value}</dd>
                <dd className="mt-1 text-xs text-ink/55">{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <GrantTicket />
      </div>

      <RoadStrip />
    </section>
  );
}

function GrantTicket() {
  return (
    <div className="relative mx-auto w-full max-w-sm animate-rise [animation-delay:150ms] lg:mx-0 lg:justify-self-end">
      {/* Rotating badge */}
      <div className="absolute -top-12 -left-10 z-10 hidden size-32 sm:block" aria-hidden>
        <svg viewBox="0 0 100 100" className="size-full animate-spin-slow text-ink">
          <defs>
            <path id="circle" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
          </defs>
          <circle cx="50" cy="50" r="49" className="fill-gold" />
          <text className="fill-current font-mono text-[9.5px] tracking-[0.18em] uppercase">
            <textPath href="#circle">Equity free · Cohort 07 · Apply now ·</textPath>
          </text>
        </svg>
        <Sparkle className="absolute inset-0 m-auto size-7 text-ink" />
      </div>

      <div className="relative rotate-3 overflow-hidden rounded-[28px] bg-ink text-paper shadow-[0_40px_80px_-30px_rgb(15_20_18/0.6)] transition-transform duration-500 hover:rotate-0">
        <div className="absolute -top-20 -right-20 size-56 rounded-full bg-gold/25 blur-3xl" aria-hidden />
        <div className="relative p-7">
          <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.25em] text-paper/50 uppercase">
            <span>Grant voucher</span>
            <span>No. 07—184</span>
          </div>
          <p className="mt-8 font-mono text-[11px] tracking-[0.2em] text-gold uppercase">Up to</p>
          <p className="font-display text-[clamp(3rem,20vw,4.5rem)] leading-none">$400,000</p>
          <p className="mt-2 font-mono text-xs tracking-[0.15em] text-paper/70 uppercase">Grants from $2,000</p>
          <p className="mt-3 text-sm text-paper/60">Non-dilutive. No interest. No strings — just milestones.</p>
        </div>

        <div className="relative flex items-center">
          <span className="-ml-3 size-6 rounded-full bg-paper" />
          <span className="h-px flex-1 border-t-2 border-dashed border-paper/20" />
          <span className="-mr-3 size-6 rounded-full bg-paper" />
        </div>

        <dl className="relative grid grid-cols-2 gap-x-6 gap-y-5 p-7 text-sm">
          {[
            ["Passenger", "New & existing ventures"],
            ["Equity", "0.00%"],
            ["Departs", "Feb 2027"],
            ["Destination", "Product-market fit"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="font-mono text-[10px] tracking-[0.2em] text-paper/45 uppercase">{k}</dt>
              <dd className="mt-1 font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex h-12 items-end gap-[3px] px-7 pb-5" aria-hidden>
          {Array.from({ length: 44 }, (_, i) => (
            <span key={i} className="bg-paper/70" style={{ width: (i * 7) % 3 === 0 ? 3 : 1.5, height: `${60 + ((i * 37) % 40)}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
