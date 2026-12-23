/**
 * Portfolio projects: the one source for the 3D descent, project overlays and
 * the server-rendered layer (HTML, structured data, llms.txt).
 *
 * Imported from ob248.com's src/projects. Projects hidden there (flackie,
 * shleep, watercooler) are left out. Media lives in public/projects/<slug>/.
 *
 * Text fields may use `[label](url)` links and `code` spans.
 */

export type ProjectKind = "professional" | "personal";

/** "YYYY" or "YYYY-MM". */
export type YearMonth = string;

export type ProjectSection = {
  heading: string;
  paragraphs?: string[];
  items?: string[];
  /** Lines of a code block. */
  code?: string[];
};

export type ProjectMedia = {
  src: string;
  caption: string;
  /** Gallery heading when a project's media is split, e.g. MIZU's pre-production. */
  group?: string;
};

export type Project = {
  slug: string;
  title: string;
  /** One line, as on the project list. */
  summary: string;
  kind: ProjectKind;
  builtWithAgents?: boolean;
  period: { from: YearMonth; to?: YearMonth | "present" };
  tags: string[];
  icon: string;
  links: { live?: string; source?: string };
  intro: string[];
  sections: ProjectSection[];
  media: ProjectMedia[];
};

const media = (slug: string, items: [file: string, caption: string, group?: string][]): ProjectMedia[] =>
  items.map(([file, caption, group]) => ({ src: `/projects/${slug}/${file}`, caption, ...(group && { group }) }));

