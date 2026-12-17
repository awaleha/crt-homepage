import Link from "next/link";

const ITEMS = [
  { href: "/mock/litany", label: "1 litany" },
  { href: "/mock/flip", label: "2 flip" },
  { href: "/mock/crt", label: "3 crt" },
  { href: "/mock/marquee", label: "wildcard marquee" },
];

export function MockNav({ active }: { active: string }) {
  return (
    <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[0.6875rem] tracking-[0.08em]">
      {ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={
            item.href === active ? "text-cyan" : "text-mute transition-colors hover:text-text"
          }
        >
          {item.label}
        </Link>
      ))}
      <Link href="/" className="text-mute transition-colors hover:text-text">
        live home
      </Link>
    </nav>
  );
}
