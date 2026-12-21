const fs = require("node:fs");
const path = require("node:path");
const geo = require("rwanda-geo");

const provinceLabels = {
  "Kigali City": "Kigali City",
  "Southern Province": "Southern",
  "Western Province": "Western",
  "Northern Province": "Northern",
  "Eastern Province": "Eastern",
};

const locations = {};
for (const province of geo.getAllProvinces()) {
  const provinceLabel = provinceLabels[province.name];
  if (!provinceLabel) throw new Error(`Unexpected Rwanda province: ${province.name}`);
  locations[provinceLabel] = {};
  for (const district of geo.getDistrictsByProvince(province.code)) {
    locations[provinceLabel][district.name] = geo.getSectorsByDistrict(district.code).map((sector) => sector.name);
  }
}

const outputPath = path.join(__dirname, "..", "src", "store", "rwandaLocationOptions.ts");
fs.writeFileSync(outputPath, `export const RWANDA_LOCATIONS: Record<string, Record<string, string[]>> = ${JSON.stringify(locations)};\n`);
console.log(`Exported ${Object.keys(locations).length} provinces, ${Object.values(locations).reduce((total, province) => total + Object.keys(province).length, 0)} districts, and ${Object.values(locations).flatMap(Object.values).reduce((total, sectors) => total + sectors.length, 0)} sectors.`);