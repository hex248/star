import { Fragment } from "react";

const TOKENS = /(\[[^\]]+\]\([^)]+\)|`[^`]+`)/g;

/** Renders project text: `[label](url)` links and `code` spans. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(TOKENS).map((part, i) => {
        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) {
          return (
            <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">
              {link[1]}
            </a>
          );
        }
        if (part.startsWith("`") && part.endsWith("`") && part.length > 1) return <code key={i}>{part.slice(1, -1)}</code>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}
