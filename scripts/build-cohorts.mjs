// Convert public/data/New Lomba.xlsx -> public/data/cohorts.json + dimensions.json
// Run via: npm run build:data
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as XLSX from "xlsx";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const XLSX_PATH = resolve(ROOT, "public/data/New Lomba.xlsx");
const OUT_COHORTS = resolve(ROOT, "public/data/cohorts.json");
const OUT_DIMS = resolve(ROOT, "public/data/dimensions.json");

if (!existsSync(XLSX_PATH)) {
  console.error(`[build-cohorts] xlsx not found: ${XLSX_PATH}`);
  process.exit(1);
}

const HEADER_MAP = {
  "No.": "id",
  "Vertical": "vertical",
  "Structure": "structure",
  "Location": "location",
  "Age": "age",
  "OEM": "oem",
  "Model": "model",
  "Fuel": "fuel",
  "Type": "type",
  "NCB": "ncb",
  "IDV": "idv",
  "WP": "wp",
  "WP Mix": "wpMix",
  "GWP (Crs)": "gwpCrs",
  "GWP Mix": "gwpMix",
  "OD GWP (Crs)": "odGwpCrs",
  "TP GWP(Crs)": "tpGwpCrs",
  "Discount": "discount",
  "OD SLR": "odSlr",
  "TP SLR": "tpSlr",
  "SLR": "slr",
  "COA": "coa",
  "OR": "or",
  "OD Yield": "odYield",
  "tp yield": "tpYield",
  "Only OD%": "onlyOdPct",
  "Add On%": "addOnPct",
  "TP Part%": "tpPartPct",
  "ZD": "zd",
  "CN": "cn",
  "RTI": "rti",
  "KP": "kp",
  "EP": "ep",
  "Insurance Ratio": "insuranceRatio",
};

const STRING_KEYS = new Set(["vertical", "structure", "location", "oem", "model", "fuel", "type"]);

console.log(`[build-cohorts] reading ${XLSX_PATH}`);
const buf = readFileSync(XLSX_PATH);
const wb = XLSX.read(buf, { type: "buffer" });
const sheet = wb.Sheets[wb.SheetNames[0]];
const rows = XLSX.utils.sheet_to_json(sheet, { defval: null });
console.log(`[build-cohorts] ${rows.length} raw rows`);

const LOCATION_MAP = {
  "assam": "Guwahati",
  "chattisgarh": "Raipur",
  "haryana": "NCR",
  "jharkhand": "Ranchi",
  "kerala": "Trivandrum",
  "punjab": "Amritsar"
};

const cohorts = rows.map((r, i) => {
  const o = {};
  for (const [src, dst] of Object.entries(HEADER_MAP)) {
    const v = r[src];
    if (v == null || v === "") {
      o[dst] = STRING_KEYS.has(dst) ? "" : 0;
    } else if (STRING_KEYS.has(dst)) {
      let val = String(v).trim();
      if (dst === "location") {
        const norm = val.toLowerCase();
        if (LOCATION_MAP[norm]) {
          val = LOCATION_MAP[norm];
        }
      }
      o[dst] = val;
    } else {
      const n = typeof v === "number" ? v : parseFloat(v);
      o[dst] = Number.isFinite(n) ? n : 0;
    }
  }
  if (!o.id) o.id = i + 1;
  // Normalize Age and NCB to strings for filter consistency (they are bucketed)
  o.ageBucket = String(o.age);
  o.ncbBucket = String(o.ncb);
  return o;
});

writeFileSync(OUT_COHORTS, JSON.stringify(cohorts));
console.log(`[build-cohorts] wrote ${OUT_COHORTS} (${cohorts.length} rows)`);

const dimKeys = ["vertical", "structure", "location", "ageBucket", "oem", "model", "fuel", "type", "ncbBucket"];
const dims = {};
for (const k of dimKeys) {
  const set = new Set();
  for (const c of cohorts) set.add(c[k]);
  dims[k] = Array.from(set).filter((v) => v !== "" && v != null).sort((a, b) => {
    const an = parseFloat(a);
    const bn = parseFloat(b);
    if (Number.isFinite(an) && Number.isFinite(bn)) return an - bn;
    return String(a).localeCompare(String(b));
  });
}

// Build mapping of OEM to Models
const oemModels = {};
for (const c of cohorts) {
  if (c.oem && c.model) {
    const oemVal = c.oem.trim();
    const modelVal = c.model.trim();
    if (oemVal && modelVal) {
      if (!oemModels[oemVal]) {
        oemModels[oemVal] = new Set();
      }
      oemModels[oemVal].add(modelVal);
    }
  }
}
dims.oemModels = {};
for (const [oem, modelsSet] of Object.entries(oemModels)) {
  dims.oemModels[oem] = Array.from(modelsSet).sort((a, b) => String(a).localeCompare(String(b)));
}

writeFileSync(OUT_DIMS, JSON.stringify(dims, null, 2));
console.log(`[build-cohorts] wrote ${OUT_DIMS}`);
for (const [k, v] of Object.entries(dims)) console.log(`  ${k}: ${v.length} values`);
