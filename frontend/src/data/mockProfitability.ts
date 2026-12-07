import { productImageFor } from "@/lib/productImage";
import { ProfitabilitySummary, ProfitabilityProduct, ProfitabilityOrder, GeographicalData, PnLRow, TrendDataPoint, ScatterDataPoint } from "@/types/profitability";

export const profitabilitySummaries: ProfitabilitySummary[] = [
  {
    period: "today",
    dateLabel: "Today",
    dateRange: "\n",
    gmv: 4521.97,
    authSales: 3842.50,
    orders: 28,
    units: 45,
    returns: 2,
    cancelled: 1,
    adCost: 312.45,
    estPayout: 2890.00,
    netProfit: 1245.67,
    breakdown: {
      organic: 2150.00,
      sponsoredProducts: 1250.50,
      sponsoredBrands: 320.00,
      sponsoredVideo: 122.00,
      cogs: 890.00,
      totalExpenses: 456.78,
      tacos: 8.1,
      roas: 12.3,
    },
  },
  {
    period: "yesterday",
    dateLabel: "Yesterday",
    dateRange: "\n",
    gmv: 5234.87,
    authSales: 4567.23,
    orders: 34,
    units: 52,
    returns: 3,
    cancelled: 0,
    adCost: 287.90,
    estPayout: 3450.00,
    netProfit: 1567.89,
    breakdown: {
      organic: 2800.00,
      sponsoredProducts: 1400.23,
      sponsoredBrands: 267.00,
      sponsoredVideo: 100.00,
      cogs: 1050.00,
      totalExpenses: 512.34,
      tacos: 6.3,
      roas: 15.8,
    },
  },
  {
    period: "this_month",
    dateLabel: "This Month",
    dateRange: "\n",
    gmv: 89234.56,
    authSales: 76543.21,
    orders: 567,
    units: 892,
    returns: 34,
    cancelled: 12,
    adCost: 5678.90,
    estPayout: 58900.00,
    netProfit: 23456.78,
    breakdown: {
      organic: 45000.00,
      sponsoredProducts: 24000.00,
      sponsoredBrands: 5543.21,
      sponsoredVideo: 2000.00,
      cogs: 18500.00,
      totalExpenses: 8976.43,
      tacos: 7.4,
      roas: 13.5,
    },
  },
  {
    period: "last_month",
    dateLabel: "Last Month",
    dateRange: "\n",
    gmv: 102345.67,
    authSales: 89012.34,
    orders: 678,
    units: 1023,
    returns: 45,
    cancelled: 8,
    adCost: 6789.01,
    estPayout: 67800.00,
    netProfit: 28901.23,
    breakdown: {
      organic: 52000.00,
      sponsoredProducts: 28000.00,
      sponsoredBrands: 6512.34,
      sponsoredVideo: 2500.00,
      cogs: 21000.00,
      totalExpenses: 10234.11,
      tacos: 7.6,
      roas: 13.1,
    },
  },
];

