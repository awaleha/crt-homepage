import CrtHome from "@/components/CrtHome";
import { person } from "@/resources/content";

const NO_SCRIPT_LINKS = [
  { label: "work", href: "/work" },
  { label: "resume", href: "/resume.html" },
  { label: "github", href: "https://github.com/awaleha" },
  { label: "linkedin", href: "https://www.linkedin.com/in/awale-hassan-a50a59228" },
  { label: "email", href: "mailto:him@awalehassan.com" },
];

export default function Home() {
  return (
    <>
      <CrtHome />
      <noscript>
        <div className="fixed inset-0 z-[200] overflow-y-auto bg-ink px-6 py-10 text-text sm:px-10">
          <div className="mx-auto flex max-w-xl flex-col gap-6">
            <header>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-text">
                {person.name}
              </h1>
              <p className="mt-1 text-mute">
                {person.role} · {person.location}
              </p>
            </header>
            <p className="text-sm leading-relaxed text-mute">
              this homepage is a CRT tv that needs javascript. the links still work.
            </p>
            <ul className="flex flex-col gap-3 font-mono text-sm">
              {NO_SCRIPT_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-text underline decoration-cyan/50 underline-offset-4 transition-colors hover:text-cyan"
                  >
                    {link.label === "email" ? "him@awalehassan.com" : link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </noscript>
    </>
  );
}
