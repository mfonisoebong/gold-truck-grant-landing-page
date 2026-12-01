import { ApplyButton } from "@/components/apply/apply-context";
import { Truck } from "@/components/illustrations/truck";
import { Eyebrow, Logo, Sparkle, TruckIcon } from "./brand";

const SECTORS = ["Fintech", "Agritech", "Climate", "Healthtech", "Logistics", "Edtech", "Creator tools", "Deep tech", "Mobility", "Energy"];

export function Marquee() {
  const items = [...SECTORS, ...SECTORS];
  return (
    <div className="relative -rotate-1 overflow-hidden border-y border-ink bg-ink py-5 text-paper">
      <div className="flex w-max animate-marquee items-center gap-10 whitespace-nowrap">
        {items.map((s, i) => (
          <span key={i} className="flex items-center gap-10 font-display text-3xl italic sm:text-4xl" aria-hidden={i >= SECTORS.length}>
            {s}
            <Sparkle className="size-5 text-gold" />
          </span>
        ))}
      </div>
    </div>
  );
}

export function Impact() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-28">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <Eyebrow className="text-ink/60">Mileage so far</Eyebrow>
          <h2 className="mt-4 max-w-2xl font-display text-5xl leading-[1] text-ink sm:text-6xl">
            Capital that shows up <em>early</em>, and stays for the long haul.
          </h2>
        </div>
        <p className="max-w-sm text-ink/65">
          Since 2019 we&apos;ve backed founders at the messy beginning and ventures deep into the long haul of scaling — often
          before anyone else is paying attention.
        </p>
      </div>

      <div className="mt-14 grid auto-rows-[minmax(11rem,auto)] grid-cols-1 gap-4 md:grid-cols-4">
        <div className="relative overflow-hidden rounded-3xl bg-gold p-8 md:col-span-2 md:row-span-2">
          <TruckIcon className="absolute -right-10 -bottom-10 size-72 text-ink/10" />
          <p className="font-mono text-xs tracking-[0.2em] text-ink/60 uppercase">Deployed to date</p>
          <p className="mt-4 font-display text-[clamp(4.5rem,11vw,8.5rem)] leading-[0.85] text-ink">$14M</p>
          <p className="mt-6 max-w-xs text-ink/75">
            Across 6 cohorts, funded by our haulage profits and every dollar of it equity-free. Founders keep 100% of what they build.
          </p>
        </div>
        <Stat value="184" label="Startups funded" className="bg-ink text-paper" />
        <Stat value="71%" label="Raised a follow-on round within 18 months" className="bg-moss text-paper" />
        <Stat value="27" label="Countries with a Gold Truck founder" className="border border-ink/15 bg-white/60" />
        <Stat value="43%" label="Of grantees are women-led teams" className="border border-ink/15 bg-white/60" />
      </div>
    </section>
  );
}

function Stat({ value, label, className }: { value: string; label: string; className: string }) {
  return (
    <div className={`flex flex-col justify-between rounded-3xl p-7 ${className}`}>
      <p className="font-display text-6xl leading-none">{value}</p>
      <p className="mt-6 text-sm opacity-75">{label}</p>
    </div>
  );
}

const TRACKS = [
  {
    name: "Spark",
    amount: "$2K–$50K",
    stage: "New startup · idea to launch",
    blurb: "Just getting started? We fund new founders with a sharp insight and the grit to put a first product in front of customers.",
    perks: ["6-week build sprint", "Cloud & tooling credits", "Weekly operator office hours"],
  },
  {
    name: "Ignition",
    amount: "$50K–$150K",
    stage: "Early venture · first customers",
    blurb: "Already trading, with users and signal. We fund the push from early adopters to a repeatable growth engine.",
    perks: ["Dedicated venture partner", "Go-to-market playbooks", "Investor-ready data room review"],
    featured: true,
  },
  {
    name: "Haul",
    amount: "$150K–$400K",
    stage: "Existing venture · scaling",
    blurb: "For established ventures with revenue that need patient capital to expand into new countries or markets without giving up equity.",
    perks: ["Regulatory & licensing support", "Enterprise intros", "Global Demo Day"],
  },
];

