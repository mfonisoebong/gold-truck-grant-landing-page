import Image from "next/image";
import type { ComponentType } from "react";
import { DepotScene, HighwayScene, NightScene } from "@/components/illustrations/truck";
import { Eyebrow } from "./brand";

/**
 * Gallery cards. Each shows a brand illustration until you add a real photo:
 * drop the file in /public/images and set `photo`, e.g. photo: "/images/fleet-highway.jpg".
 */
const GALLERY: { title: string; caption: string; alt: string; photo?: string; Scene: ComponentType }[] = [
  {
    title: "On a cross-border corridor",
    caption: "Dawn run",
    alt: "A Gold Truck articulated lorry on the highway at sunrise",
    Scene: HighwayScene,
  },
  {
    title: "Depot 07",
    caption: "Loading bays",
    alt: "Gold Truck trailers at the loading bays of a Gold Truck depot",
    Scene: DepotScene,
  },
  {
    title: "Overnight between hubs",
    caption: "Night haul",
    alt: "A Gold Truck lorry driving at night with headlights on",
    Scene: NightScene,
  },
];

function GalleryCard({ item, className = "" }: { item: (typeof GALLERY)[number]; className?: string }) {
  const { Scene } = item;
  return (
    <figure className={`group relative overflow-hidden rounded-3xl bg-ink ${className}`}>
      <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-105">
        {item.photo ? (
          <Image src={item.photo} alt={item.alt} fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" />
        ) : (
          <Scene />
        )}
      </div>
      <figcaption className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-2xl bg-paper/85 px-4 py-3 backdrop-blur">
        <span className="text-sm font-semibold text-ink">{item.title}</span>
        <span className="shrink-0 font-mono text-[10px] tracking-[0.2em] text-ink/55 uppercase">{item.caption}</span>
      </figcaption>
    </figure>
  );
}

export function Fleet() {
  const [highway, depot, night] = GALLERY;
  return (
    <section id="story" className="scroll-mt-28 mx-auto max-w-6xl px-5 py-28">
      <div className="grid grid-cols-1 gap-14 lg:grid-cols-[1fr_1.35fr] lg:items-center">
        <div>
          <Eyebrow className="text-ink/60">Born on the road</Eyebrow>
          <h2 className="mt-4 font-display text-5xl leading-[1] text-ink sm:text-6xl">
            We move goods for a living. Now we move <em>founders</em>.
          </h2>
          <p className="mt-6 max-w-md leading-relaxed text-ink/70">
            Gold Truck started with one truck and a single long-haul route. Every grant is funded by profits from our haulage business —
            and every founder gets access to the thing we know best: getting things where they need to go.
          </p>
          <ul className="mt-8 flex flex-col gap-3 text-sm text-ink/80">
            {[
              "Discounted freight & last-mile delivery for grantees",
              "Warehouse space at our depots for hardware & D2C startups",
              "Intros to the manufacturers, farms and retailers we haul for",
            ].map((perk) => (
              <li key={perk} className="flex items-start gap-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold ring-4 ring-gold/25" />
                {perk}
              </li>
            ))}
          </ul>
          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-ink/15 pt-6 sm:gap-6">
            {[
              ["320+", "trucks in the fleet"],
              ["18", "countries covered"],
              ["14M km", "driven every year"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="sr-only">{l}</dt>
                <dd className="font-display text-[clamp(1.25rem,6vw,1.875rem)] whitespace-nowrap text-ink sm:text-4xl">{v}</dd>
                <dd className="mt-1 text-xs text-ink/55">{l}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="grid h-[34rem] grid-cols-2 grid-rows-[1.15fr_1fr] gap-4 sm:h-[38rem]">
          <GalleryCard item={highway} className="col-span-2" />
          <GalleryCard item={depot} className="hidden sm:block" />
          <GalleryCard item={night} className="col-span-2 sm:col-span-1" />
        </div>
      </div>
    </section>
  );
}
