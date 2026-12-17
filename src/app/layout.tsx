import type { Metadata } from "next";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { TopBar } from "@/components/TopBar";
import { faviconScript } from "@/lib/favicon-script";
import { fonts } from "@/lib/fonts";
import { person, site } from "@/resources/content";

const OG_IMAGE = "/images/og/awale-hassan-crt.jpg";

export const metadata: Metadata = {
  metadataBase: new URL(site.baseURL),
  title: {
    default: site.title,
    template: `%s · ${person.name}`,
  },
  description: site.description,
  openGraph: {
    type: "website",
    locale: "en_CA",
    url: site.baseURL,
    title: site.title,
    description: site.description,
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "a crt tv on the homepage, tuned to 41 degrees, machine temperature",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: site.title,
    description: site.description,
    images: [OG_IMAGE],
  },
};

const personSchema = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: person.name,
  jobTitle: person.role,
  email: person.email,
  url: site.baseURL,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Toronto",
    addressCountry: "CA",
  },
  sameAs: ["https://github.com/awaleha"],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${fonts.display.variable} ${fonts.body.variable} ${fonts.mono.variable}`}
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema) }}
        />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static favicon loop, no user input */}
        <script dangerouslySetInnerHTML={{ __html: faviconScript }} />
        <div className="mx-auto flex min-h-screen w-full max-w-[68rem] flex-col px-4 sm:px-6">
          <TopBar />
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