// 30 NapQueen-style products. Scatter layout deliberately forms PDF-matching clusters.
const PRODUCT_TEMPLATES: { name: string; price: number }[] = [
  { name: "NapQueen 5 Inch Twin Mattress, Memory Foam Blue", price: 159.99 },
  { name: "NapQueen 6 Inch Twin Mattress, Memory Foam Green", price: 179.99 },
  { name: "NapQueen Maxima 8\" Hybrid Cool Gel Infused Queen", price: 349.99 },
  { name: "NapQueen Twin Mattress, 6 Inch Elsa Innerspring", price: 189.99 },
  { name: "NapQueen Queen Mattress, 10 Inch Memory Foam Pro", price: 449.99 },
  { name: "NapQueen King Mattress, 12 Inch Hybrid Premium", price: 699.99 },
  { name: "NapQueen Full Mattress, 8 Inch Memory Foam", price: 279.99 },
  { name: "NapQueen Pillow Top King Hybrid Mattress", price: 549.99 },
  { name: "NapQueen Cosmic Purple Shark Pillow Set", price: 49.99 },
  { name: "NapQueen Cooling Gel Memory Foam Pillow", price: 39.99 },
  { name: "NapQueen Bamboo Bed Sheet Set Queen", price: 89.99 },
  { name: "NapQueen Organic Cotton Sheet Set King", price: 119.99 },
  { name: "NapQueen Weighted Blanket 15lb Grey", price: 79.99 },
  { name: "NapQueen Down Alternative Comforter Queen", price: 99.99 },
  { name: "NapQueen Mattress Topper 3 Inch Queen", price: 149.99 },
  { name: "NapQueen Adjustable Bed Frame Queen", price: 599.99 },
  { name: "NapQueen Platform Bed Frame King", price: 399.99 },
  { name: "NapQueen Headboard Velvet Tufted Queen", price: 229.99 },
  { name: "NapQueen Foldable Floor Mattress Twin", price: 99.99 },
  { name: "NapQueen Kids Twin Mattress, 6 Inch", price: 149.99 },
  { name: "NapQueen Crib Mattress Dual Sided", price: 119.99 },
  { name: "NapQueen Sofa Bed Pull Out Mattress", price: 199.99 },
  { name: "NapQueen RV Short Queen Memory Foam", price: 299.99 },
  { name: "NapQueen Air Mattress Queen with Pump", price: 89.99 },
  { name: "NapQueen Camping Sleeping Pad Self-Inflating", price: 69.99 },
  { name: "NapQueen Travel Pillow Memory Foam Set", price: 29.99 },
  { name: "NapQueen Lumbar Support Pillow Office", price: 34.99 },
  { name: "NapQueen Cervical Contour Pillow", price: 44.99 },
  { name: "NapQueen Body Pillow Pregnancy Support", price: 59.99 },
  { name: "NapQueen Silk Pillowcase Set of 2", price: 39.99 },
];

// Profit Margin % (x) and Ad Spend $ (y, 0–90) per the PDF scatter layout
const SCATTER_LAYOUT: { pm: number; ad: number }[] = [
  // Red loss cluster (~ -30%, $5-12) — produces 5/3/5/10/10 badges in PDF
  { pm: -32, ad: 8 }, { pm: -33, ad: 6 }, { pm: -30, ad: 11 }, { pm: -22, ad: 9 }, { pm: -18, ad: 10 },
  // Amber mid cluster (~22-32%, $25-45)
  { pm: 22, ad: 40 }, { pm: 25, ad: 42 }, { pm: 23, ad: 43 }, { pm: 28, ad: 30 }, { pm: 30, ad: 28 },
  { pm: 32, ad: 25 }, { pm: 27, ad: 33 }, { pm: 29, ad: 32 }, { pm: 26, ad: 35 }, { pm: 24, ad: 38 },
  // Green winners cluster (~75-85%, $55-72)
  { pm: 78, ad: 65 }, { pm: 80, ad: 68 }, { pm: 82, ad: 67 }, { pm: 76, ad: 70 }, { pm: 84, ad: 64 },
  { pm: 79, ad: 72 }, { pm: 81, ad: 60 }, { pm: 77, ad: 62 }, { pm: 83, ad: 58 }, { pm: 85, ad: 55 },
  // Scattered outliers
  { pm: 50, ad: 35 }, { pm: 60, ad: 23 }, { pm: 15, ad: 50 }, { pm: 8, ad: 18 }, { pm: -5, ad: 32 },
];

