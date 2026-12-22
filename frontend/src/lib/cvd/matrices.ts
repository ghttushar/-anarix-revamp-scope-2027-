/**
 * The published colour-vision models, once. The on-screen filter (install.ts) and the audit maths (simulate.ts) both read
 * these numbers, so what people see and what is measured can't drift apart. All of them apply to LINEAR RGB.
 * Sources and limits: README.md in this folder.
 */
export type Profile = "protan" | "deutan" | "tritan";
export type Vision = "normal" | Profile;

/** Row-major 3×3. */
export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

export const PROFILES: { id: Profile; label: string; plain: string; model: string }[] = [
  { id: "protan", label: "Protanopia", plain: "Red-blind", model: "Machado et al. 2009" },
  { id: "deutan", label: "Deuteranopia", plain: "Green-blind", model: "Machado et al. 2009" },
  { id: "tritan", label: "Tritanopia", plain: "Blue-blind", model: "Brettel et al. 1997" },
];
export const profileOf = (id: Profile) => PROFILES.find((p) => p.id === id)!;
export const VISIONS: Vision[] = ["normal", "protan", "deutan", "tritan"];
export const visionLabel = (v: Vision) => (v === "normal" ? "Normal vision" : profileOf(v).label);

/** Machado, Oliveira & Fernandes 2009, severity 1.0 (the authors' published table). */
export const MACHADO_PROTAN: Mat3 = [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998];
export const MACHADO_DEUTAN: Mat3 = [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881];

/** Brettel, Viénot & Mollon 1997 for tritanopia, as linear-RGB half-planes (libDaltonLens). dot ≥ 0 uses the first. */
export const BRETTEL_TRITAN = {
  plane1: [1.01277, 0.13548, -0.14826, -0.01243, 0.86812, 0.14431, 0.07589, 0.805, 0.11911] as Mat3,
  plane2: [0.93678, 0.18979, -0.12657, 0.06154, 0.81526, 0.1232, -0.37562, 1.12767, 0.24796] as Mat3,
  normal: [0.03901, -0.02788, -0.01113] as const,
};
