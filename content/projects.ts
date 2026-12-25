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
  /** An image, or an .mp4 that loops without sound. */
  src: string;
  /** The still shown before a video plays. */
  poster?: string;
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
    summary: "A 3D version of my portfolio, where you break a star that begs you not to and then put it back together.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["Web", "Next.js", "React", "TypeScript", "Three.js", "WebGL", "GLSL", "3D", "Web Audio"],
    icon: "/projects/star/icon.svg",
    links: { live: "https://star.ob248.com", source: "https://github.com/hex248/star" },
    intro: [
      "star is a 3D version of my portfolio. A glowing star begs you not to click it, and every click cracks it a little more until it shatters. You follow the pieces down past my projects, and at the bottom you get to put the star back together.",
      "There was no big plan behind it. I wanted to play around with 3D and a corrupted, VHS-like visual style. The idea, the look and the sound design are mine, and I built it with the help of Claude Opus 5.5.",
      "My favourite parts are the cracks and the voice. The voice was also the hardest part to get right, especially the way it breaks down as the star cracks. Each line is more damaged than the last, with stutters, dropouts and distortion.",
      "Making the sound effects for this is what inspired me to create [murmur](https://ob248.com/projects/murmur).",
    ],
    sections: [
      {
        heading: "Technologies",
        items: [
          "Next.js and TypeScript",
          "Three.js with React Three Fiber",
          "GLSL shaders for the cracks, glow and VHS effect",
          "Python for the voice effects",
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
    slug: "float",
    title: "float",
    summary: "A tool for reviewing your coding agent's visuals and audio, by pointing at exactly what you want changed.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["TypeScript", "React", "Three.js", "GLSL", "CLI", "Bun", "AI Agents", "Web", "3D", "Audio"],
    icon: "/projects/float/icon.png",
    links: { live: "https://float.oliverbryan.com", source: "https://github.com/hex248/float" },
    intro: [
      "float is a tool for reviewing the things a coding agent makes that you need to see or hear: images, 3D models, animations, shaders, videos and sounds. The agent's work opens in your browser, where you point at what you want changed and leave a comment. The agent gets your words back, along with the exact spot, frame or moment you meant.",
      "The idea is similar to what [plannotator](https://github.com/backnotprop/plannotator) does for code. I came up with how it should work, and Claude Opus 5.6 wrote the code. The name comes from floating an idea by someone.",
    ],
    sections: [
      {
        heading: "Features",
        items: [
          "Click, draw or paint on images and the surface of 3D models",
          "Comment on a frame, a moment or a range of time",
          "Tune shaders with sliders and colour pickers",
          "Compare each draft with the one before, side by side",
          "Approve or deny each piece, or pick between alternatives",
          "Works with any agent that can run a shell command",
        ],
      },
      {
        heading: "The website",
        paragraphs: [
          "float's website is made of clay, with buttons that squash and keep your thumbprint for a few seconds. I reviewed it in float while it was being made. Turn the sound on and each comment in the video is read out by a different silly voice, over music made with [earworm](https://ob248.com/projects/earworm).",
        ],
      },
      {
        heading: "Usage",
        code: ["flo submit sword.glb", "flo wait sword-glb-3f9c1a"],
      },
    ],
    media: [
      {
        src: "/projects/float/demo.mp4",
        poster: "/projects/float/demo.jpg",
        caption: "Reviewing a crystal, a robot, shaders, a video and a sound",
        group: "Demo",
      },
    ],
  },
  {
    slug: "earworm",
    title: "earworm",
    summary: "A tool that lets coding agents compose looping music, played by a recorded orchestra.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["Blood", "Audio", "Music", "CLI", "AI Agents", "WebAssembly", "Web", "TypeScript", "Three.js", "GLSL", "Web Audio"],
    icon: "/projects/earworm/icon.png",
    links: { live: "https://earworm.oliverbryan.com", source: "https://github.com/hex248/earworm" },
    intro: [
      "earworm is a tool that lets coding agents compose looping music for games and websites. The idea came from making the music for [cog](https://ob248.com/projects/cog), where finding good samples and getting the mix right were both a challenge. earworm comes with a recorded orchestra to choose from, and it balances the instruments and measures the result, because agents can't hear what they make.",
      "I decided how the music files are structured, and Claude Opus 5.6 wrote the code and composed the music. The first piece was a rebuild of cog's opening theme, which takes its inspiration from Studio Ghibli soundtracks.",
      "It's written in [Blood](https://github.com/anomalyco/blood), a programming language built for agents. I hadn't used it before and wanted to see how well it would work for a real project.",
    ],
    sections: [
      {
        heading: "The worm",
        paragraphs: [
          "On the website, a clay worm plays the music in his burrow. You can turn off each instrument, and he isn't happy about it when you do. I came up with the character and the claymation style, then refined the design with Claude using reference images. He's my favourite part of the project.",
        ],
      },
      {
        heading: "Features",
        items: [
          "Melodies, chords and drums written as short text",
          "Loops with no audible join",
          "Separate layers, so a game can fade instruments in and out",
          "Errors that point to the exact bar",
          "Music rendered in your browser with WebAssembly",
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
      {
        heading: "Usage",
        code: [
          "earworm render night_market",
          "earworm analysis out/*.wav",
          "earworm export night_market",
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
    summary: "Play DS and Game Boy games in your browser on 3D consoles, including three original games.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["Web", "TypeScript", "Three.js", "WebGL", "GLSL", "WebAssembly", "C", "C++", "Emulation", "3D", "Web Audio"],
    icon: "/projects/ds/icon.png",
    links: { live: "https://ds.oliverbryan.com", source: "https://github.com/hex248/ds" },
    intro: [
      "DS lets you play DS and Game Boy games in your browser, on 3D models of a 3DS XL and a Game Boy Advance SP. You can load your own games or play one of the three originals that come with it.",
      "I grew up with both a DS and a Game Boy, but mostly the DS, and I've always been interested in emulators and retro gaming. The visual design, the art direction and the design of the three games are mine. Agents did the code, modelling and pixel art.",
    ],
    sections: [
      {
        heading: "The games",
        paragraphs: [
          "Sweet Slasher is inspired by Vampire Survivors. It starts out bright and bubbly, then takes a dark turn.",
          "Lamplighter is a twist on the traditional retro game, inspired by both Pac-Man and Snake.",
          "Nokémon is a Pokémon-inspired game with 64 original monsters and a dark story.",
          "Sweet Slasher is my favourite part of the project. It's genuinely fun to play, and the ending is entertaining and immersive. All three games also build to real ROM files, so in theory they would run on the original consoles.",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "TypeScript",
          "Three.js with custom GLSL shaders",
          "DeSmuME and mGBA for emulation, running in WebAssembly",
          "C and C++ for the games",
          "Blender for the consoles and cartridges",
          "[murmur](https://ob248.com/projects/murmur) for the sound effects",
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
    summary: "A cosy steampunk browser game about mining floating islands to get an old airship flying again.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["Web", "Game", "TypeScript", "Three.js", "WebGL", "GLSL", "Pixel Art", "3D", "Blender", "Web Audio"],
    icon: "/projects/cog/icon.png",
    links: { live: "https://cog.oliverbryan.com" },
    intro: [
      "cog is a cosy steampunk game about digging. You mine ore with a pickaxe, sell it for better tools and robot helpers, and repair an old airship. Each repair opens up another floating island. It's inspired by resource management and clicker games, and takes an hour or two to finish.",
      "I planned the story, the art direction and the visual style, including the techniques behind it. Agents did all of the code, modelling, music and sound from those plans, and most of it came together in about a day.",
      "The world is real 3D, drawn at a low resolution with outlines added so that it looks like pixel art. The music is inspired by Studio Ghibli soundtracks, and gains instruments as you make progress. Getting it to sound right was the biggest challenge, and it led me to create [earworm](https://ob248.com/projects/earworm).",
      "My favourite part is the ending sequence, but I won't spoil it here.",
    ],
    sections: [
      {
        heading: "Technologies",
        items: [
          "TypeScript",
          "Three.js with custom GLSL shaders",
          "Blender for the models",
          "Recorded orchestra samples for the music",
          "[murmur](https://ob248.com/projects/murmur) for the sound effects",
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
    slug: "murmur",
    title: "murmur",
    summary: "A tool that lets coding agents make sound effects and understand how they sound.",
    kind: "personal",
    builtWithAgents: true,
    period: { from: "2026-12" },
    tags: ["TypeScript", "Audio", "DSP", "CLI", "Bun", "AI Agents", "Web", "React", "Three.js"],
    icon: "/projects/murmur/icon.png",
    links: { live: "https://murmur.oliverbryan.com", source: "https://github.com/hex248/murmur-audio" },
    intro: [
      "murmur is a tool for making sound effects and soundscapes with code. I built it for coding agents, because they can't hear the sounds they make. They have no way to improve on a first attempt, so you end up sitting through some awful sound effects until you've refined them yourself.",
      "murmur measures each sound and describes it in numbers an agent can understand, such as how loud or bright it is and how quickly it fades. It also warns about common problems, so the agent can fix a sound before you ever hear it.",
      "The idea came from making the sound effects for [star](https://ob248.com/projects/star). I designed how it works and how the sound files are structured, and Claude Opus 5.5 wrote the code. I'm most proud of how easily it fits into other projects. It produced the sound effects for [cog](https://ob248.com/projects/cog) and [DS](https://ob248.com/projects/ds), and took far less back and forth than I needed for star.",
    ],
    sections: [
      {
        heading: "Features",
        items: [
          "Each sound is a TypeScript file, with settings at the top",
          "Sounds are generated from scratch, with no samples",
          "Soundscapes that can run forever or loop seamlessly",
          "A playground for trying it in the browser",
        ],
      },
      {
        heading: "Fuzzball",
        paragraphs: [
          "Fuzzball is the furry one-eyed monster on the website, who mouths along to whatever is playing. I came up with the character, then refined the design with Claude using reference images. Claude modelled him in Blender with [Baku](https://github.com/anomalyco/baku).",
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
      {
        heading: "Usage",
        code: [
          "murmur render ding.ts --pitch 660 -o low.wav",
          "murmur analysis low.wav",
        ],
      },
    ],
    media: media("murmur", [
      ["playground.gif", "Playing sounds and tweaking params"],
      ["fuzzball.gif", "Fuzzball mouthing along"],
    ]),
  },
  {
    slug: "enroly-cas-shield",
    title: "Enroly CAS Shield",
    summary: "A platform for universities, agents and pathway providers to manage CAS issuance for international applicants. I work on it full-time at Enroly.",
    kind: "professional",
    period: { from: "2026-05", to: "present" },
    tags: ["TypeScript", "Rust", "Lambda", "AWS DynamoDB", "PostgreSQL", "React", "Web"],
    icon: "/projects/enroly-cas-shield/icon.svg",
    links: { live: "https://www.enroly.com/platform/cas-shield" },
    intro: [
      "CAS Shield is a platform that universities, agents and pathway providers use to manage how international applicants are issued a CAS, the confirmation they need to apply for a UK student visa.",
      "I'm a Junior Developer at Enroly, working full-stack in a team of four developers alongside product, tech leads, QA and customer success. I ship quickly and usually have several tickets in progress at once, using AI agents to help me learn and build.",
    ],
    sections: [
      {
        heading: "Admin Audit Log",
        paragraphs: [
          "The most interesting part so far has been planning my own epic, which I'll also be leading. It's an audit log for every change made in our configuration app, and it's still at the planning stage. The plan is for it to:",
        ],
        items: [
          "Show a diff of each change, including its side effects",
          "Let admins undo changes",
          "Give AI agents access to the log through an MCP server",
        ],
      },
      {
        heading: "What I've learnt",
        items: [
          "Lambda, DynamoDB and some Rust, all new to me when I joined",
          "How to work in a fast-paced team with a range of experience, where we learn together and share what we know",
          "Agentic development. I've put a lot of time into my workflow, and even built a desktop app that brings together Jira, GitHub, OpenCode, Google Calendar and my automations.",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "TypeScript",
          "React",
          "Rust",
          "AWS Lambda",
          "DynamoDB",
          "PostgreSQL",
        ],
      },
    ],
    media: [],
  },
  {
    slug: "tsos",
    title: "The Shape of Sound",
    summary: "My dissertation project: a synthesiser where you design sounds by changing a 3D shape.",
    kind: "personal",
    period: { from: "2026-01", to: "2026-04" },
    tags: ["Web", "React", "TypeScript", "Music", "Audio Synthesis", "3D"],
    icon: "/projects/tsos/icon.svg",
    links: { live: "https://tsos.oliverbryan.com", source: "https://github.com/hex248/tsos" },
    intro: [
      "The Shape of Sound is a synthesiser where you design a sound by changing a 3D shape. It was my final-year dissertation project at university, and it was awarded a First.",
      "I enjoy making music, but it can be hard to translate a feeling into technical software, and traditional music software can be daunting. I wanted to make something you could play with by eye and by ear, without needing to know what an oscillator is.",
      "The hardest part was getting the shape to feel right. I spent a long time researching tactility and how people interact with physical and digital controls. I also tried a simpler 2D version along the way, before coming back to 3D.",
    ],
    sections: [
      {
        heading: "How it works",
        items: [
          "Colour is the note",
          "Size is the volume",
          "Roundness takes the sound from sharp to smooth",
          "Wobble makes the shape and the sound waver",
        ],
      },
      {
        heading: "Features",
        items: [
          "Play notes with your computer keyboard",
          "Lock the notes to a musical key",
          "Save sounds to an account and share them with a link",
          "Export to WAV or MP3",
        ],
      },
      {
        heading: "User testing",
        paragraphs: [
          "I tested it with three beginners and two experienced producers. They rated it 4.6 out of 5 for creative usefulness, and the same for whether they would use it again.",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "Next.js and TypeScript",
          "Three.js",
          "Tone.js (Web Audio API)",
          "PostgreSQL with Drizzle",
        ],
      },
    ],
    media: media("tsos", [
      ["square.png", "Starting with a square"],
      ["rounded.png", "The same shape, rounded and wobbling"],
      ["playing.png", "Playing a note in dark mode"],
    ]),
  },
  {
    slug: "fonts",
    title: "fonts.ob248.com",
    summary: "A collection of fonts I like, ready to use in any project with one line of CSS.",
    kind: "personal",
    period: { from: "2026-02" },
    tags: ["Web", "Typography", "Hono", "HTML", "Bun"],
    icon: "/projects/fonts/icon.svg",
    links: { live: "https://fonts.ob248.com", source: "https://github.com/hex248/fonts" },
    intro: [
      "fonts.ob248.com is a collection of fonts I like, hosted so I can use any of them in a project with one line of CSS. I made it because setting up custom fonts for every new project was annoying.",
      "I still use it. Two of the fonts on ob248.com come from it: Ugly Dave, which my name is written in on the home page, and Commit Mono, which I use for code.",
    ],
    sections: [
      {
        heading: "Example",
        code: [
          '@import url("https://fonts.ob248.com/commitmono");',
        ],
      },
      {
        heading: "Technologies",
        items: [
          "Bun",
          "Hono",
          "HTML and CSS",
        ],
      },
    ],
    media: media("fonts", [
      ["page.png", "Fonts page"],
    ]),
  },
  {
    slug: "sprint",
    title: "Sprint",
    summary: "A simple project management tool for developers. Born out of frustration with Jira.",
    kind: "personal",
    period: { from: "2025-12", to: "2026-04" },
    tags: ["Web", "React", "TypeScript", "Tauri", "PostgreSQL", "Bun"],
    icon: "/projects/sprint/icon.svg",
    links: { live: "https://sprintpm.org", source: "https://github.com/hex248/sprint" },
    intro: [
      "Sprint is a project management tool for developers. I started it because Jira felt laggy, and I wanted something simpler and faster. To be fair to Jira, it has improved a lot since then.",
      "I designed and built all of it, and I've used it to run my own projects. It took me from an idea to a real, working product that could be sold, and showed me how much goes into a tool like Jira.",
    ],
    sections: [
      {
        heading: "Highlights",
        items: [
          "Time tracking, with timers you can start, pause and resume on any issue",
          "A CLI for creating and viewing issues, and linking them to Git branches",
          "A landing page I'm really proud of",
        ],
      },
      {
        heading: "Other features",
        items: [
          "Sprint planning on a timeline",
          "Organisations, projects and member roles",
          "Custom issue statuses and types",
          "Importing issues from Jira",
          "An AI assistant, powered by OpenCode",
          "A desktop app",
        ],
      },
      {
        heading: "What I learnt",
        items: [
          "Real web hosting. Sprint runs on my homelab, with Cloudflare for DNS and file storage (R2).",
          "Taking payments with Stripe. They're currently disabled, as Sprint isn't being maintained.",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "React and TypeScript",
          "Bun",
          "PostgreSQL with Drizzle ORM",
          "Tailwind",
          "Tauri for the desktop app",
          "Cloudflare R2 (S3-compatible) for image uploads",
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
    slug: "factor-e",
    title: "factor-e",
    summary: "A prototype for an isometric factory game with randomly generated worlds, built in C++ without an engine.",
    kind: "personal",
    period: { from: "2025-08" },
    tags: ["Game", "C++", "OpenGL", "CMake", "Pixel Art"],
    icon: "/projects/factor-e/icon.svg",
    links: { source: "https://github.com/hex248/factor-e" },
    intro: [
      "factor-e is a prototype for an isometric factory game, inspired by Minecraft and [Terrafactor](https://store.steampowered.com/app/3433610/Terrafactor/). I already had some experience with C++ and wanted to get better at it, so I built the game without an engine, using [raylib](https://www.raylib.com/).",
      "World generation was my favourite part. Each new world starts as a small Perlin noise image with one pixel per tile, and the brightness of each pixel decides whether that tile is grass or dirt.",
    ],
    sections: [
      {
        heading: "What I learnt",
        items: [
          "Procedural generation",
          "Serialisation and deserialisation, for loading tiles and items from JSON and saving worlds to disk",
        ],
      },
      {
        heading: "Features",
        items: [
          "My own pixel art",
          "Placing and destroying tiles",
          "An inventory and basic tools",
          "A debug overlay",
          "Builds for Windows and Linux",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "C++",
          "raylib (OpenGL)",
          "CMake",
          "Aseprite",
        ],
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
    slug: "glimpse",
    title: "glimpse",
    summary: "A photo sharing app for friends, inspired by early Instagram.",
    kind: "personal",
    period: { from: "2025-04", to: "2025-10" },
    tags: ["Web", "React", "TypeScript", "PostgreSQL", "Blob Storage", "OAuth2"],
    icon: "/projects/glimpse/icon.svg",
    links: { live: "https://glimpse.ob248.com", source: "https://github.com/hex248/glimpse" },
    intro: [
      "glimpse is a social app for sharing photos with your friends. I built it because I was fed up with brands and influencers dominating Instagram, and I missed when it was about friends and community. I used it with close friends and family for a few months, and it worked well.",
      "The visuals are my favourite part. Everyone picks their own profile colour, which shows on their profile and on every photo they post.",
    ],
    sections: [
      {
        heading: "Features",
        items: [
          "Photo uploads with cropping and captions",
          "A feed of just your friends' photos",
          "Comments and friend requests",
          "Push notifications, with a toggle for each type",
          "Installs on your phone like an app",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "Next.js and TypeScript",
          "PostgreSQL with Prisma",
          "Tailwind",
          "Google login with NextAuth.js",
          "Vercel Blob for photo storage",
          "Web Push API",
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
    slug: "prayerbud",
    title: "PrayerBud",
    summary: "An app for prayer groups to stay in contact and find community outside of the physical church.",
    kind: "professional",
    period: { from: "2025-02", to: "2026-05" },
    tags: ["Web", "React", "TypeScript", "PostgreSQL", "OAuth2"],
    icon: "/projects/prayerbud/icon.svg",
    links: { live: "https://prayerbud.co.uk" },
    intro: [
      "PrayerBud helps prayer groups stay in contact and find community outside of the physical church.",
      "I worked on it at DTI Services as a Junior Developer, doing full-stack development in a team of three. It was a remote job alongside my second and final years of university, so I learnt how to balance work with studying, and how to work well in a remote team. I'd worked in sprints at college, and this was where I got to use them in a real work environment.",
    ],
    sections: [
      {
        heading: "What I built",
        items: [
          "The networks page, where people create and join prayer groups",
          "Hand-rolled Google OAuth",
          "MassMailer, an internal Node.js tool for sending large marketing campaigns. It taught me how fragile they are, and how important it is that they go right.",
        ],
      },
      {
        heading: "Technologies",
        items: [
          "Next.js",
          "React",
          "TypeScript",
          "Node.js",
          "PostgreSQL",
          "Prisma",
        ],
      },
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
    slug: "mizu",
    title: "MIZU",
    summary: "A discord bot card trading and collection game. (Currently inactive, 4000+ players) ",
    kind: "personal",
    period: { from: "2021", to: "2024" },
    tags: ["Node.js", "TypeScript", "PostgreSQL", "AWS S3", "Discord API"],
    icon: "/projects/mizu/icon.svg",
    links: {},
    intro: [
      "I led a four-person team to create MIZU, a popular anime trading card game on Discord. In this role, I was responsible for the full lifecycle of the application: designing the core architecture, building the application with Node.js and TypeScript, and deploying it on a self-managed VPS. We successfully scaled to serve over 4,000 players. Although MIZU is no longer active, it was a significant experience in leading a team and scaling a live application.",
    ],
    sections: [
      {
        heading: "Technologies",
        items: [
          "Node.js",
          "TypeScript",
          "Express.js",
          "Discord.js",
          "PostgreSQL",
          "AWS S3",
        ],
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
];

/** In the same order as ob248.com. */
export const projects: readonly Project[] = PROJECTS;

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
