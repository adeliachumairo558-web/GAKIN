// Script to read the structure of the wilayah Excel files
import XLSX from 'xlsx';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const files = ['m_setup_prop.xlsx', 'm_setup_kab.xlsx', 'm_setup_kec.xlsx', 'm_setup_kel.xlsx'];

for (const file of files) {
  const wb = XLSX.readFile(path.join(__dirname, file));
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(sheet);
  
  console.log(`\n=== ${file} ===`);
  console.log(`Sheet name: ${wb.SheetNames[0]}`);
  console.log(`Total rows: ${data.length}`);
  console.log(`Columns: ${Object.keys(data[0] || {}).join(', ')}`);
  console.log(`First 3 rows:`);
  data.slice(0, 3).forEach((row, i) => console.log(`  [${i}]`, JSON.stringify(row)));
}
