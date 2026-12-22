import { formatPeriod, projects } from "@/content/projects";

/**
 * One screen-tall section per project, in descent order, then one for the
 * star's heart at the bottom. They give the page
 * its scroll height (scroll drives the 3D camera) and carry each project as
 * server-rendered HTML for search engines, LLMs and screen readers. The text is
 * visually hidden: the 3D scene is what people see.
 */
export function ProjectSections() {
  return (
    <ol className="descent" aria-label="Projects">
      {projects.map((project) => (
        <li key={project.slug} className="descent-section" id={project.slug}>
          <article className="sr-only">
            <h2>{project.title}</h2>
            <p>
              <time dateTime={project.period.from}>{formatPeriod(project.period)}</time>
              {project.kind === "professional" ? " · Professional" : null}
              {project.builtWithAgents ? " · Built with agents" : null}
            </p>
            <p>{project.summary}</p>
            <ul aria-label="Technologies">
              {project.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            {project.links.live ? <a href={project.links.live}>Visit {project.title}</a> : null}
            {project.links.source ? <a href={project.links.source}>Source code</a> : null}
          </article>
        </li>
      ))}
      {/* The star's heart, below the last project. */}
      <li className="descent-section" aria-hidden="true" />
    </ol>
  );
}
