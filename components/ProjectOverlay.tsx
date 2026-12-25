"use client";

import { useEffect, useRef } from "react";
import { formatPeriod, type Project, type ProjectMedia, projectBySlug } from "@/content/projects";
import { closeProject, useOpenProject } from "./project-store";
import { RichText } from "./RichText";

/**
 * A project's details over the scene. Crisp DOM text, unlike the in-world
 * labels, so it stays readable. Opened by clicking a landed piece; Esc, the
 * close button or clicking outside closes it.
 */
export function ProjectOverlay() {
  const slug = useOpenProject();
  const project = slug ? projectBySlug(slug) : undefined;
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (project && !d.open) d.showModal();
    if (!project && d.open) d.close();
    // Pause the descent's scroll while the overlay has its own.
    document.documentElement.dataset.overlay = project ? "open" : "closed";
  }, [project]);

  return (
    <dialog
      ref={dialog}
      className="tape"
      aria-labelledby="tape-title"
      onClose={closeProject}
      // A click on the dialog itself (not the panel) is on the backdrop.
      onClick={(e) => e.target === e.currentTarget && closeProject()}
    >
      {project ? <Tape key={project.slug} project={project} /> : null}
    </dialog>
  );
}

function Tape({ project }: { project: Project }) {
  return (
    <div className="tape-panel">
      <button type="button" className="text-button tape-close" onClick={closeProject}>
        close
      </button>

      <div className="tape-body">
        <h2 id="tape-title" className="tape-title">
          {project.title}
        </h2>
        <p className="tape-meta">
          {formatPeriod(project.period)}
          {project.kind === "professional" ? <span className="tape-badge">Professional</span> : null}
          {project.builtWithAgents ? <span className="tape-badge">Built with agents</span> : null}
        </p>
        {project.links.live || project.links.source ? (
          <p className="tape-links">
            {project.links.live ? (
              <a href={project.links.live} target="_blank" rel="noopener noreferrer">
                Visit {project.title} ↗
              </a>
            ) : null}
            {project.links.source ? (
              <a href={project.links.source} target="_blank" rel="noopener noreferrer">
                Source code ↗
              </a>
            ) : null}
          </p>
        ) : null}

        {project.intro.map((paragraph, i) => (
          <p key={i} className="tape-intro">
            <RichText text={paragraph} />
          </p>
        ))}

        <ul className="tape-tags" aria-label="Technologies">
          {project.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>

        {project.sections.length > 0 ? (
          <div className="tape-sections">
            {project.sections.map((section) => (
              <section key={section.heading} className="tape-section">
                <h3>{section.heading}</h3>
                {section.paragraphs?.map((p, i) => (
                  <p key={i}>
                    <RichText text={p} />
                  </p>
                ))}
                {section.items ? (
                  <ul>
                    {section.items.map((item) => (
                      <li key={item}>
                        <RichText text={item} />
                      </li>
                    ))}
                  </ul>
                ) : null}
                {section.code ? <pre>{section.code.join("\n")}</pre> : null}
              </section>
            ))}
          </div>
        ) : null}

        <Gallery media={project.media} />
      </div>
    </div>
  );
}

/** Screenshots, split into their groups where a project has them. */
function Gallery({ media }: { media: ProjectMedia[] }) {
  if (media.length === 0) return null;
  const groups = new Map<string, ProjectMedia[]>();
  for (const item of media) {
    const group = item.group ?? "Screenshots";
    groups.set(group, [...(groups.get(group) ?? []), item]);
  }
  return (
    <>
      {[...groups].map(([heading, items]) => (
        <section key={heading} className="tape-gallery">
          <h3>{heading}</h3>
          <div className="tape-grid">
            {items.map((item) => (
              <figure key={item.src}>
                {item.src.endsWith(".mp4") ? (
                  <Clip item={item} />
                ) : (
                  // Plain img: these are full-size originals from ob248.com, loaded only when a project is opened.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.src} alt={item.caption} loading="lazy" decoding="async" />
                )}
                <figcaption>{item.caption}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

/** Plays by itself, except for anyone who prefers less motion. */
function Clip({ item }: { item: ProjectMedia }) {
  const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <video
      src={item.src}
      poster={item.poster}
      aria-label={item.caption}
      autoPlay={!isStill}
      controls={isStill}
      muted
      loop
      playsInline
    />
  );
}
