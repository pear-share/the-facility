// The programs listed on the homepage. Add, reorder or unlock a program here:
// the cards are built from this list.
//
// status: "available" | "development"
// href:   where RUN goes once the program exists (null = not built yet)
// art:    which pixel-art scene to draw (see js/pixel/scenes.js)

export const programs = [
  {
    id: "moral",
    number: "01",
    name: "MORAL.EXE",
    version: "0.1",
    description: "Difficult decisions with no correct answers. Choose, then see where everyone else stood.",
    status: "available",
    href: "moral/index.html",
    art: "moral",
    alt: "Pixel art of a railway junction at night. A distant trolley's headlight approaches; five figures stand on one branch, one on the other, and a lever waits beside the switch.",
    featured: true,
    tag: "CASE_0001 · THE JUNCTION"
  },
  {
    id: "signal",
    number: "05",
    name: "SIGNAL.EXE",
    version: "0.1",
    description: "Wire strange machines together and hear what happens. No musical knowledge needed.",
    status: "available",
    href: "signal/index.html",
    art: "signal",
    alt: "Pixel art of three small machines connected by cables, with a green sound wave moving across a screen."
  },
  {
    id: "consequence",
    number: "02",
    name: "CONSEQUENCE.EXE",
    version: "0.0",
    description: "Start with something small. Decide what happens next. Watch it get out of hand.",
    status: "development",
    href: null,
    art: "consequence",
    alt: "Pixel art of a sandwich falling towards a pigeon, with a dotted arrow leading to an open shop door."
  },
  {
    id: "unfinished",
    number: "03",
    name: "UNFINISHED.EXE",
    version: "0.0",
    description: "Drawings, sentences and melodies left half done by strangers. Add one piece, then pass it on.",
    status: "development",
    href: null,
    art: "unfinished",
    alt: "Pixel art of a wireframe house drawn in several colours, stopping mid-line where a pencil rests."
  },
  {
    id: "world",
    number: "04",
    name: "WORLD.EXE",
    version: "0.0",
    description: "One shared island. Every visitor adds one thing. Nobody is in charge.",
    status: "development",
    href: null,
    art: "world",
    alt: "Pixel art of a tiny grassy island floating in the void with a single tree."
  }
];