export const profitabilityProducts: ProfitabilityProduct[] = PRODUCT_TEMPLATES.map((t, i) => {
  const layout = SCATTER_LAYOUT[i];
  const units = 50 + ((i * 37) % 450);
  const cogs = +(t.price * 0.32).toFixed(2);
  const gmv = +(t.price * units).toFixed(2);
  const authSales = +(gmv * 0.92).toFixed(2);
  const refundSales = +(gmv * 0.05).toFixed(2);
  const cancelledSales = +(gmv * 0.02).toFixed(2);
  const adSpend = +(layout.ad * 12 + i * 7).toFixed(2);
  const commissionProduct = +(authSales * 0.15).toFixed(2);
  const commissionShipping = +(authSales * 0.02).toFixed(2);
  const wfsFulfillmentFee = +(units * 3).toFixed(2);
  const shippingFees = +(units * 2).toFixed(2);
  const additionalFee = +(units * 0.3).toFixed(2);
  const profitMargin = layout.pm;
  const totalSales = authSales;
  const netProfit = +(totalSales * profitMargin / 100).toFixed(2);
  const refundUnits = Math.floor(units * 0.04);
  const cancelledUnits = Math.floor(units * 0.02);
  const base = Math.round(totalSales / 4);
  return {
    id: `prod-${String(i + 1).padStart(3, "0")}`,
    name: t.name,
    image: productImageFor(t.name),
    itemId: `B0BDR${(100000 + i).toString(36).toUpperCase()}`,
    sku: `NQ${45000 + i}${"BGPRYO"[i % 6]}`,
    price: t.price,
    cogs, units, refundUnits, cancelledUnits,
    gmv, authSales, refundSales, cancelledSales,
    adSpend, commissionProduct, commissionShipping, wfsFulfillmentFee, shippingFees,
    netProfit, additionalFee, profitMargin, totalSales,
    weeklyData: {
      "Week-01": +(base * 0.95).toFixed(2),
      "Week-02": +(base * 1.05).toFixed(2),
      "Week-04": +(base * 0.92).toFixed(2),
      "Week-05": +(base * 1.08).toFixed(2),
    },
  };
});

export const geographicalData: GeographicalData[] = [
  {
    id: "geo-us",
    region: "United States",
    countryCode: "US",
    flag: "🇺🇸",
    stocks: 12450,
    orders: 4567,
    unitsSold: 7234,
    refunds: 234,
    sales: 567890.45,
    amazonFees: 85183.57,
    sellableReturns: 178,
    children: [
      { id: "geo-us-ca", region: "California", countryCode: "US-CA", flag: "", stocks: 3200, orders: 1234, unitsSold: 1890, refunds: 67, sales: 156789.12, amazonFees: 23518.37, sellableReturns: 52 },
      { id: "geo-us-tx", region: "Texas", countryCode: "US-TX", flag: "", stocks: 2800, orders: 987, unitsSold: 1567, refunds: 45, sales: 123456.78, amazonFees: 18518.52, sellableReturns: 34 },
      { id: "geo-us-ny", region: "New York", countryCode: "US-NY", flag: "", stocks: 2100, orders: 876, unitsSold: 1234, refunds: 38, sales: 98765.43, amazonFees: 14814.81, sellableReturns: 28 },
      { id: "geo-us-fl", region: "Florida", countryCode: "US-FL", flag: "", stocks: 1850, orders: 765, unitsSold: 1123, refunds: 34, sales: 89012.34, amazonFees: 13351.85, sellableReturns: 26 },
      { id: "geo-us-wa", region: "Washington", countryCode: "US-WA", flag: "", stocks: 1200, orders: 456, unitsSold: 789, refunds: 23, sales: 56789.01, amazonFees: 8518.35, sellableReturns: 18 },
    ],
  },
  {
    id: "geo-ca",
    region: "Canada",
    countryCode: "CA",
    flag: "🇨🇦",
    stocks: 3450,
    orders: 1234,
    unitsSold: 1890,
    refunds: 78,
    sales: 145678.90,
    amazonFees: 21851.84,
    sellableReturns: 56,
    children: [
      { id: "geo-ca-on", region: "Ontario", countryCode: "CA-ON", flag: "", stocks: 1450, orders: 567, unitsSold: 890, refunds: 34, sales: 67890.12, amazonFees: 10183.52, sellableReturns: 26 },
      { id: "geo-ca-bc", region: "British Columbia", countryCode: "CA-BC", flag: "", stocks: 980, orders: 345, unitsSold: 534, refunds: 22, sales: 45678.90, amazonFees: 6851.84, sellableReturns: 16 },
      { id: "geo-ca-ab", region: "Alberta", countryCode: "CA-AB", flag: "", stocks: 620, orders: 212, unitsSold: 312, refunds: 14, sales: 23456.78, amazonFees: 3518.52, sellableReturns: 10 },
    ],
  },
  {
    id: "geo-mx",
    region: "Mexico",
    countryCode: "MX",
    flag: "🇲🇽",
    stocks: 1890,
    orders: 678,
    unitsSold: 1023,
    refunds: 45,
    sales: 78901.23,
    amazonFees: 11835.18,
    sellableReturns: 34,
  },
];

