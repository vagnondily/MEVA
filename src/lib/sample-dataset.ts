// Synthetic M&E demo dataset: quarterly indicators by region.
const regions = [
  "North", "South", "East", "West", "Central", "Coastal", "Highlands", "Border",
];
const indicators = [
  { key: "vaccination_coverage", target: 90 },
  { key: "school_enrollment", target: 95 },
  { key: "clean_water_access", target: 80 },
  { key: "maternal_health_visits", target: 85 },
];
const quarters = ["2024-Q1", "2024-Q2", "2024-Q3", "2024-Q4", "2025-Q1", "2025-Q2"];

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function generateDemoDataset(): Record<string, unknown>[] {
  const rand = rng(42);
  const rows: Record<string, unknown>[] = [];
  for (const region of regions) {
    const regionBias = rand() * 30 - 15;
    for (const q of quarters) {
      for (const ind of indicators) {
        const value = Math.max(0, Math.min(100, ind.target - 20 + regionBias + rand() * 25));
        const budget = Math.round(50000 + rand() * 150000);
        const beneficiaries = Math.round(200 + rand() * 4000);
        rows.push({
          region,
          quarter: q,
          indicator: ind.key,
          target: ind.target,
          coverage_rate: Math.round(value * 10) / 10,
          budget_usd: budget,
          beneficiaries,
          gap_to_target: Math.round((ind.target - value) * 10) / 10,
        });
      }
    }
  }
  // Inject a few missing values + a duplicate for realism
  rows[10].coverage_rate = null;
  rows[25].budget_usd = null;
  rows.push({ ...rows[0] });
  return rows;
}