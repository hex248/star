import { EnterGate } from "@/components/EnterGate";
import { ProjectOverlay } from "@/components/ProjectOverlay";
import { ProjectSections } from "@/components/ProjectSections";
import { SceneLoader } from "@/components/scene/SceneLoader";

export default function Home() {
  return (
    <main>
      <h1 className="sr-only">ob248</h1>
      <div className="scene" aria-hidden="true">
        <SceneLoader />
      </div>
      <ProjectSections />
      <ProjectOverlay />
      <EnterGate />
      <nav aria-label="Other sites" className="site-links">
        <a href="https://ob248.com" className="text-button">
          ob248
        </a>
      </nav>
    </main>
  );
}
