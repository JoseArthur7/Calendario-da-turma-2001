// Shared palette data. Keep existing theme order so saved choices remain valid.
const baseThemes = [
  {
    name: "azul",
    icon: "🔄",
    from:   "#6366f1",
    to:     "#a855f7",
    tab:    "from-indigo-500 to-purple-500",
    header: "from-indigo-500 to-purple-600",
    emailHeader: "from-blue-500 to-indigo-600",
    dot:    "from-indigo-400 to-purple-400",
    badge:  "from-blue-500 to-indigo-500",
    text:   "from-indigo-600 to-purple-600",
    ring:   "ring-indigo-400",
    bg:     "linear-gradient(135deg,#f0f4ff 0%,#faf5ff 50%,#f0f9ff 100%)",
    dark:   false,
  },
  {
    name: "vermelho",
    icon: "🔄",
    from:   "#ef4444",
    to:     "#f97316",
    tab:    "from-red-500 to-orange-500",
    header: "from-red-500 to-orange-600",
    emailHeader: "from-red-500 to-orange-500",
    dot:    "from-red-400 to-orange-400",
    badge:  "from-red-500 to-orange-500",
    text:   "from-red-600 to-orange-600",
    ring:   "ring-red-400",
    bg:     "linear-gradient(135deg,#fff1f2 0%,#fff7ed 50%,#fef9f0 100%)",
    dark:   false,
  },
  {
    name: "amarelo",
    icon: "🔄",
    from:   "#eab308",
    to:     "#84cc16",
    tab:    "from-yellow-500 to-lime-500",
    header: "from-yellow-500 to-lime-500",
    emailHeader: "from-yellow-500 to-lime-500",
    dot:    "from-yellow-400 to-lime-400",
    badge:  "from-yellow-500 to-lime-500",
    text:   "from-yellow-600 to-lime-600",
    ring:   "ring-yellow-400",
    bg:     "linear-gradient(135deg,#fefce8 0%,#f7fee7 50%,#fefce8 100%)",
    dark:   false,
  },
  {
    name: "roxo",
    icon: "🔄",
    from:   "#8b5cf6",
    to:     "#ec4899",
    tab:    "from-violet-500 to-pink-500",
    header: "from-violet-500 to-pink-600",
    emailHeader: "from-violet-500 to-pink-500",
    dot:    "from-violet-400 to-pink-400",
    badge:  "from-violet-500 to-pink-500",
    text:   "from-violet-600 to-pink-600",
    ring:   "ring-violet-400",
    bg:     "linear-gradient(135deg,#f5f3ff 0%,#fdf4ff 50%,#fdf2f8 100%)",
    dark:   false,
  },
  {
    name: "preto",
    icon: "🔄",
    from:   "#1f2937",
    to:     "#374151",
    tab:    "from-gray-700 to-gray-900",
    header: "from-gray-800 to-gray-900",
    emailHeader: "from-gray-700 to-gray-900",
    dot:    "from-gray-500 to-gray-700",
    badge:  "from-gray-700 to-gray-900",
    text:   "from-gray-700 to-gray-900",
    ring:   "ring-gray-500",
    bg:     "linear-gradient(135deg,#f9fafb 0%,#f3f4f6 50%,#f1f5f9 100%)",
    dark:   false,
  },
  {
    name: "dark",
    icon: "🔄",
    from:   "#818cf8",
    to:     "#e879f9",
    tab:    "from-violet-600 to-fuchsia-600",
    header: "from-violet-700 to-fuchsia-800",
    emailHeader: "from-violet-700 to-fuchsia-800",
    dot:    "from-violet-400 to-fuchsia-400",
    badge:  "from-violet-600 to-fuchsia-600",
    text:   "from-violet-400 to-fuchsia-400",
    ring:   "ring-violet-400",
    bg:     "linear-gradient(135deg,#0b0f19 0%,#0f1120 50%,#0a0e17 100%)",
    dark:   true,
  },
  {
    name: "hub",
    icon: "🔄",
    from:   "#fb923c",
    to:     "#f97316",
    tab:    "from-orange-600 to-orange-800",
    header: "from-neutral-900 to-orange-900",
    emailHeader: "from-neutral-900 to-orange-900",
    dot:    "from-orange-400 to-orange-600",
    badge:  "from-orange-400 to-orange-500",
    text:   "from-orange-400 to-orange-500",
    ring:   "ring-orange-400",
    bg:     "linear-gradient(135deg,#0a0a0a 0%,#141414 50%,#0a0a0a 100%)",
    dark:   true,
  },
];

