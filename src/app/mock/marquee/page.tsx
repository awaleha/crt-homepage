import Link from "next/link";
import { MockNav } from "@/components/MockNav";
import { MOCK_STORIES } from "@/lib/mock-stories";
import { home, nav, social } from "@/resources/content";

export default function MarqueeMock() {
  const copy = [...MOCK_STORIES, ...MOCK_STORIES];

  return (
    <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-ink text-text">
      <header className="flex shrink-0 items-baseline justify-between gap-4 px-5 pt-6 sm:px-8">
        <Link href="/" className="font-display text-[1.05rem] font-semibold tracking-tight">
          internet, writ small.
        </Link>
        <MockNav active="/mock/marquee" />
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 px-4 sm:gap-10">
        <h1 className="whitespace-pre-line text-center font-display text-[15vw] font-semibold leading-[1.02] tracking-tight sm:text-[8.5rem]">
          {home.headline}
        </h1>
        <p className="mono-label text-center">live from stygai · the server on my desk</p>
      </div>

      <div className="group relative w-full shrink-0 overflow-hidden border-y border-line py-4">
        <div className="flex w-max animate-[mock-marquee_75s_linear_infinite] group-hover:[animation-play-state:paused] motion-reduce:animate-none">
          {[0, 1].map((dup) => (
            <div
              key={dup}
              aria-hidden={dup === 1}
              className="flex shrink-0 items-center"
            >
              {copy.map((story, i) => (
                <div key={`${dup}-${story.key}-${i}`} className="flex items-center">
                  <span aria-hidden className="mx-8 h-3 w-px bg-line sm:mx-12" />
                  <span className="flex items-center gap-2.5 whitespace-nowrap font-mono text-[0.8125rem]">
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: story.color }}
                    />
                    <span
                      className="uppercase tracking-[0.08em]"
                      style={{ color: story.color }}
                    >
                      {story.label}
                    </span>
                    {story.items.map((item) => (
                      <span key={item.label} className="text-mute">
                        <span className="opacity-60">{item.label} </span>
                        <span className="text-text">
                          {item.value}
                          {item.unit ?? ""}
                        </span>
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-5 sm:px-8">
        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.6875rem] tracking-[0.08em]">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-mute transition-colors hover:text-text"
            >
              {item.label}
            </Link>
          ))}
          {social.map((item) => (
            <a
              key={item.name}
              href={item.href}
              className="text-mute transition-colors hover:text-text"
            >
              {item.name}
            </a>
          ))}
        </div>
        <span className="mono-label">stygai · Intel N100 · 16 gb · zfs 10.9 tb</span>
      </footer>
    </div>
  );
}
