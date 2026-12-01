import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found | TEMVÉRA",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main className="nf">
      <img src="/assets/icon.webp" alt="" width={555} height={588} />
      <h1>This page isn&apos;t here</h1>
      <p>TEMVÉRA opens on 9 January 2027. The countdown is on the home page.</p>
      <Link className="btn" href="/">Go to the home page</Link>
    </main>
  );
}
