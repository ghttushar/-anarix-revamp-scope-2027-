/**
 * Dummy product pictures for mock data: flat illustrations in public/products/<kind>-<tone>.svg.
 * The kind comes from words in the product name (mattress, pillow, sheet …); the tone from a colour word in the
 * name, else a stable pick from the name, so a product shows the same picture on every table.
 */
type Kind =
  | "mattress" | "topper" | "pillow" | "sheets" | "blanket" | "bedframe" | "headboard" | "roll"
  | "earbuds" | "hub" | "powerbank" | "bottle" | "mouse" | "lamp";

const TONES = ["blue", "green", "purple", "grey", "coral", "sand"] as const;

const KIND_RULES: [RegExp, Kind][] = [
  [/topper/i, "topper"],
  [/headboard/i, "headboard"],
  [/bed frame|platform bed/i, "bedframe"],
  [/sleeping pad|yoga mat|floor mattress|air mattress/i, "roll"],
  [/pillowcase|sheet|bedsheet/i, "sheets"],
  [/pillow/i, "pillow"],
  [/blanket|comforter|duvet/i, "blanket"],
  [/mattress/i, "mattress"],
  [/earbud|headphone/i, "earbuds"],
  [/hub|speaker|assistant/i, "hub"],
  [/power bank|charger/i, "powerbank"],
  [/bottle|tumbler/i, "bottle"],
  [/mouse/i, "mouse"],
  [/lamp|light/i, "lamp"],
];

const TONE_WORDS: [RegExp, (typeof TONES)[number]][] = [
  [/blue|navy/i, "blue"],
  [/green|bamboo|organic/i, "green"],
  [/purple|lavender|cosmic/i, "purple"],
  [/grey|gray|silver|steel/i, "grey"],
  [/pink|coral|red/i, "coral"],
  [/cotton|beige|sand|natural/i, "sand"],
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function productImageFor(name: string): string {
  const kind = KIND_RULES.find(([re]) => re.test(name))?.[1] ?? "mattress";
  const tone = TONE_WORDS.find(([re]) => re.test(name))?.[1] ?? TONES[hash(name) % TONES.length];
  return `/products/${kind}-${tone}.svg`;
}