const labels = ["Azul", "Vermelho", "Amarelo", "Roxo", "Grafite", "Noturno", "Laranja escuro", "Dourado", "Dourado escuro"];

// Semantic colors cover the whole interface. Event colors remain spreadsheet data.
const surfaces = [
  { canvas:"#f5f3ff", panel:"#fdfcff", ink:"#29284c", muted:"#616682", heading:"#6137a9", accent:"#595bd3", end:"#8744c6", soft:"#eeebff", line:"#ddd6f1" },
  { canvas:"#fff4ed", panel:"#fffdfb", ink:"#4b2925", muted:"#866359", heading:"#9f3429", accent:"#c74232", end:"#bd5318", soft:"#ffebe2", line:"#f1d5c9" },
  { canvas:"#f8fbe9", panel:"#fffffa", ink:"#343d20", muted:"#697044", heading:"#52651d", accent:"#657b16", end:"#4f7817", soft:"#eff4cf", line:"#dce6b8" },
  { canvas:"#fbf2fb", panel:"#fffaff", ink:"#402547", muted:"#755d80", heading:"#7934a0", accent:"#8051cd", end:"#b12c81", soft:"#f4e5f7", line:"#e8d0ed" },
  { canvas:"#f4f5f6", panel:"#fdfdfd", ink:"#28323e", muted:"#606976", heading:"#344151", accent:"#344151", end:"#1f2937", soft:"#e9edf0", line:"#d9dfe5" },
  { canvas:"#10101c", panel:"#191724", ink:"#eee7fb", muted:"#b6a8c9", heading:"#cfb7ff", accent:"#6850ba", end:"#9e2b9f", soft:"#2d2342", line:"#40314f" },
  { canvas:"#14110e", panel:"#201912", ink:"#fff0e2", muted:"#c0a28a", heading:"#f3af73", accent:"#99501b", end:"#9c431b", soft:"#372516", line:"#563920" },
  { canvas:"#fbf7ea", panel:"#fffdf7", ink:"#58411d", muted:"#7a6844", heading:"#87600e", accent:"#996914", end:"#946512", soft:"#fcf0d4", line:"#e8d8b0" },
  { canvas:"#1b1810", panel:"#252016", ink:"#f9ebc9", muted:"#c4af84", heading:"#f2d48d", accent:"#966511", end:"#875b10", soft:"#382d19", line:"#594928" },
];

export type ThemeDecoration = "none" | "stars" | "flames" | "sky" | "inferno";
export type Theme = typeof baseThemes[number] & typeof surfaces[number] & {
  label:string; signature:string[]; onAccent:string; decoration:ThemeDecoration;
};

const classicThemes: Theme[] = [
  ...baseThemes,
  { ...baseThemes[0], name:"dourado", bg:"linear-gradient(135deg,#fffdf6,#fbf7ea 50%,#fffaf0)", dark:false },
  { ...baseThemes[5], name:"dourado-escuro", bg:"linear-gradient(135deg,#12110d,#1b1810 50%,#11100d)", dark:true },
].map((theme, index) => ({ ...theme, ...surfaces[index], label:labels[index],
  signature:[surfaces[index].accent,surfaces[index].end],onAccent:"#ffffff",decoration:"none" }));

type ExtraTheme = typeof surfaces[number] & {
  name:string; label:string; signature:string[]; bg:string; dark:boolean;
  onAccent:string; decoration?:ThemeDecoration;
};
function extraTheme(value:ExtraTheme):Theme {
  return { ...baseThemes[value.dark ? 5 : 0],decoration:"none",...value,
    from:value.signature[0],to:value.signature[1] };
}

