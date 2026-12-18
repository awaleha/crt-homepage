import type { Metadata } from "next";
import { ProjectRow } from "@/components/ProjectRow";
import { projects, site } from "@/resources/content";

export const metadata: Metadata = {
  title: "work",
  description: `projects by Awale Hassan, from a homelab status service and a CRT homepage to banking dashboards.`,
  alternates: { canonical: `${site.baseURL}/work` },
};

export default function Work() {
  return (
    <>
      <header className="pt-14 md:pt-24">
        <h1 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">work</h1>
        <p className="mt-4 max-w-xl leading-relaxed text-mute">
          things i've built. the case studies carry the detail: architecture, decisions, and the
          parts that didn't survive contact with reality.
        </p>
      </header>
      <img
        src="/images/linkedin-banner.png"
        alt="linkedin banner: a pixel-art terminal window next to a git session that commits 340 files as cleanups and force pushes to main"
        width={1584}
        height={396}
        className="mt-10 w-full rounded-[3px] border border-line md:mt-12"
      />
      <div className="mt-12 border-t border-line">
        {projects.map((project) => (
          <ProjectRow key={project.slug} project={project} />
        ))}
      </div>
    </>
  );
}