export const pnlData: PnLRow[] = [
  {
    id: "sales",
    parameter: "Sales",
    isParent: true,
    isExpanded: true,
    indent: 0,
    weeklyValues: { "Week-01": 864.95, "Week-02": 829.96, "Week-04": 20.99, "Week-05": 421.97 },
    total: 2137.87,
    children: [
      { id: "organic-sales", parameter: "Organic Sales", isParent: false, indent: 1, weeklyValues: { "Week-01": 450.00, "Week-02": 420.00, "Week-04": 10.00, "Week-05": 200.00 }, total: 1080.00 },
      { id: "sp-sales", parameter: "SP Sales", isParent: false, indent: 1, weeklyValues: { "Week-01": 280.95, "Week-02": 270.96, "Week-04": 6.99, "Week-05": 140.97 }, total: 699.87 },
      { id: "sb-sales", parameter: "SB Sales", isParent: false, indent: 1, weeklyValues: { "Week-01": 84.00, "Week-02": 89.00, "Week-04": 4.00, "Week-05": 51.00 }, total: 228.00 },
      { id: "sv-sales", parameter: "SV Sales", isParent: false, indent: 1, weeklyValues: { "Week-01": 50.00, "Week-02": 50.00, "Week-04": 0, "Week-05": 30.00 }, total: 130.00 },
      { id: "refund-sales", parameter: "Refund Sales", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": -447.99, "Week-05": 0 }, total: -447.99 },
      { id: "cancelled-sales", parameter: "Cancelled Sales", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": 0, "Week-05": 0 }, total: 0 },
    ],
  },
  {
    id: "cogs",
    parameter: "COGS",
    isParent: false,
    indent: 0,
    weeklyValues: { "Week-01": -1.00, "Week-02": -10.00, "Week-04": -90.00, "Week-05": -1.00 },
    total: -102.00,
  },
  {
    id: "expenses",
    parameter: "Total Expenses",
    isParent: true,
    isExpanded: false,
    indent: 0,
    weeklyValues: { "Week-01": -129.75, "Week-02": -124.50, "Week-04": -37.35, "Week-05": -63.30 },
    total: -354.90,
    children: [
      { id: "total-ad-spend", parameter: "Total Ad Spend", isParent: true, isExpanded: false, indent: 1, weeklyValues: { "Week-01": -45.00, "Week-02": -38.00, "Week-04": -12.00, "Week-05": -22.00 }, total: -117.00, children: [
        { id: "sp-ad-spend", parameter: "SP Ad Spend", isParent: false, indent: 2, weeklyValues: { "Week-01": -30.00, "Week-02": -25.00, "Week-04": -8.00, "Week-05": -15.00 }, total: -78.00 },
        { id: "sb-ad-spend", parameter: "SB Ad Spend", isParent: false, indent: 2, weeklyValues: { "Week-01": -10.00, "Week-02": -8.00, "Week-04": -3.00, "Week-05": -5.00 }, total: -26.00 },
        { id: "sv-ad-spend", parameter: "SV Ad Spend", isParent: false, indent: 2, weeklyValues: { "Week-01": -5.00, "Week-02": -5.00, "Week-04": -1.00, "Week-05": -2.00 }, total: -13.00 },
      ]},
      { id: "walmart-adj", parameter: "Walmart Adjustment", isParent: false, indent: 1, weeklyValues: { "Week-01": -10.00, "Week-02": -8.50, "Week-04": -3.00, "Week-05": -5.00 }, total: -26.50 },
      { id: "comm-product", parameter: "Commission on Product", isParent: false, indent: 1, weeklyValues: { "Week-01": -25.00, "Week-02": -24.00, "Week-04": -6.00, "Week-05": -12.00 }, total: -67.00 },
      { id: "comm-shipping", parameter: "Commission on Shipping", isParent: false, indent: 1, weeklyValues: { "Week-01": -8.00, "Week-02": -7.50, "Week-04": -2.00, "Week-05": -4.00 }, total: -21.50 },
      { id: "wfs-fee", parameter: "WFS Fulfillment Fee", isParent: false, indent: 1, weeklyValues: { "Week-01": -12.00, "Week-02": -11.50, "Week-04": -4.00, "Week-05": -6.00 }, total: -33.50 },
      { id: "extra-discount", parameter: "Extra Discount", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": 0, "Week-05": 0 }, total: 0 },
      { id: "promo-code", parameter: "Promo Code", isParent: false, indent: 1, weeklyValues: { "Week-01": -3.00, "Week-02": -2.50, "Week-04": 0, "Week-05": -1.50 }, total: -7.00 },
      { id: "other-tax", parameter: "Other Tax Fees", isParent: false, indent: 1, weeklyValues: { "Week-01": -5.00, "Week-02": -4.50, "Week-04": -1.35, "Week-05": -2.80 }, total: -13.65 },
      { id: "product-tax", parameter: "Product Tax", isParent: false, indent: 1, weeklyValues: { "Week-01": -8.75, "Week-02": -8.00, "Week-04": -2.00, "Week-05": -4.00 }, total: -22.75 },
      { id: "refund-cost", parameter: "Refund Cost", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": -5.00, "Week-05": 0 }, total: -5.00 },
      { id: "return-sales", parameter: "Return Sales", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": -2.00, "Week-05": 0 }, total: -2.00 },
      { id: "shipping-cost", parameter: "Shipping Cost", isParent: false, indent: 1, weeklyValues: { "Week-01": -8.00, "Week-02": -7.50, "Week-04": -2.00, "Week-05": -4.00 }, total: -21.50 },
      { id: "shipping-tax", parameter: "Shipping Tax", isParent: false, indent: 1, weeklyValues: { "Week-01": -2.00, "Week-02": -1.50, "Week-04": 0, "Week-05": -1.00 }, total: -4.50 },
      { id: "wfs-return-ship", parameter: "WFS Return Shipping Fee", isParent: false, indent: 1, weeklyValues: { "Week-01": -3.00, "Week-02": -2.50, "Week-04": 0, "Week-05": -1.00 }, total: -6.50 },
      { id: "addl-fee", parameter: "Additional Fee", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": -8.50, "Week-04": 0, "Week-05": 0 }, total: -8.50 },
      { id: "failed-return", parameter: "Failed Return Delivery Processing Charge", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": 0, "Week-05": 0 }, total: 0 },
    ],
  },
  {
    id: "orders",
    parameter: "Orders",
    isParent: true,
    isExpanded: false,
    indent: 0,
    weeklyValues: { "Week-01": 5, "Week-02": 4, "Week-04": 1, "Week-05": 3 },
    total: 13,
    children: [
      { id: "organic-orders", parameter: "Organic Orders", isParent: false, indent: 1, weeklyValues: { "Week-01": 3, "Week-02": 2, "Week-04": 1, "Week-05": 2 }, total: 8 },
      { id: "sp-orders", parameter: "SP Orders", isParent: false, indent: 1, weeklyValues: { "Week-01": 1, "Week-02": 1, "Week-04": 0, "Week-05": 1 }, total: 3 },
      { id: "sb-orders", parameter: "SB Orders", isParent: false, indent: 1, weeklyValues: { "Week-01": 1, "Week-02": 1, "Week-04": 0, "Week-05": 0 }, total: 2 },
      { id: "sv-orders", parameter: "SV Orders", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": 0, "Week-05": 0 }, total: 0 },
    ],
  },
  {
    id: "units",
    parameter: "Units",
    isParent: true,
    isExpanded: false,
    indent: 0,
    weeklyValues: { "Week-01": 5, "Week-02": 4, "Week-04": 1, "Week-05": 3 },
    total: 13,
    children: [
      { id: "organic-units", parameter: "Organic Units", isParent: false, indent: 1, weeklyValues: { "Week-01": 3, "Week-02": 2, "Week-04": 1, "Week-05": 2 }, total: 8 },
      { id: "sp-units", parameter: "SP Units", isParent: false, indent: 1, weeklyValues: { "Week-01": 1, "Week-02": 1, "Week-04": 0, "Week-05": 1 }, total: 3 },
      { id: "sb-units", parameter: "SB Units", isParent: false, indent: 1, weeklyValues: { "Week-01": 1, "Week-02": 1, "Week-04": 0, "Week-05": 0 }, total: 2 },
      { id: "sv-units", parameter: "SV Units", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": 0, "Week-05": 0 }, total: 0 },
      { id: "refund-units", parameter: "Units Returned", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": -2, "Week-05": 0 }, total: -2 },
      { id: "cancelled-units", parameter: "Cancelled Units", isParent: false, indent: 1, weeklyValues: { "Week-01": 0, "Week-02": 0, "Week-04": 0, "Week-05": 0 }, total: 0 },
    ],
  },
  {
    id: "net-profit",
    parameter: "Net Profit",
    isParent: false,
    indent: 0,
    weeklyValues: { "Week-01": 734.20, "Week-02": 695.46, "Week-04": -106.36, "Week-05": 357.67 },
    total: 1680.97,
  },
  {
    id: "roas",
    parameter: "ROAS",
    isParent: false,
    indent: 0,
    weeklyValues: { "Week-01": 19.22, "Week-02": 21.84, "Week-04": 1.75, "Week-05": 19.18 },
    total: 18.27,
  },
  {
    id: "tacos",
    parameter: "TACOS",
    isParent: false,
    indent: 0,
    weeklyValues: { "Week-01": 5.2, "Week-02": 4.58, "Week-04": 57.17, "Week-05": 5.21 },
    total: 5.48,
  },
  {
    id: "gross-profit",
    parameter: "Gross Profit",
    isParent: false,
    indent: 0,
    weeklyValues: { "Week-01": 863.95, "Week-02": 819.96, "Week-04": -69.01, "Week-05": 420.97 },
    total: 2035.87,
  },
  {
    id: "profit-margin",
    parameter: "Profit Margin %",
    isParent: false,
    indent: 0,
    weeklyValues: { "Week-01": 84.88, "Week-02": 83.79, "Week-04": -506.72, "Week-05": 84.76 },
    total: 78.63,
  },
  {
    id: "contribution-margin",
    parameter: "Contribution Margin",
    isParent: false,
    indent: 0,
    weeklyValues: { "Week-01": 690.20, "Week-02": 651.46, "Week-04": -120.36, "Week-05": 320.67 },
    total: 1541.97,
  },
  {
    id: "aov",
    parameter: "Average Order Value",
    isParent: false,
    indent: 0,
    weeklyValues: { "Week-01": 172.99, "Week-02": 207.49, "Week-04": 20.99, "Week-05": 140.66 },
    total: 164.45,
  },
];

export const trendData: TrendDataPoint[] = [
  { week: "Week 01", orders: 28, units: 45 },
  { week: "Week 02", orders: 34, units: 52 },
  { week: "Week 03", orders: 31, units: 48 },
  { week: "Week 04", orders: 42, units: 67 },
  { week: "Week 05", orders: 38, units: 59 },
];

export const trendDataByPeriod: Record<string, TrendDataPoint[]> = {
  today: [
    { week: "6 AM", orders: 2, units: 3 },
    { week: "9 AM", orders: 5, units: 8 },
    { week: "12 PM", orders: 8, units: 12 },
    { week: "3 PM", orders: 7, units: 11 },
    { week: "6 PM", orders: 4, units: 7 },
    { week: "9 PM", orders: 2, units: 4 },
  ],
  yesterday: [
    { week: "6 AM", orders: 3, units: 5 },
    { week: "9 AM", orders: 6, units: 9 },
    { week: "12 PM", orders: 10, units: 15 },
    { week: "3 PM", orders: 8, units: 12 },
    { week: "6 PM", orders: 5, units: 8 },
    { week: "9 PM", orders: 2, units: 3 },
  ],
  this_month: [
    { week: "Week 01", orders: 28, units: 45 },
    { week: "Week 02", orders: 34, units: 52 },
    { week: "Week 03", orders: 31, units: 48 },
    { week: "Week 04", orders: 42, units: 67 },
    { week: "Week 05", orders: 38, units: 59 },
  ],
  last_month: [
    { week: "Week 01", orders: 35, units: 54 },
    { week: "Week 02", orders: 40, units: 61 },
    { week: "Week 03", orders: 38, units: 58 },
    { week: "Week 04", orders: 45, units: 72 },
    { week: "Week 05", orders: 42, units: 65 },
  ],
};

// 30 orders generated from product templates with rotating status/country
const ORDER_STATUSES: ProfitabilityOrder["status"][] = ["delivered", "shipped", "processing", "cancelled", "returned"];
const ORDER_COUNTRIES = [
  { c: "United States", f: "🇺🇸" },
  { c: "Canada", f: "🇨🇦" },
  { c: "Mexico", f: "🇲🇽" },
  { c: "United Kingdom", f: "🇬🇧" },
  { c: "Germany", f: "🇩🇪" },
];

export const profitabilityOrders: ProfitabilityOrder[] = Array.from({ length: 30 }, (_, i) => {
  const product = profitabilityProducts[i % profitabilityProducts.length];
  const status = ORDER_STATUSES[i % ORDER_STATUSES.length];
  const country = ORDER_COUNTRIES[i % ORDER_COUNTRIES.length];
  const units = 1 + (i % 3);
  const gmv = +(product.price * units).toFixed(2);
  const authSales = status === "returned" || status === "cancelled" ? 0 : gmv;
  const refundSales = status === "returned" ? gmv : 0;
  const cancelledSales = status === "cancelled" ? gmv : 0;
  const cogs = +(product.cogs * units).toFixed(2);
  const adSpend = +(2 + ((i * 1.7) % 12)).toFixed(2);
  const commissionProduct = +(authSales * 0.15).toFixed(2);
  const commissionShipping = +(authSales * 0.02).toFixed(2);
  const wfsFulfillmentFee = +(units * 6).toFixed(2);
  const shippingFees = +(units * 4).toFixed(2);
  const additionalFee = +(units * 1.25).toFixed(2);
  const netProfit = status === "cancelled" ? 0 :
    +(authSales - cogs - adSpend - commissionProduct - commissionShipping - wfsFulfillmentFee - shippingFees - additionalFee).toFixed(2);
  const day = 30 - (i % 30);
  return {
    id: `ord-${String(i + 1).padStart(3, "0")}`,
    orderId: `WMT-ORD-${78234500 + i}`,
    date: `Jan ${day}, 2026`,
    time: `${(i % 12) + 1}:${String((i * 7) % 60).padStart(2, "0")} ${i % 2 === 0 ? "PM" : "AM"}`,
    status,
    price: product.price,
    country: country.c,
    flag: country.f,
    netProfit, gmv, units, cogs, wfsFulfillmentFee, shippingFees,
    commissionProduct, commissionShipping, additionalFee,
    refundUnits: status === "returned" ? units : 0,
    adSpend, authSales, refundSales, cancelledSales,
    cancelledUnits: status === "cancelled" ? units : 0,
    products: [{
      ...product, units, gmv, authSales, netProfit,
      refundUnits: status === "returned" ? units : 0,
      cancelledUnits: status === "cancelled" ? units : 0,
      refundSales, cancelledSales, adSpend,
      commissionProduct, commissionShipping, wfsFulfillmentFee, shippingFees, additionalFee,
    }],
  };
});

export const scatterData: ScatterDataPoint[] = profitabilityProducts.map((p) => {
  const idx = parseInt(p.id.slice(-3), 10) - 1;
  const layout = SCATTER_LAYOUT[idx];
  const pm = p.profitMargin ?? 0;
  return {
    id: p.id,
    name: p.name,
    profitMargin: pm,
    totalSales: p.totalSales ?? 0,
    adSpend: layout.ad,
    quadrant: pm < 0 ? "review" : pm < 30 ? "optimize" : "winners",
  };
});

export const profitabilityMetrics = [
  "Total Sales",
  "Net Profit",
  "Order Sales",
  "Order Units",
  "Refund Sales",
  "Refund Units",
  "COGS",
  "Total Expenses",
  "Shipping",
  "Commission on Product",
  "Walmart Fees",
  "Promo Code",
  "Taxes",
  "ROAS",
  "TACOS",
  "Ad Spend",
  "GMV",
  "Auth Sales",
];
