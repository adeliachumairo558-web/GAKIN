// ═══════════════════════════════════════════════════════════════
//  Convert Wilayah Excel → TypeScript
//  Menghasilkan file wilayahData.ts yang berisi data hierarki
// ═══════════════════════════════════════════════════════════════
import XLSX from 'xlsx';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function titleCase(str) {
  return str
    .toLowerCase()
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function readSheet(filename) {
  const wb = XLSX.readFile(path.join(__dirname, filename));
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
}

console.log('Reading Excel files...');
const propRows = readSheet('m_setup_prop.xlsx');
const kabRows  = readSheet('m_setup_kab.xlsx');
const kecRows  = readSheet('m_setup_kec.xlsx');
const kelRows  = readSheet('m_setup_kel.xlsx');

console.log(`  Provinsi:   ${propRows.length}`);
console.log(`  Kab/Kota:   ${kabRows.length}`);
console.log(`  Kecamatan:  ${kecRows.length}`);
console.log(`  Kelurahan:  ${kelRows.length}`);

// ── Build name lookup maps (compound keys since IDs are per-parent) ──
// propId -> propName
const propName = {};
for (const r of propRows) {
  propName[r.id_m_setup_prop] = titleCase(r.nm_prop);
}

// (kabId, propId) -> kabName
const kabName = {};
for (const r of kabRows) {
  const key = `${r.id_m_setup_kab}_${r.id_m_setup_prop}`;
  kabName[key] = titleCase(r.nm_kab);
}

// (kecId, kabId, propId) -> kecName
const kecName = {};
for (const r of kecRows) {
  const key = `${r.id_m_setup_kec}_${r.id_m_setup_kab}_${r.id_m_setup_prop}`;
  kecName[key] = titleCase(r.nm_kec);
}

// ── Build hierarchical data ─────────────────────────────────────
// provinsi -> kota[] 
const kotaByProv = {};
// kota|provinsi -> kecamatan[]
const kecByKota = {};
// kecamatan|kota|provinsi -> kelurahan[]
const kelByKec = {};

// Init provinsi
const provinsiList = [...new Set(propRows.map(r => propName[r.id_m_setup_prop]))].sort();
for (const p of provinsiList) {
  kotaByProv[p] = [];
}

// Fill kota
for (const r of kabRows) {
  const pName = propName[r.id_m_setup_prop];
  const kName = titleCase(r.nm_kab);
  if (pName && !kotaByProv[pName].includes(kName)) {
    kotaByProv[pName].push(kName);
  }
}
// Sort kota
for (const p of Object.keys(kotaByProv)) {
  kotaByProv[p].sort();
}

// Fill kecamatan
for (const r of kecRows) {
  const pName = propName[r.id_m_setup_prop];
  const kabKey = `${r.id_m_setup_kab}_${r.id_m_setup_prop}`;
  const kName = kabName[kabKey];
  const cName = titleCase(r.nm_kec);
  if (pName && kName) {
    const compoundKey = `${kName}|${pName}`;
    if (!kecByKota[compoundKey]) kecByKota[compoundKey] = [];
    if (!kecByKota[compoundKey].includes(cName)) {
      kecByKota[compoundKey].push(cName);
    }
  }
}
// Sort kecamatan
for (const k of Object.keys(kecByKota)) {
  kecByKota[k].sort();
}

// Fill kelurahan
for (const r of kelRows) {
  const pName = propName[r.id_m_setup_prop];
  const kabKey = `${r.id_m_setup_kab}_${r.id_m_setup_prop}`;
  const kName = kabName[kabKey];
  const kecKey = `${r.id_m_setup_kec}_${r.id_m_setup_kab}_${r.id_m_setup_prop}`;
  const cName = kecName[kecKey];
  const lName = titleCase(r.nm_kel);
  
  if (pName && kName && cName) {
    const compoundKey = `${cName}|${kName}|${pName}`;
    if (!kelByKec[compoundKey]) kelByKec[compoundKey] = [];
    if (!kelByKec[compoundKey].includes(lName)) {
      kelByKec[compoundKey].push(lName);
    }
  }
}
// Sort kelurahan
for (const k of Object.keys(kelByKec)) {
  kelByKec[k].sort();
}

// ── Generate TypeScript ─────────────────────────────────────────
console.log('\nGenerating TypeScript...');

let ts = `// ═══════════════════════════════════════════════════════════════
//  DATA WILAYAH INDONESIA
//  Auto-generated from Excel database
//  Provinsi → Kota/Kab → Kecamatan → Kelurahan/Desa
//
//  Generated: ${new Date().toISOString()}
// ═══════════════════════════════════════════════════════════════

`;

// PROVINSI
ts += `export const PROVINSI_LIST: string[] = ${JSON.stringify(provinsiList)};\n\n`;

// KOTA by Provinsi  
ts += `export const KOTA_BY_PROVINSI: Record<string, string[]> = ${JSON.stringify(kotaByProv)};\n\n`;

// KECAMATAN by Kota (compound key: "Kota|Provinsi")
ts += `export const KECAMATAN_BY_KOTA: Record<string, string[]> = ${JSON.stringify(kecByKota)};\n\n`;

// KELURAHAN by Kecamatan (compound key: "Kecamatan|Kota|Provinsi")
ts += `export const KELURAHAN_BY_KECAMATAN: Record<string, string[]> = ${JSON.stringify(kelByKec)};\n\n`;

// Helper functions
ts += `// ── Helper Functions ─────────────────────────────────────────────
export function getProvinsiList(): string[] {
  return PROVINSI_LIST;
}

export function getKotaByProvinsi(provinsi: string): string[] {
  return KOTA_BY_PROVINSI[provinsi] || [];
}

export function getKecamatanByKota(kota: string, provinsi: string): string[] {
  return KECAMATAN_BY_KOTA[\`\${kota}|\${provinsi}\`] || [];
}

export function getKelurahanByKecamatan(kecamatan: string, kota: string, provinsi: string): string[] {
  return KELURAHAN_BY_KECAMATAN[\`\${kecamatan}|\${kota}|\${provinsi}\`] || [];
}
`;

const outPath = path.join(__dirname, 'wilayahData.ts');
fs.writeFileSync(outPath, ts, 'utf-8');

const sizeKB = (fs.statSync(outPath).size / 1024).toFixed(1);
const totalKota = Object.values(kotaByProv).reduce((s, arr) => s + arr.length, 0);
const totalKec = Object.values(kecByKota).reduce((s, arr) => s + arr.length, 0);
const totalKel = Object.values(kelByKec).reduce((s, arr) => s + arr.length, 0);

console.log(`\n✅ Generated: wilayahData.ts (${sizeKB} KB)`);
console.log(`   ${provinsiList.length} provinsi`);
console.log(`   ${totalKota} kota/kab`);
console.log(`   ${totalKec} kecamatan`);
console.log(`   ${totalKel} kelurahan`);
