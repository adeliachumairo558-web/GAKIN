// ═══════════════════════════════════════════════════════════════
//  EXTRACT SEED DATA
//  Reads frontend mockData.generated.ts and exports pure JSON
//  for the backend seeder (no frontend dependency)
//  Run: bun run src/db/extract-seed-data.ts
// ═══════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

const MOCK_FILE = resolve(__dirname, "../../../src/data/mockData.generated.ts");
const OUTPUT_USERS = resolve(__dirname, "./seed-users.json");
const OUTPUT_RESULTS = resolve(__dirname, "./seed-results.json");

console.log("📂 Reading mock data from:", MOCK_FILE);
const raw = readFileSync(MOCK_FILE, "utf-8");

// ── Extract MOCK_USERS array ─────────────────────────────────
// Find the MOCK_USERS array between the markers
const usersStart = raw.indexOf("export const MOCK_USERS");
const usersEnd = raw.indexOf("];\n\nexport const MOCK_RESULTS");
if (usersStart === -1 || usersEnd === -1) {
  console.error("❌ Could not find MOCK_USERS boundaries");
  process.exit(1);
}

// Extract each user object using regex
const usersSection = raw.substring(usersStart, usersEnd + 2);
const userObjects: any[] = [];

// Match JSON-like objects in the MOCK_USERS array
const userRegex = /\{[^{}]*"nik":\s*"([^"]+)"[^{}]*\}/g;
let match;

// Better approach: extract from the spread of KNOWN_USERS + raw objects
// We'll parse KNOWN_USERS separately then raw objects
const knownUsersStart = raw.indexOf("export const KNOWN_USERS");
const knownUsersEnd = raw.indexOf("];\n\nexport const MOCK_USERS");
const knownSection = raw.substring(knownUsersStart, knownUsersEnd + 2);

// Parse KNOWN_USERS
const knownRegex = /\{\s*nik:\s*"([^"]+)",\s*fullName:\s*"([^"]+)",\s*jenisKelamin:\s*"([^"]+)",\s*tanggalLahir:\s*"([^"]+)",\s*gakinStatus:\s*"([^"]+)"\s*\}/g;
while ((match = knownRegex.exec(knownSection)) !== null) {
  userObjects.push({
    nik: match[1],
    fullName: match[2],
    jenisKelamin: match[3],
    tempatLahir: "Surabaya",
    tanggalLahir: match[4],
    phone: "08123000000",
    alamatKtp: "Jl. Known User No. 1",
    rtKtp: "01",
    rwKtp: "02",
    kelurahanKtp: "Kebraon",
    kecamatanKtp: "Karang Pilang",
    kotaKtp: "Surabaya",
    provinsiKtp: "Jawa Timur",
    kodePosKtp: "60222",
    isSurabaya: true,
    pendidikan: "SMA",
    agama: "Islam",
    suku: "Jawa",
    punyaUsaha: "Tidak",
    bidangUsaha: "-",
    penghasilanPerHari: "-",
    lamaBerusaha: "-",
    gantiUsaha: "-",
    gakinStatus: match[5],
  });
}

// Parse raw user objects (Responden 1-446)
const rawUserRegex = /\{\s*"nik":\s*"([^"]+)",\s*"fullName":\s*"([^"]+)",\s*"jenisKelamin":\s*"([^"]*)",\s*"tempatLahir":\s*"([^"]*)",\s*"tanggalLahir":\s*"([^"]*)",\s*"phone":\s*"([^"]*)",\s*"alamatKtp":\s*"([^"]*)",\s*"rtKtp":\s*"([^"]*)",\s*"rwKtp":\s*"([^"]*)",\s*"kelurahanKtp":\s*"([^"]*)",\s*"kecamatanKtp":\s*"([^"]*)",\s*"kotaKtp":\s*"([^"]*)",\s*"provinsiKtp":\s*"([^"]*)",\s*"kodePosKtp":\s*"([^"]*)",\s*"isSurabaya":\s*(true|false),\s*"pendidikan":\s*"([^"]*)",\s*"agama":\s*"([^"]*)",\s*"suku":\s*"([^"]*)",\s*"punyaUsaha":\s*"([^"]*)",\s*"bidangUsaha":\s*"([^"]*)",\s*"penghasilanPerHari":\s*"([^"]*)",\s*"lamaBerusaha":\s*"([^"]*)",\s*"gantiUsaha":\s*"([^"]*)",\s*"gakinStatus":\s*"([^"]*)"\s*\}/g;

while ((match = rawUserRegex.exec(usersSection)) !== null) {
  userObjects.push({
    nik: match[1],
    fullName: match[2],
    jenisKelamin: match[3],
    tempatLahir: match[4],
    tanggalLahir: match[5],
    phone: match[6],
    alamatKtp: match[7],
    rtKtp: match[8],
    rwKtp: match[9],
    kelurahanKtp: match[10],
    kecamatanKtp: match[11],
    kotaKtp: match[12],
    provinsiKtp: match[13],
    kodePosKtp: match[14],
    isSurabaya: match[15] === "true",
    pendidikan: match[16],
    agama: match[17],
    suku: match[18],
    punyaUsaha: match[19],
    bidangUsaha: match[20],
    penghasilanPerHari: match[21],
    lamaBerusaha: match[22],
    gantiUsaha: match[23],
    gakinStatus: match[24],
  });
}

console.log(`  ✅ Extracted ${userObjects.length} users`);

// ── Extract MOCK_RESULTS array ───────────────────────────────
const resultsStart = raw.indexOf("export const MOCK_RESULTS");
const resultsEnd = raw.lastIndexOf("];\n\nexport function");
const resultsSection = raw.substring(resultsStart, resultsEnd + 2);

const resultObjects: any[] = [];
// Match each result object: { "nik": "...", "nama": "...", "tanggal": "...", "data": { ... } }
const resultRegex = /\{\s*"nik":\s*"([^"]+)",\s*"nama":\s*"([^"]+)",\s*"tanggal":\s*"([^"]+)",\s*"data":\s*(\{[^}]*"consent":\s*(true|false),\s*"grit":\s*(\{[^}]+\}),\s*"kwu":\s*(\{[^}]+\}),\s*"tipi":\s*(\{[^}]+\})\s*\})\s*\}/g;

while ((match = resultRegex.exec(resultsSection)) !== null) {
  try {
    const grit = JSON.parse(match[6]);
    const kwu = JSON.parse(match[7]);
    const tipi = JSON.parse(match[8]);
    resultObjects.push({
      nik: match[1],
      nama: match[2],
      tanggal: match[3],
      data: {
        consent: match[5] === "true",
        grit,
        kwu,
        tipi,
      },
    });
  } catch (e) {
    console.warn(`  ⚠️ Failed to parse result for ${match[1]}`);
  }
}

console.log(`  ✅ Extracted ${resultObjects.length} kuesioner results`);

// ── Write JSON files ─────────────────────────────────────────
writeFileSync(OUTPUT_USERS, JSON.stringify(userObjects, null, 2));
console.log(`  📄 Written: ${OUTPUT_USERS}`);

writeFileSync(OUTPUT_RESULTS, JSON.stringify(resultObjects, null, 2));
console.log(`  📄 Written: ${OUTPUT_RESULTS}`);

console.log("\n🎉 Extraction complete! Now run: bun run seed");
