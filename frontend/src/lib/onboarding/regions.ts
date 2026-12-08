/*
  Amazon authorizes per region: one Seller / Vendor Central consent covers every country in that region
  (SP-API endpoints: NA, EU, FE). India sits in the EU region. Walmart connects per country.
*/

export type AmazonRegion = "NA" | "EU" | "FE";
export type WalmartCountry = "US" | "CA" | "MX";

export const COUNTRY: Record<string, { name: string; flag: string }> = {
  US: { name: "United States", flag: "🇺🇸" },
  CA: { name: "Canada", flag: "🇨🇦" },
  MX: { name: "Mexico", flag: "🇲🇽" },
  BR: { name: "Brazil", flag: "🇧🇷" },
  UK: { name: "United Kingdom", flag: "🇬🇧" },
  DE: { name: "Germany", flag: "🇩🇪" },
  FR: { name: "France", flag: "🇫🇷" },
  IT: { name: "Italy", flag: "🇮🇹" },
  ES: { name: "Spain", flag: "🇪🇸" },
  NL: { name: "Netherlands", flag: "🇳🇱" },
  SE: { name: "Sweden", flag: "🇸🇪" },
  PL: { name: "Poland", flag: "🇵🇱" },
  IN: { name: "India", flag: "🇮🇳" },
  AE: { name: "UAE", flag: "🇦🇪" },
  JP: { name: "Japan", flag: "🇯🇵" },
  AU: { name: "Australia", flag: "🇦🇺" },
  SG: { name: "Singapore", flag: "🇸🇬" },
};

export const AMAZON_REGIONS: { id: AmazonRegion; name: string; countries: string[]; host: string }[] = [
  { id: "NA", name: "North America", countries: ["US", "CA", "MX", "BR"], host: "sellercentral.amazon.com" },
  { id: "EU", name: "Europe & India", countries: ["UK", "DE", "FR", "IT", "ES", "NL", "SE", "PL", "IN", "AE"], host: "sellercentral-europe.amazon.com" },
  { id: "FE", name: "Far East", countries: ["JP", "AU", "SG"], host: "sellercentral.amazon.co.jp" },
];

export const WALMART_COUNTRIES: { id: WalmartCountry; name: string; oauth: boolean }[] = [
  { id: "US", name: "United States", oauth: true },
  { id: "CA", name: "Canada", oauth: false },
  { id: "MX", name: "Mexico", oauth: false },
];

export const flagOf = (code: string) => COUNTRY[code]?.flag ?? "🌐";
export const countryName = (code: string) => COUNTRY[code]?.name ?? code;
