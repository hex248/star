import { EnterGate } from "@/components/EnterGate";
import { SceneLoader } from "@/components/scene/SceneLoader";

export default function Home() {
  return (
    <main>
      <h1 className="sr-only">ob248</h1>
      <div className="scene" aria-hidden="true">
        <SceneLoader />
      </div>
      <EnterGate />
    </main>
  );
}