const PROJECTS: Project[] = [
  {
    slug: "star",
    title: "star",
    summary: "An interactive 3D portfolio: break a whispering star, follow its pieces down to my projects, and put it back together.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["Web", "Next.js", "React", "TypeScript", "Three.js", "WebGL", "GLSL", "3D", "Web Audio"],
    icon: "/projects/star/icon.svg",
    links: { live: "https://star.ob248.com", source: "https://github.com/hex248/star" },
    intro: [
      "star.ob248.com is my portfolio as a 3D experience. A glowing star pleads with you not to click it. Each click cracks it further until it shatters. Its pieces fall into a shaft, one landing beside each project, and at the bottom you find its heart, which rewinds everything back into a whole star.",
      "Everything is rendered at a quarter of the screen's resolution through a single custom post-processing pass that adds a glow and a VHS look, so the scene, the cracks and the whispered text all share one retro picture.",
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Procedurally modelled star, compressed with meshopt and loaded as a GLB",
          "Cracks that spread from where you click, drawn in the shader with 3D Voronoi",
          "Runtime Voronoi fracture into one piece per project, with landing physics",
          "Scroll-driven descent with a camera that falls and rises with the pieces",
          "Single-pass post-processing: low-res render, glow and VHS effects",
          "Synthesised sound effects and a whispered voice that breaks down as the star cracks",
          "Server-rendered project content for search engines and screen readers",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "Next.js (App Router) + TypeScript",
          "React Three Fiber + three.js",
          "Custom GLSL shaders",
          "glTF-Transform + meshoptimizer",
          "Web Audio API",
          "macOS speech synthesis + Python (NumPy/SciPy) for the voice",
        ],
      },
    ],
    media: media("star", [
      ["star.png", "The star, asking not to be clicked"],
      ["descent.png", "A project in the descent"],
      ["heart.png", "The star's heart, at the bottom"],
    ]),
  },
  {
    slug: "earworm",
    title: "earworm",
    summary: "Compose looping music for games and sites as code, played by a recorded orchestra. Built with Blood, for agents.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["Blood", "Audio", "Music", "CLI", "AI Agents", "WebAssembly", "Web", "TypeScript", "Three.js", "GLSL", "Web Audio"],
    icon: "/projects/earworm/icon.png",
    links: { live: "https://earworm.oliverbryan.com", source: "https://github.com/hex248/earworm" },
    intro: [
      "earworm turns code into looping music. A piece is a [Blood](https://github.com/anomalyco/blood) file: the tune, chords and drum patterns are short text at the top, and how they're played sits below. It performs them with a recorded orchestra and a few synths, then renders a seamless loop split into layers, so a game can fade instruments in as a scene builds.",
      "It's built for coding agents. They can't hear what they make, so earworm names the bar when something is wrong, and measures the rest: loudness, balance, notes in key, clicks and the loop join.",
      "On the website, a clay worm plays four pieces in its burrow. The Blood engine is compiled to WebAssembly and renders each piece in your browser. Every layer moves a part of the worm, and it isn't happy when you turn one off.",
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Tunes, chords and drums written as short text",
          "Recorded orchestra, plus synthesised guitar, choir, drums and bass",
          "Chords voiced so the inner parts move as little as possible",
          "Loose timing, swelling phrases and a shared hall, the same every time from a seed",
          "Loops without a seam, with the reverb's tail folded onto the start",
          "Layers that add up to the full mix, exported with their loop points",
          "Errors that name the bar, and measurements for agents to check their work",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "Blood for the engine, the CLI and every piece",
          "WebAssembly, rendering in Web Workers",
          "TypeScript + Vite",
          "three.js + custom GLSL shaders",
          "Web Audio API",
          "VSCO 2 CE orchestra samples",
        ],
      },
      {
        heading: "Website",
        items: [
          "Four pieces, from a mossy quarry to a boss fight",
          "Layers that fade when you click the worm or their buttons",
          "Tempo, key and room size, re-rendered and swapped in on the next bar",
          "The source of the current piece, including your changes",
          "A stop-motion clay look, with fingerprints, modelled and lit in code",
        ],
      },
      {
        heading: "Example",
        code: [
          "priv const TIME: earworm.Time = earworm.Time { bpm: 84.0, bars: 4 }",
          'priv const HARMONY: str = "Gmaj7 | A/G | F#m7 | Bm7"',
          'priv const MELODY: str = """',
          "    F#5:1.5 E5:.5 D5:1 B4:1 | C#5:1.5 D5:.5 E5:2 |",
          "    A5:1.5 F#5:.5 E5:1 C#5:1 | D5:3 -:1",
          '    """',
          "",
          "pub fn piece() -> earworm.Piece fails { earworm.BadScore } {",
          '    let flute = earworm.Part.new("flute", TIME, reverb: 0.38, lufs: -21.0)',
          "    flute.sing(.Flute, earworm.melody(MELODY, TIME)?, pan: -0.15)",
          "",
          '    let harp = earworm.Part.new("harp", TIME, reverb: 0.4, lufs: -24.0)',
          "    for c in earworm.harmony(HARMONY, TIME)? {",
          "        for v in c.voices { harp.play(.Harp, c.note(v), 0.6) }",
          "    }",
          "",
          '    let piece = earworm.Piece.new("night_market", TIME)',
          "    piece.add(flute)",
          "    piece.add(harp)",
          "    piece",
          "}",
        ],
      },
      { heading: "Usage", code: ["earworm render night_market", "earworm analysis out/*.wav", "earworm export night_market"] },
      {
        heading: "Notes",
        items: [
          "Runs on macOS and Linux.",
          "Created entirely with Claude Opus 5.6 and not reviewed by a human.",
        ],
      },
    ],
    media: media("earworm", [
      ["quarry.webp", "Playing Mossback Quarry"],
      ["muted.webp", "Not happy about losing the band"],
      ["code.webp", "A piece's source, with a visitor's changes added"],
    ]),
  },
  {
    slug: "ds",
    title: "DS",
    summary: "DS and Game Boy games in the browser, played on 3D handhelds through a VHS look, with three original games built in.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["Web", "TypeScript", "Three.js", "WebGL", "GLSL", "WebAssembly", "C", "C++", "Emulation", "3D", "Web Audio"],
    icon: "/projects/ds/icon.png",
    links: { live: "https://ds.oliverbryan.com", source: "https://github.com/hex248/ds" },
    intro: [
      "ds.oliverbryan.com plays DS and Game Boy games in the browser, on 3D models of a 3DS XL and a Game Boy Advance SP. Cartridges float above the console. Pick one and it flies into the slot, the console opens, and the game plays on its screens. Load your own ROM, or play one of the three games that come built in.",
      "Sweet Slasher and Lamplighter are my own games, written in portable C and built twice from the same source: a homebrew ROM that runs on a real 3DS, and standalone WebAssembly for the site. Nokémon, on the GBA SP, is an eerie monster-catching RPG with 64 original monsters. It's a real `.gba` ROM, written in C++ with Butano.",
      "The scene is drawn at low resolution through a VHS post-processing pass, while the screens stay sharp.",
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "DeSmuME and mGBA compiled to WebAssembly, run in a worker",
          "Your own `.nds`, `.gba`, `.gb` and `.gbc` ROMs",
          "Three original games, built for real 3DS and GBA hardware too",
          "Battery saves and save state slots, kept in the browser",
          "Keyboard and controller input, and a pointer for the stylus",
          "Handhelds and cartridges modelled in code with Blender",
          "Sound effects synthesised in code with murmur",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "TypeScript + Vite",
          "three.js + custom GLSL shaders",
          "DeSmuME and mGBA, compiled with Emscripten",
          "C, with devkitARM and libctru for the 3DS builds",
          "C++, with devkitARM and Butano for the GBA game",
          "Web Audio API (AudioWorklet)",
          "Blender",
          "murmur",
        ],
      },
    ],
    media: media("ds", [
      ["shelf.png", "The 3DS XL and its cartridges"],
      ["sweet-slasher.png", "Sweet Slasher, levelling up"],
      ["lamplighter.png", "Lamplighter"],
      ["gbasp.png", "The GBA SP and its cartridges"],
      ["nokemon.png", "Nokémon"],
    ]),
  },
  {
    slug: "cog",
    title: "cog",
    summary: "A cosy steampunk digging game in the browser. Mine floating islands, hire some robots, and get an old airship flying again.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["Web", "Game", "TypeScript", "Three.js", "WebGL", "GLSL", "Pixel Art", "3D", "Blender", "Web Audio"],
    icon: "/projects/cog/icon.png",
    links: { live: "https://cog.oliverbryan.com" },
    intro: [
      "cog is a small game about digging. You start in a mossy quarry with a pickaxe and a satchel, and an old airship asleep in the wall. Dig up ore, sell it to Mr Tally, spend it at Juniper's stall, and put some aside for repairs. Each repair opens another floating island, and after about an hour, she flies.",
      "It's built with TypeScript and three.js. The world is real 3D, drawn at around 360 lines, then outlined by a custom shader and scaled up by whole pixels so it looks like pixel art. Every model is generated by a script in Blender. The music is written as code, played with recorded orchestra samples, and split into layers that join in as you make progress. The game's rules run without any graphics, so simulated players could test the pacing.",
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Six islands, each with its own look, ore and theme music",
          "Robots, a walking mule and a small railway to do the work for you",
          "Music that gains instruments as each place comes to life",
          "A 3D world drawn at low resolution, then outlined to look like pixel art",
          "A camera that flies between islands, past the ones on the way",
          "A sleeping giant that opens its eyes now and then",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "TypeScript + Vite",
          "three.js + custom GLSL shaders",
          "Blender, scripted in JavaScript",
          "Web Audio API",
          "VSCO 2 CE orchestra samples",
          "murmur for the sound effects",
          "Bun for tests, tools and rendering the music",
          "Playwright, playing the whole game to catch bugs",
        ],
      },
    ],
    media: media("cog", [
      ["title.png", "The title screen, with places to go"],
      ["quarry.png", "Mossback Quarry, where it all starts"],
      ["shop.png", "Shopping with Juniper at Kettle Springs"],
      ["works.png", "The Sunken Works, and the big one waking up"],
      ["cloudreef.png", "Cloudreef, the last stop"],
    ]),
  },
  {
    slug: "enroly-cas-shield",
    title: "Enroly CAS Shield",
    summary:
      "I work on CAS Shield as part of my full-time job at Enroly. It helps universities manage international student recruitment, compliance, admissions, and enrolment.",
    kind: "professional",
    period: { from: "2026-05", to: "present" },
    tags: ["TypeScript", "Rust", "Lambda", "AWS DynamoDB", "PostgreSQL", "React", "Web"],
    icon: "/projects/enroly-cas-shield/icon.svg",
    links: { live: "https://www.enroly.com/platform/cas-shield" },
    intro: [
      "I work on CAS Shield as part of my full-time job at Enroly. It helps universities manage international student recruitment, compliance, admissions, and enrolment.",
    ],
    sections: [],
    media: [],
  },
  {
    slug: "factor-e",
    title: "factor-e",
    summary:
      "Isometric factory sandbox prototype in C++/raylib with procedural worlds, tile building, inventory & tools.",
    kind: "personal",
    period: { from: "2025-08" },
    tags: ["Game", "C++", "OpenGL", "CMake", "Pixel Art"],
    icon: "/projects/factor-e/icon.svg",
    links: { source: "https://github.com/hex248/factor-e" },
    intro: [
      '"factor-e" is an isometric factory sandbox prototype I built to learn C++ and [raylib](https://www.raylib.com/). Inspired by Minecraft and [Terrafactor](https://store.steampowered.com/app/3433610/Terrafactor/), it explores tile-based building, inventory management and procedural world generation.',
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Isometric rendering with my own pixel art",
          "Procedural world generation using Perlin noise",
          "Simple tile place/destroy loop",
          "Basic inventory and tool system",
          "Dev/debug overlay",
          "Cross-platform builds (Windows + Linux)",
          "Status: active prototype",
        ],
      },
      {
        heading: "Technologies",
        items: ["C++", "raylib (OpenGL)", "CMake", "Perlin noise generation", "Aseprite", "Engine-less game development"],
      },
    ],
    media: media("factor-e", [
      ["world-gen.gif", "World generation"],
      ["pixel-art.png", "Pixel art"],
      ["place-destroy.gif", "Place/destroy loop"],
      ["debug-overlay.gif", "Dev/debug overlay"],
    ]),
  },
  {
    slug: "fonts",
    title: "fonts.ob248.com",
    summary: "A lightweight site for browsing and using my go-to fonts.",
    kind: "personal",
    period: { from: "2026-02" },
    tags: ["Web", "Typography", "Hono", "HTML", "Bun"],
    icon: "/projects/fonts/icon.svg",
    links: { live: "https://fonts.ob248.com" },
    intro: [
      "fonts.ob248.com is a lightweight site for browsing and using my go-to fonts. It simplifies the importing process for .woff2, .ttf, and .otf fonts on the web.",
    ],
    sections: [],
    media: media("fonts", [["page.png", "Fonts page"]]),
  },
  {
    slug: "gitchunker",
    title: "gitchunker",
    summary: "A small C++ CLI utility for splitting large files into numbered chunks and reconstructing them later.",
    kind: "personal",
    period: { from: "2026-03" },
    tags: ["C++", "CLI", "File Utilities"],
    icon: "/projects/gitchunker/icon.svg",
    links: { source: "https://github.com/hex248/GitChunker" },
    intro: ["gitchunker is a small C++ CLI utility for splitting large files into numbered chunks and reconstructing them later."],
    sections: [
      {
        heading: "What it does",
        items: [
          "`chunk` splits one or more files into `<filename>.chunks/` directories.",
          "`dechunk` (or `unchunk`) rebuilds files from chunk directories.",
          "Chunk files are named with zero-padded names like `001`, `002`, and so on.",
          "Files can be re-chunked. Existing chunk directories are deleted before chunking.",
        ],
      },
      {
        heading: "Why?",
        paragraphs: [
          "gitchunker makes it possible to commit large files to git by splitting them into smaller chunks, so you can keep them in version control without enabling Git LFS.",
        ],
      },
      { heading: "Build", code: ["g++ gitchunker.cpp -o gitchunker"] },
      { heading: "Usage", code: ["./gitchunker chunk <files>", "./gitchunker dechunk <chunk_dirs>"] },
      {
        heading: "Examples",
        paragraphs: [
          "Chunk files with `./gitchunker chunk image.jpg video.mp4`. This creates `image.jpg.chunks/` and `video.mp4.chunks/`.",
          "Rebuild them with `./gitchunker dechunk image.jpg.chunks video.mp4.chunks`.",
        ],
      },
      {
        heading: "Notes",
        items: [
          "Current chunk size is 1 MiB.",
          "To use system-wide, copy the binary to `~/.local/bin/` or `/usr/bin/` and run as `gitchunker`.",
        ],
      },
    ],
    media: [],
  },
  {
    slug: "glimpse",
    title: "glimpse",
    summary: "Simple social media app inspired by early Instagram.",
    kind: "personal",
    period: { from: "2025-05" },
    tags: ["Web", "React", "TypeScript", "PostgreSQL", "Blob Storage", "Databases", "OAuth2"],
    icon: "/projects/glimpse/icon.svg",
    links: { live: "https://glimpse.ob248.com", source: "https://github.com/hex248/glimpse" },
    intro: [
      '"glimpse" is a full-stack social app for sharing photos with friends and building real community. Early Instagram and tumblr were huge inspirations, no influencers and brands, just keeping up with your friends and family. Sign in with Google, and immediately access a dynamic feed, view and comment on posts. Choose your profile colour, and enable push notifications for new posts, comments, and friend requests.',
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Photo uploads with caption and cropping function",
          "User profiles with customisable colour themes",
          "Dynamic, server-rendered feed of friends' photos",
          "Commenting on posts",
          "User search",
          "Push notifications",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "Next.js + TypeScript",
          "Prisma ORM + PostgreSQL",
          "Tailwind CSS",
          "Google OAuth with NextAuth.js",
          "Web Push API",
          "Next.js server-side rendering and API routes",
          "Progressive Web App (PWA)",
        ],
      },
    ],
    media: media("glimpse", [
      ["feed.png", "Feed view"],
      ["crop.png", "Share - write a caption + crop"],
      ["comments.png", "Comments and interactions"],
      ["profile.png", "Profile (custom colours)"],
      ["settings.png", "Settings"],
      ["search.png", "User search and discovery"],
    ]),
  },
  {
    slug: "good-morning",
    title: "good morning!",
    summary: "An app for couples or friends to share daily notices with songs and photos",
    kind: "personal",
    period: { from: "2025-10" },
    tags: ["Web", "React", "TypeScript", "Go", "PostgreSQL", "AWS S3", "Databases", "OAuth2", "Spotify API"],
    icon: "/projects/good-morning/icon.png",
    links: { source: "https://github.com/hex248/good-morning" },
    intro: [
      '"good morning!" is a web app I built to help couples or friends share daily notices, songs, and photos with each other. It features a simple and intuitive interface for sending and receiving messages, along with support for photo attachments. The app is built with React and TypeScript on the frontend, and Go with PostgreSQL on the backend. Media files are stored securely using Cloudflare R2 (AWS S3).',
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Create daily notices with photos and Spotify songs",
          "Simple user interface",
          "Google OAuth2 authentication for user accounts",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "React",
          "TypeScript",
          "Go",
          "PostgreSQL",
          "Cloudflare R2 (AWS S3)",
          "Spotify API",
          "OAuth2 Authentication",
          "Progressive Web App (PWA)",
        ],
      },
    ],
    media: media("good-morning", [
      ["notice.png", "Notice from partner"],
      ["no-notice.png", "No notice from partner"],
      ["create-notice.png", "Create notice"],
      ["login-with-google.png", "Login with Google"],
      ["partner-pairing.png", "Partner pairing"],
      ["me.png", "'Me' page"],
    ]),
  },
  {
    slug: "mizu",
    title: "MIZU",
    summary: "A discord bot card trading and collection game. (Currently inactive, 4000+ players)",
    kind: "personal",
    period: { from: "2021", to: "2024" },
    tags: ["Node.js", "TypeScript", "PostgreSQL", "AWS S3", "Discord API", "Database"],
    icon: "/projects/mizu/icon.svg",
    links: {},
    intro: [
      "I led a four-person team to create MIZU, a popular anime trading card game on Discord. In this role, I was responsible for the full lifecycle of the application: designing the core architecture, building the application with Node.js and TypeScript, and deploying it on a self-managed VPS. We successfully scaled to serve over 4,000 players. Although MIZU is no longer active, it was a significant experience in leading a team and scaling a live application.",
    ],
    sections: [
      {
        heading: "Technologies",
        items: ["Node.js", "TypeScript", "Express.js", "Discord.js", "PostgreSQL", "AWS S3"],
      },
    ],
    media: media("mizu", [
      ["card.png", "Card (Large image)", "Gameplay"],
      ["card-fighter.png", "Card (Fighter)", "Gameplay"],
      ["card-details.png", "Card (Details)", "Gameplay"],
      ["collection1.png", "Collection", "Gameplay"],
      ["collection2.png", "Collection with sorting and filtering", "Gameplay"],
      ["current-trade.png", "Ongoing Trade", "Gameplay"],
      ["complete-trade.png", "Completed Trade", "Gameplay"],
      ["forage.png", "Forage", "Gameplay"],
      ["inventory.png", "Inventory", "Gameplay"],
      ["quests.png", "Quests", "Gameplay"],
      ["forage-design.png", "Forage Design", "Pre-Production"],
      ["forage-locations.png", "Forage Locations", "Pre-Production"],
      ["quests-planning.png", "Quests Planning", "Pre-Production"],
      ["update-planning.png", "Update Management", "Pre-Production"],
      ["pack-planning.png", "Pack System", "Pre-Production"],
    ]),
  },
  {
    slug: "murmur",
    title: "murmur",
    summary: "A TypeScript toolkit for synthesising sound effects and soundscapes from code. Built for agents, easy for humans to tweak.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["TypeScript", "Audio", "DSP", "CLI", "Bun", "AI Agents", "Web", "React", "Three.js"],
    icon: "/projects/murmur/icon.png",
    links: { live: "https://murmur.oliverbryan.com", source: "https://github.com/hex248/murmur-audio" },
    intro: [
      "murmur synthesises sound effects and soundscapes from TypeScript files. A sound is a `.ts` file: typed params sit at the top, and the sound is built below them from oscillators, noise, envelopes, filters and effects. The CLI renders it to a WAV. Everything is generated from scratch, with no samples and no AI models.",
      "It's built for coding agents. They can't hear what they make, so murmur measures it for them: loudness, peak, brightness, decay and warnings for common problems.",
      "The website is a playground for it. Pick a sound, drag its params or edit its code, and it re-renders in the browser as you go. Fuzzball, a furry one-eyed monster modelled in code with Blender, mouths along to whatever is playing.",
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Sounds as TypeScript files, with params that become CLI flags",
          "Typed units (`hz()`, `ms()`, `db()`) so values can't be mixed up",
          "Endless soundscapes with named, mutable layers",
          "Randomised events that never sound like a loop",
          "Seamless loop rendering for games and apps",
          "Reproducible output from a seed",
          "Analysis built for agents to check their work",
        ],
      },
      {
        heading: "Building blocks",
        items: [
          "Band-limited oscillators, noise colours and FM",
          "Envelopes, sweeps, LFOs and random drift",
          "Filters, delay, reverb, saturation and panning",
          "Granular synthesis",
          "Plucked strings and struck wood, metal, glass and stone",
        ],
      },
      {
        heading: "Web playground",
        items: [
          "Every example sound, rendered in the browser in a Web Worker",
          "Params as sliders, written straight back into the code",
          "A code editor that re-renders the sound on every edit",
          "Soundscape layers that can be muted one at a time",
          "New takes of random sounds from a fresh seed",
          "Loudness, brightness and render time for every render",
          "Any render downloadable as a WAV",
          "Fuzzball, with shell-textured fur and a VHS post pass in three.js",
        ],
      },
      {
        heading: "Example",
        code: [
          "// ding.ts",
          'import { define, param, sine, mix, perc, reverb, ms, db } from "murmur-audio";',
          "",
          "export default define({",
          '  name: "ding",',
          "  duration: ms(1600),",
          "  params: {",
          "    pitch: param.hz(1046, { min: 200, max: 4000 }),",
          "    decay: param.seconds(1.2),",
          "  },",
          "  render: ({ pitch, decay }) =>",
          "    mix(",
          "      sine(pitch).shape(perc({ decay })),",
          "      sine(pitch.times(2.76)).shape(perc({ decay: decay.times(0.4) })).gain(0.2),",
          "    )",
          "      .gain(db(-6))",
          "      .through(reverb({ size: 0.3, mix: 0.2 })),",
          "});",
        ],
      },
      { heading: "Usage", code: ["murmur render ding.ts --pitch 660 -o low.wav", "murmur analysis low.wav"] },
      {
        heading: "Notes",
        items: [
          "Install with `bun add -d murmur-audio`. Runs on Bun and Node 22.18+.",
          "Created entirely with Claude Opus 5.5 and not reviewed by a human.",
        ],
      },
    ],
    media: media("murmur", [
      ["playground.gif", "Playing sounds and tweaking params"],
      ["fuzzball.gif", "Fuzzball mouthing along"],
    ]),
  },
  {
    slug: "prayerbud",
    title: "PrayerBud",
    summary: "A faith-based social platform facilitating sharing of support and prayers within communities.",
    kind: "professional",
    period: { from: "2025-02", to: "2026-05" },
    tags: ["Web", "React", "TypeScript", "PostgreSQL", "OAuth2", "Databases"],
    icon: "/projects/prayerbud/icon.svg",
    links: { live: "https://prayerbud.co.uk" },
    intro: [
      "Pray Together and Grow Together: Join a diverse community of individuals from around the world who are passionate about prayer and spiritual growth. Create and share prayer requests with your PrayerBud community who are ready to offer support, encouragement, and heartfelt prayers.",
      "For prayer teams or churches, the app offers a streamlined way to manage and organise prayer requests, ensuring that no request goes unnoticed.",
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Create and manage prayer networks",
          "Manage prayer communities",
          "Intimate engagement with friends and family",
          "Admin dashboard for managing users and user content",
          "Responsive design for mobile and desktop",
        ],
      },
      { heading: "Technologies", items: ["Next.js", "React", "TypeScript", "PostgreSQL", "Node.js"] },
    ],
    media: media("prayerbud", [
      ["pre-login.png", "Front page / pre-login"],
      ["post-login.png", "Post-login"],
      ["create-network.png", "Create Network"],
      ["welcome-to-network.png", "Welcome to your Network"],
      ["prayer-card.png", "Create Prayer Card"],
      ["dashboard.png", "Admin Dashboard"],
    ]),
  },
  {
    slug: "sprint",
    title: "Sprint",
    summary: "A simple project management tool for developers. Born out of frustration with Jira.",
    kind: "personal",
    period: { from: "2025-12", to: "present" },
    tags: ["Web", "React", "TypeScript", "Tauri", "PostgreSQL", "Databases", "Bun"],
    icon: "/projects/sprint/icon.svg",
    links: { live: "https://sprintpm.org", source: "https://github.com/hex248/sprint" },
    intro: [
      "Sprint is a lightweight, self-hostable project management tool built for developers who want simplicity over complexity. Frustrated with bloated tools like Jira, I created Sprint to focus on what matters: tracking tasks within organisations and projects without the overhead. Deploy it on your own infrastructure for full control over your data, and access it via the web or as a native desktop application via Tauri.",
    ],
    sections: [
      {
        heading: "Key features",
        items: [
          "Organisation and project management",
          "Issue creation with titles and descriptions",
          "Issue assignment to team members",
          "Time tracking with start, pause, and resume timers",
          "Sprint management with date ranges",
          "Customisable issue statuses per organisation",
          "Resizable split-pane interface",
          "Role-based access: owner, admin, member",
          "Avatar uploads with S3 storage",
          "Native desktop app via Tauri",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "React + TypeScript (frontend)",
          "Bun.serve + Drizzle ORM (backend)",
          "PostgreSQL",
          "Tailwind + shadcn/ui",
          "Tauri (desktop)",
          "S3 file storage (avatars)",
        ],
      },
      {
        heading: "Architecture",
        paragraphs: [
          "Sprint uses a monorepo structure with three packages: a shared package containing database schemas and types, a Bun.serve API with Drizzle ORM and auth middleware, and a React frontend that runs as a web app or is bundled as a native desktop application with Tauri.",
        ],
      },
    ],
    media: media("sprint", [
      ["landing-1.png", "Landing - 1"],
      ["landing-light-1.png", "Landing (light) - 1"],
      ["selected-issue.png", "Main interface - issues list and detail pane"],
      ["filter-status.png", "Filter status"],
      ["create-issue.png", "Create issue"],
      ["sprints.png", "Sprints"],
      ["account-settings.png", "Account settings"],
      ["organisations-edit.png", "Organisation edit"],
      ["organisations-projects-settings.png", "Organisation projects settings"],
      ["organisations-issues-settings.png", "Organisation issues settings"],
      ["organisations-features-settings.png", "Organisation features settings"],
    ]),
  },
  {
    slug: "tsos",
    title: "The Shape of Sound",
    summary: "A practice-led project exploring a visual approach to audio synthesis through interactive shape manipulation.",
    kind: "personal",
    period: { from: "2026-04" },
    tags: ["Web", "React", "TypeScript", "Music", "Audio Synthesis", "3D"],
    icon: "/projects/tsos/icon.svg",
    links: { live: "https://tsos.ob248.com", source: "https://github.com/hex248/tsos" },
    intro: [
      "The Shape of Sound is a practice-led project exploring a visual approach to audio synthesis through interactive shape manipulation.",
    ],
    sections: [
      {
        heading: "What is the problem?",
        paragraphs: [
          "Beginner producers are overwhelmed with buttons and dials, without any explanation. They must learn complex concepts before getting started with creative expression, causing friction and fatigue.",
          "Experienced Producers often find themselves in a creative rut, using the same presets and settings without exploring new possibilities. The abundance of options can lead to decision paralysis, hindering creativity and experimentation.",
        ],
      },
      {
        heading: "What is the solution?",
        paragraphs: [
          "The Shape of Sound provides a visual interface that translates audio parameters into interactive shapes, making the process more accessible and engaging for beginners.",
          "For experienced producers, it offers a fresh perspective on sound design, encouraging exploration and creativity by visualizing audio parameters in an intuitive way.",
        ],
      },
      {
        heading: "Features",
        items: [
          "Visual representation of audio parameters as shapes",
          "Play notes directly on your keyboard",
          "Interactive manipulation of shapes to control sound",
          "Real-time audio synthesis and feedback",
          "Export functionality for saving creations",
        ],
      },
      { heading: "Stack", items: ["React", "TypeScript", "Web Audio API", "Tone.js", "Three.js", "Vite"] },
    ],
    media: [],
  },
  {
    slug: "wiskatron",
    title: "Wiskatron",
    summary: "Spotify listening activity with dynamic visuals",
    kind: "personal",
    period: { from: "2024-02" },
    tags: ["Web", "React", "TypeScript", "Spotify API", "OAuth2"],
    icon: "/projects/wiskatron/icon.svg",
    links: { source: "https://github.com/hex248/wiskatron" },
    intro: ["Spotify listening activity web app with dynamic visuals, built with Next.js."],
    sections: [
      {
        heading: "Key features",
        items: [
          "Live fetch from Spotify API",
          "OAuth 2.0 authentication",
          "Dynamic colour palette extraction",
          "Smooth song transitions",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "Next.js + TypeScript",
          "Spotify API",
          "OAuth 2.0 with fastify",
          "Next.js server-side rendering and API routes",
          "Colour palette extraction with node-vibrant",
        ],
      },
    ],
    media: media("wiskatron", [
      ["1.png", "Example 1"],
      ["2.png", "Example 2"],
      ["3.png", "Example 3"],
      ["4.png", "Example 4"],
      ["5.png", "Example 5"],
      ["6.png", "Example 6"],
    ]),
  },
];

/** Newest first, by start date (as on ob248.com). */
export const projects: readonly Project[] = [...PROJECTS].sort((a, b) => b.period.from.localeCompare(a.period.from));

export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const parts = (value: YearMonth, short: boolean) => {
  const [year, month] = value.split("-");
  const name = month ? MONTHS[Number(month) - 1] : undefined;
  return { year, month: short ? name?.slice(0, 3) : name };
};

/**
 * Display label for a period, matching ob248.com: "August 2025",
 * "May 2026 - Present", "February 2025 - May 2026", "2021 - 2024".
 * `short` abbreviates months ("Feb 2025 - May 2026") for tight spaces.
 */
export function formatPeriod({ from, to }: Project["period"], { short = false } = {}): string {
  const start = parts(from, short);
  const startLabel = [start.month, start.year].filter(Boolean).join(" ");
  if (!to) return startLabel;
  if (to === "present") return `${startLabel} - Present`;
  const end = parts(to, short);
  // Same year with months: "February - June 2023".
  if (start.month && end.month && start.year === end.year) return `${start.month} - ${end.month} ${end.year}`;
  return `${startLabel} - ${[end.month, end.year].filter(Boolean).join(" ")}`;
}
