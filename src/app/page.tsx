import Link from "next/link";
import { StatusStrip } from "@/components/status";
import { home } from "@/resources/content";

export default function Home() {
  return (
    <div className="home-stage">
      <section>
        <div className="grid items-end gap-10 lg:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="rise">
            <h1 className="whitespace-pre-line font-display text-[2.75rem] font-semibold leading-[1.04] tracking-tight md:text-[3.9rem]">
              {home.headline}
            </h1>
            <p className="whitespace-pre-line mt-6 max-w-xl text-lg leading-relaxed text-mute">{home.subline}</p>
            <div className="mt-8 flex gap-6 text-[0.9375rem]">
              <Link href="/work" className="link-quiet">
                the work
              </Link>
              <Link href="/about" className="link-quiet">
                about me
              </Link>
            </div>
          </div>
          <figure className="rise-2">
            <img
              src={home.tower.src}
              alt={home.tower.alt}
              width={1500}
              height={749}
              className="w-full rounded-[3px] border border-line"
            />
            <figcaption className="mono-label mt-2.5 text-right">{home.tower.caption}</figcaption>
          </figure>
        </div>
      </section>

      <div>
        <StatusStrip />
      </div>
    </div>
  );
}
