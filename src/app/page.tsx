import { Enter } from "@/components/site/enter";
import { Hero } from "@/components/site/hero";
import { Nav } from "@/components/site/nav";
import { Faq, Footer, Manifesto, Marquee, Steps } from "@/components/site/sections";
import { HomeSwitch } from "@/components/tournament/home-switch";

export default function Home() {
  return (
    <HomeSwitch>
      <Nav />
      <main id="top" className="flex-1">
        <Hero />
        <Marquee />
        <Manifesto />
        <Steps />
        <Enter />
        <Faq />
      </main>
      <Footer />
    </HomeSwitch>
  );
}