// Append new choices so browser preferences saved with the original indices still work.
// Signature colors are exact; supporting shades provide readable text and panels.
const carnivalThemes: Theme[] = [
  extraTheme({
    name:"carnival-pink",label:"Carnival Pink",signature:["#ED008C","#00A9E0"],dark:false,
    bg:"linear-gradient(90deg,#ffe5f5 0 50%,#dff5ff 50% 100%)",
    canvas:"#fbe9f5",panel:"#fffaff",ink:"#17232b",muted:"#33434f",heading:"#ED008C",
    accent:"#ED008C",end:"#ff76c5",soft:"#f9dcee",line:"#e8b3d6",onAccent:"#06030b",
  }),
  extraTheme({
    name:"royal-gold",label:"Royal Gold",signature:["#FFC52C","#161616"],dark:true,
    bg:"radial-gradient(ellipse at top right,#FFC52C13,transparent 55%),linear-gradient(135deg,#101010,#161616 55%,#0e0d09)",
    canvas:"#161616",panel:"#211f19",ink:"#fff3d3",muted:"#c8b88d",heading:"#FFC52C",
    accent:"#FFC52C",end:"#e7ac23",soft:"#362e1b",line:"#655025",onAccent:"#161616",
  }),
  extraTheme({
    name:"riddle-green",label:"Riddle Green",signature:["#94C83D","#8C429B"],dark:true,
    bg:"radial-gradient(ellipse at top right,#8C429B66,transparent 58%),radial-gradient(ellipse at bottom left,#94C83D16,transparent 50%),linear-gradient(135deg,#191121,#24162b 58%,#101908)",
    canvas:"#24162b",panel:"#2b1c35",ink:"#f0f5dc",muted:"#c5b6cf",heading:"#b6e16d",
    accent:"#94C83D",end:"#b5dc71",soft:"#392447",line:"#62416f",onAccent:"#1d1025",
  }),
  extraTheme({
    name:"mystic-crimson",label:"Mystic Crimson",signature:["#EB0208","#C0C0C0"],dark:false,decoration:"stars",
    bg:"radial-gradient(ellipse at top left,#ffffffc9,transparent 60%),linear-gradient(135deg,#f4f4f5,#e8e8ea 55%,#C0C0C0)",
    canvas:"#e8e8ea",panel:"#f9f7f8",ink:"#33242a",muted:"#5c4651",heading:"#900711",
    accent:"#EB0208",end:"#b80c17",soft:"#f0dfe2",line:"#d3b8bf",onAccent:"#ffffff",
  }),
  extraTheme({
    name:"infernal-orange",label:"Infernal Orange",signature:["#FF7900","#FFDC00"],dark:true,decoration:"flames",
    bg:"radial-gradient(ellipse at bottom,#FF790027,transparent 56%),linear-gradient(135deg,#180e09,#291509 55%,#1c1007)",
    canvas:"#291509",panel:"#321f11",ink:"#fff0d3",muted:"#d7b18a",heading:"#FFDC00",
    accent:"#FF7900",end:"#FFDC00",soft:"#472a11",line:"#79501b",onAccent:"#1d0a00",
  }),
  extraTheme({
    name:"shangri-la",label:"Shangri-La",signature:["#78A9DF","#E50914","#FFDE00"],dark:false,decoration:"sky",
    bg:"linear-gradient(155deg,#78A9DF,#91bce8 52%,#c6e2f8)",
    canvas:"#78A9DF",panel:"#fffef9",ink:"#263348",muted:"#2e3850",heading:"#68080f",
    accent:"#E50914",end:"#b40713",soft:"#fff4cf",line:"#a7b8cc",onAccent:"#ffffff",
  }),
  extraTheme({
    name:"hells-pit",label:"Hell's Pit",signature:["#D85B16","#E50914","#FFDE00"],dark:true,decoration:"inferno",
    bg:"radial-gradient(ellipse at bottom,#E5091435,transparent 58%),radial-gradient(ellipse at top right,#D85B1625,transparent 52%),linear-gradient(140deg,#170909,#270e0b 58%,#100706)",
    canvas:"#270e0b",panel:"#301610",ink:"#ffe8cb",muted:"#d4ab8d",heading:"#FFDE00",
    accent:"#D85B16",end:"#f49a29",soft:"#4a2215",line:"#81391f",onAccent:"#160705",
  }),
];

export const THEMES: Theme[] = [...classicThemes,...carnivalThemes];
export const GOLD_THEME_INDEX = 7;
export const GOLD_DARK_THEME_INDEX = 8;

export function resolveThemeIndex(value: string | null, fallback = 0): number {
  if (value === null || value.trim() === "") return fallback;
  const index = Number(value);
  return Number.isSafeInteger(index) && index >= 0 && index < THEMES.length ? index : fallback;
}

export function themeVariables(theme: Theme): Record<`--${string}`, string> {
  return {
    "--ceam-accent":theme.accent, "--ceam-accent-end":theme.end,
    "--ceam-on-accent":theme.onAccent,
    "--ceam-secondary":theme.signature[1],"--ceam-tertiary":theme.signature[2]??theme.signature[1],
    "--ceam-heading":theme.heading, "--ceam-page":theme.bg,
    "--ceam-soft":theme.soft, "--ceam-border":theme.line, "--ceam-glow":theme.accent+"25",
    "--palette-bg":theme.canvas, "--palette-panel":theme.panel,
    "--palette-text":theme.ink, "--palette-muted":theme.muted,
    "--palette-line":theme.line, "--palette-soft":theme.soft,
    "--palette-shadow":theme.dark ? "#00000024" : theme.accent+"0a",
  };
}

