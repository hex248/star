import { useSyncExternalStore } from "react";

/**
 * Which project's overlay is open. Set from the 3D scene (clicking a landed
 * piece), read by the DOM overlay.
 */

let openSlug: string | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export function openProject(slug: string) {
  openSlug = slug;
  emit();
}

export function closeProject() {
  openSlug = null;
  emit();
}

/** The open project's slug, for code outside React (the scene's frame loop). */
export const openProjectSlug = () => openSlug;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useOpenProject() {
  return useSyncExternalStore(
    subscribe,
    () => openSlug,
    () => null,
  );
}
