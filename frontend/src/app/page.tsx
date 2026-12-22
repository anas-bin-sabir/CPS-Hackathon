import { ContactSection } from "@/components/landing/contact-section";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Faq, Hero, PrivacySafety, WhoItsFor, WhyTacit } from "@/components/landing/landing-sections";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { ToolsCarousel } from "@/components/landing/tools-carousel";

/**
 * Landing page, top to bottom. Sections alternate between the lavender gradient and white so the
 * rhythm stays even:
 *
 *   header → hero → why TACIT → how it works → what's included → who it's for → privacy and
 *   safety → FAQ → contact → footer
 *
 * Everything here is a static, demo-safe preview: no chat, no diagnosis, no backend calls except
 * the contact form.
 */
export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex w-full flex-1 flex-col">
        <Hero />
        <WhyTacit />
        <HowItWorks />
        <ToolsCarousel />
        <WhoItsFor />
        <PrivacySafety />
        <Faq />
        <ContactSection />
      </main>
      <SiteFooter />
    </>
  );
}
