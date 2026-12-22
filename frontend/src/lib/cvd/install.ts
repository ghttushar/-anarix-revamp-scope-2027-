import { BRETTEL_TRITAN, MACHADO_DEUTAN, MACHADO_PROTAN, type Mat3 } from "./matrices";
import { applyStoredSimulation } from "./store";

const rows = (m: Mat3) => [0, 3, 6].map((i) => `${m[i]} ${m[i + 1]} ${m[i + 2]} 0 0`).join(" ");
const matrix = (m: Mat3, result = "") => `<feColorMatrix in="SourceGraphic" type="matrix" values="${rows(m)} 0 0 0 1 0"${result && ` result="${result}"`}/>`;
const filter = (id: string, body: string) =>
  `<filter id="cvd-${id}" filterUnits="objectBoundingBox" x="0" y="0" width="1" height="1" color-interpolation-filters="linearRGB">${body}</filter>`;

/**
 * Brettel's model picks one of two planes per colour. A filter has no "if", so both planes are drawn and a mask picks:
 * the side of the separating plane goes into alpha around 0.5, a step turns it into 0 or 1, and plane 1 shows through it.
 */
function tritan() {
  const k = 0.5 / Math.max(...BRETTEL_TRITAN.normal.map(Math.abs));
  // layering happens in sRGB: 8-bit linear layers would round dark colours by several steps
  const flat = 'color-interpolation-filters="sRGB"';
  const side = BRETTEL_TRITAN.normal.map((v) => (v * k).toFixed(5)).join(" ");
  return (
    matrix(BRETTEL_TRITAN.plane2, "p2") +
    matrix(BRETTEL_TRITAN.plane1, "p1") +
    `<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${side} 0 0.5" result="side"/>` +
    `<feComponentTransfer in="side" result="mask" ${flat}><feFuncA type="discrete" tableValues="0 1"/></feComponentTransfer>` +
    `<feComposite in="p1" in2="mask" operator="in" result="p1on" ${flat}/>` +
    `<feMerge ${flat}><feMergeNode in="p2"/><feMergeNode in="p1on"/></feMerge>`
  );
}

/** Bar textures for the chart cues: strokes in the card's colour laid over the bar's own colour (components/charts/cues). */
const texture = (n: number, size: number, body: string) =>
  `<pattern id="cue-texture-${n}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><g fill="none" stroke-width="1.6" style="stroke:hsl(var(--card));fill:none">${body}</g></pattern>`;

export function installColourVision() {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("data-cvd-defs", "");
  host.innerHTML =
    `<svg width="0" height="0" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden"><defs>` +
    filter("protan", matrix(MACHADO_PROTAN)) +
    filter("deutan", matrix(MACHADO_DEUTAN)) +
    filter("tritan", tritan()) +
    texture(1, 6, `<path d="M-1.5 1.5 1.5 -1.5M0 6 6 0M4.5 7.5 7.5 4.5"/>`) +
    texture(2, 6, `<path d="M0 3H6"/>`) +
    texture(3, 6, `<circle cx="3" cy="3" r="1.3" style="fill:hsl(var(--card));stroke:none"/>`) +
    `</defs></svg>`;
  document.body.appendChild(host);
  applyStoredSimulation();
}
