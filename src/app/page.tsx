import { ApplyProvider } from "@/components/apply/apply-context";
import { Fleet } from "@/components/landing/fleet";
import { Hero, Nav } from "@/components/landing/hero";
import { Faq, FinalCta, Footer, Founders, Impact, Marquee, Route, Tracks } from "@/components/landing/sections";

export default function Home() {
  return (
    <ApplyProvider>
      <Nav />
      <main className="flex-1 overflow-x-clip">
        <Hero />
        <Marquee />
        <Fleet />
        <Impact />
        <Tracks />
        <Route />
        <Founders />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </ApplyProvider>
  );
}