export function Tracks() {
  return (
    <section id="tracks" className="scroll-mt-28 bg-paper-deep/60 py-28">
      <div className="mx-auto max-w-6xl px-5">
        <Eyebrow className="text-ink/60">Grant tracks</Eyebrow>
        <h2 className="mt-4 max-w-3xl font-display text-5xl leading-[1] text-ink sm:text-6xl">
          Starting out or already on the road — there&apos;s a lane for <em>where you are</em>.
        </h2>
        <p className="mt-6 max-w-xl text-ink/65">
          Grants range from <strong className="font-semibold text-ink">$2,000 to $400,000</strong>, sized to your stage and the
          plan you bring us.
        </p>

        <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {TRACKS.map((t) => (
            <article
              key={t.name}
              className={`group relative flex flex-col rounded-3xl p-8 transition duration-300 hover:-translate-y-1.5 ${
                t.featured ? "bg-ink text-paper shadow-[0_30px_60px_-30px_rgb(15_20_18/0.7)]" : "border border-ink/15 bg-paper hover:border-ink"
              }`}
            >
              {t.featured && (
                <span className="absolute top-6 right-6 rounded-full bg-gold px-3 py-1 font-mono text-[10px] tracking-widest text-ink uppercase">
                  Most funded
                </span>
              )}
              <p className={`font-mono text-[11px] tracking-[0.2em] uppercase ${t.featured ? "pr-28 text-gold" : "text-ink/50"}`}>{t.stage}</p>
              <h3 className="mt-6 font-display text-5xl italic">{t.name}</h3>
              <p className="mt-2 text-sm opacity-60">Grant range</p>
              <p className="font-display text-[clamp(2.25rem,14vw,3rem)] leading-none whitespace-nowrap">{t.amount}</p>
              <p className="mt-6 leading-relaxed opacity-75">{t.blurb}</p>
              <ul className="mt-8 flex flex-col gap-3 border-t border-current/15 pt-6 text-sm">
                {t.perks.map((p) => (
                  <li key={p} className="flex items-center gap-3">
                    <Sparkle className={`size-3 shrink-0 ${t.featured ? "text-gold" : "text-gold-deep"}`} />
                    {p}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const STOPS = [
  { n: "01", title: "Apply", time: "~10 minutes", body: "Share who you are, a selfie and (optionally) your CV. No pitch deck required at this stop." },
  { n: "02", title: "Verify", time: "~2 minutes", body: "Quick KYC with a government ID (driver’s license, state ID or passport), your date of birth and a photo or scan of the ID, so funds only reach real founders." },
  { n: "03", title: "Pitch", time: "Within 14 days", body: "A 30-minute conversation with two operators and one past grantee. Real questions, no theatre." },
  { n: "04", title: "Funded", time: "Within 21 days", body: "Decision in your inbox. Grant disbursed in milestone tranches straight to your business account." },
];

export function Route() {
  return (
    <section id="route" className="scroll-mt-28 overflow-hidden bg-moss py-28 text-paper">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div>
            <Eyebrow className="text-gold">The route</Eyebrow>
            <h2 className="mt-4 max-w-xl font-display text-5xl leading-[1] sm:text-6xl">
              Four stops from application to <em className="text-gold">funded</em>.
            </h2>
          </div>
          <ApplyButton>Start the engine</ApplyButton>
        </div>

        <div className="relative mt-20">
          {/* Road */}
          <div className="absolute top-6 right-0 left-0 hidden h-px border-t-2 border-dashed border-paper/25 lg:block" aria-hidden />

          <ol className="grid grid-cols-1 gap-10 lg:grid-cols-4 lg:gap-6">
            {STOPS.map((s, i) => (
              <li key={s.n} className="relative flex gap-5 lg:block">
                {i === STOPS.length - 1 ? (
                  <span className="relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full bg-gold text-ink">
                    <TruckIcon className="size-6" />
                    <span className="sr-only">{s.n}</span>
                  </span>
                ) : (
                  <span className="relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-gold bg-moss font-mono text-sm text-gold">
                    {s.n}
                  </span>
                )}
                <div className="lg:mt-8 lg:pr-6">
                  <p className="font-mono text-[11px] tracking-[0.2em] text-gold uppercase">{s.time}</p>
                  <h3 className="mt-2 font-display text-4xl">{s.title}</h3>
                  <p className="mt-3 leading-relaxed text-paper/70">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const FOUNDERS = [
  {
    quote:
      "Every other funder wanted to see traction first. Gold Truck funded the thing that got us traction. We went from 40 farmers on WhatsApp to 6,000 on our app in a year.",
    name: "Tobi Adeyemi",
    company: "Harvestline · Agritech",
    cohort: "Cohort 03",
    tone: "bg-gold",
  },
  {
    quote:
      "The money mattered, but the Tuesday calls with operators who had done it before mattered more. Zero equity meant we walked into our seed round with a clean cap table.",
    name: "Sofía Marín",
    company: "Ledgerly · Fintech",
    cohort: "Cohort 05",
    tone: "bg-clay",
  },
  {
    quote: "Applied on a Sunday night from my phone. Pitched two weeks later. Funded by month end. That speed is rare.",
    name: "Arjun Mehta",
    company: "Coldchain Co · Logistics",
    cohort: "Cohort 06",
    tone: "bg-moss",
  },
];

export function Founders() {
  return (
    <section id="founders" className="scroll-mt-28 mx-auto max-w-6xl px-5 py-28">
      <Eyebrow className="text-ink/60">From the passenger seat</Eyebrow>
      <h2 className="mt-4 max-w-2xl font-display text-5xl leading-[1] text-ink sm:text-6xl">
        Founders who <em>caught</em> the truck.
      </h2>

      <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
        {FOUNDERS.map((f, i) => (
          <figure
            key={f.name}
            className={`flex flex-col justify-between rounded-3xl border border-ink/15 bg-white/60 p-8 ${i === 1 ? "md:translate-y-10" : ""}`}
          >
            <blockquote className="font-display text-2xl leading-snug text-ink">&ldquo;{f.quote}&rdquo;</blockquote>
            <figcaption className="mt-10 flex items-center gap-4">
              <span className={`flex size-12 items-center justify-center rounded-full font-semibold text-paper ${f.tone}`}>
                {f.name
                  .split(" ")
                  .map((p) => p[0])
                  .join("")}
              </span>
              <span>
                <span className="block font-semibold text-ink">{f.name}</span>
                <span className="block text-sm text-ink/55">
                  {f.company} · {f.cohort}
                </span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "Do you really take zero equity?",
    a: "Yes. Gold Truck grants are non-dilutive and non-repayable. We ask for milestone updates and that you pay it forward by mentoring a future cohort.",
  },
  {
    q: "Who is eligible?",
    a: "Both new startups and existing ventures. Whether you're at the idea stage or already trading with customers and revenue, you can apply. Founders from any country can apply; at least one founder must be 18 or older.",
  },
  {
    q: "How much can I receive?",
    a: "Grants range from $2,000 to $400,000. New startups typically start in the Spark track ($2K–$50K); established ventures with revenue can apply for up to $400,000 through Haul. The final amount is sized to your stage and plan.",
  },
  {
    q: "Why do you need my ID and date of birth?",
    a: "Grants are disbursed to verified individuals and businesses only. Your ID details, date of birth and (for US applicants, optionally) the last 4 digits of your SSN are used solely to confirm your identity and protect against fraud — never sold, never shared for marketing.",
  },
  {
    q: "Do I need a pitch deck or CV?",
    a: "No deck needed to apply. A CV or résumé is optional, but it helps the panel understand your background faster.",
  },
  {
    q: "Can I apply if I was rejected before?",
    a: "Absolutely. Around one in five of our grantees were funded on their second application. Show us what changed.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-28 border-t border-ink/10 py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-5 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <Eyebrow className="text-ink/60">Questions</Eyebrow>
          <h2 className="mt-4 font-display text-5xl leading-[1] text-ink sm:text-6xl">
            Before you <em>buckle up</em>.
          </h2>
          <p className="mt-6 max-w-sm text-ink/65">
            Something else on your mind? Write to{" "}
            <a href="mailto:grants@goldtruck.org" className="font-medium text-ink underline decoration-gold decoration-2 underline-offset-4">
              grants@goldtruck.org
            </a>
            .
          </p>
        </div>
        <div className="divide-y divide-ink/15 border-y border-ink/15">
          {FAQS.map((f) => (
            <details key={f.q} className="group py-6 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold text-ink">
                {f.q}
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-ink/20 transition duration-300 group-open:rotate-45 group-open:border-gold group-open:bg-gold">
                  <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M8 2v12M2 8h12" strokeLinecap="round" />
                  </svg>
                </span>
              </summary>
              <p className="mt-4 max-w-xl leading-relaxed text-ink/70">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="px-5 pb-10">
      <div className="grain relative mx-auto max-w-6xl overflow-hidden rounded-[40px] bg-gold px-8 py-20 text-center sm:px-16 sm:py-28">
        <Sparkle className="absolute top-10 right-12 size-10 text-ink" />
        <p className="relative font-mono text-xs tracking-[0.25em] text-ink/70 uppercase">Cohort 07 · Applications close 31.01.2027</p>
        <h2 className="relative mx-auto mt-6 max-w-3xl font-display text-[clamp(3rem,8vw,6.5rem)] leading-[0.92] text-ink">
          The truck leaves in <em>February</em>. Get on board.
        </h2>
        <div className="relative mt-10 flex justify-center">
          <ApplyButton variant="ink">Apply for a grant</ApplyButton>
        </div>
        <div className="relative mx-auto mt-16 max-w-xl" aria-hidden>
          <Truck trailer="var(--color-ink)" cab="var(--color-moss)" labelColor="var(--color-gold)" className="w-full" />
          <div className="h-2 rounded-full bg-ink/15" />
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-5 py-10 text-sm text-ink/60 sm:flex-row sm:items-center">
      <Logo className="text-ink" />
      <p>© 2026 Gold Truck Foundation. Equity-free grants for builders.</p>
      <div className="flex gap-5">
        <a href="#faq" className="hover:text-ink">
          FAQ
        </a>
        <a href="mailto:grants@goldtruck.org" className="hover:text-ink">
          Contact
        </a>
      </div>
    </footer>
  );
}
