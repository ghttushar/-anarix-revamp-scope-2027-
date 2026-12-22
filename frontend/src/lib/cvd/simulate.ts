import { BRETTEL_TRITAN, MACHADO_DEUTAN, MACHADO_PROTAN, type Mat3, type Vision } from "./matrices";
import { gammaOf, linearOf, type RGB } from "./colour";

const mul = (m: Mat3, v: RGB): RGB => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

/** How a colour looks to someone with this vision. The same maths the on-screen filter runs. */
export function simulate(c: RGB, vision: Vision): RGB {
  if (vision === "normal") return c;
  const lin = linearOf(c);
  if (vision === "protan") return gammaOf(mul(MACHADO_PROTAN, lin));
  if (vision === "deutan") return gammaOf(mul(MACHADO_DEUTAN, lin));
  const n = BRETTEL_TRITAN.normal;
  const side = lin[0] * n[0] + lin[1] * n[1] + lin[2] * n[2];
  return gammaOf(mul(side >= 0 ? BRETTEL_TRITAN.plane1 : BRETTEL_TRITAN.plane2, lin));
}
