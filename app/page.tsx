import Countdown from "@/components/Countdown";
import { countdownMarkup } from "@/lib/countdown-markup";
import { site } from "@/lib/site";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "OnlineStore",
      "@id": `${site.url}/#store`,
      name: site.name,
      url: site.url,
      logo: `${site.url}/assets/logo-512.png`,
      image: `${site.url}/og.jpg`,
      description: site.description,
      email: site.email,
      telephone: `+${site.whatsapp}`,
      areaServed: { "@type": "Country", name: "Nigeria" },
      sameAs: [`https://instagram.com/${site.instagram}`],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer service",
        telephone: `+${site.whatsapp}`,
        email: site.supportEmail,
        areaServed: "NG",
        availableLanguage: "English",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${site.url}/#website`,
      name: site.name,
      url: site.url,
      publisher: { "@id": `${site.url}/#store` },
      inLanguage: "en-NG",
    },
  ],
};

export default function Home() {
  return (
    <>
      <main id="countdown" data-launch={site.launchISO} dangerouslySetInnerHTML={{ __html: countdownMarkup }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Countdown />
    </>
  );
}
