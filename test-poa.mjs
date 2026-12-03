import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parsePoa,alignRows,overlay,assertWorkbookSize,keyOf} from './poa-core.mjs';
// Invoke with paths to the pinned reader and private baseline fixtures; none are published.
const X=await import(process.argv[2]);
const original=X.read(fs.readFileSync(process.argv[3]),{type:'buffer'}),base=JSON.parse(fs.readFileSync(process.argv[4]));
const reference=parsePoa(original,X,'dicembre.xlsx');
assert.equal(reference.rows.length,1166);assert.equal(reference.ignored,144);
assert.equal(alignRows(base,reference.rows,reference.rows).length,1166);
function monthWorkbook(name,year,limit){const wb=structuredClone(original);const ws=wb.Sheets.POA;ws.A3.v=`Mese: ${name} Anno: ${year}`;ws.C4.v=`${name} ${year}`;for(const addr of Object.keys(ws)){if(addr[0]==='!')continue;const p=X.utils.decode_cell(addr);if(p.r>4&&p.c>=2&&p.c<=32&&p.c-1>limit)delete ws[addr];}return wb;}
const jan=monthWorkbook('gennaio',2027,31),feb=monthWorkbook('febbraio',2027,28);
const jp=parsePoa(jan,X,'gennaio.xlsx'),fp=parsePoa(feb,X,'febbraio.xlsx');
assert.deepEqual(jp.months,['2027-01']);assert.deepEqual(fp.months,['2027-02']);assert(fp.rows.every(r=>r.days.every(d=>d<=28)));
// Row reordering does not change matching; matching uses site/area/service/task, not Excel row numbers.
jp.rows.forEach(r=>r.row+=3);const aligned=alignRows(base,reference.rows,jp.rows).map(r=>({...r,filename:'gennaio.xlsx',fileId:'test'}));
aligned[0].freq='M';aligned[0].days=[15];
const selected=overlay(base,aligned,'2027-01'),matched=selected.plan.find(r=>keyOf(r)===aligned[0].key);
assert.equal(matched.freq,'M');assert.equal(matched.days,'15');assert(matched.source.includes('gennaio.xlsx'));
assert.equal(base.plan.find(r=>keyOf(r)===aligned[0].key).freq,'S/2');
assert(selected.plan.some(r=>r.days==='Non presente nel POA selezionato'));assert(!selected.plan.some(r=>r.source.includes(':AG')));
const invalid=structuredClone(feb);invalid.Sheets.POA.AE9={t:'s',v:'X'};assert.throws(()=>parsePoa(invalid,X,'bad.xlsx'),/Data non valida/);
const unrelated=structuredClone(original);unrelated.Sheets.POA.A3.v='Mese: gennaio Anno: 2027';unrelated.Sheets.POA.C4.v='';unrelated.Sheets.POA.A6.v='GUFL999999_011 Edificio';assert.throws(()=>alignRows(base,reference.rows,parsePoa(unrelated,X,'unknown.xlsx').rows),/non associata/);
const noMonth=structuredClone(original);noMonth.Sheets.POA.A3.v='';noMonth.Sheets.POA.C4.v='';assert.throws(()=>parsePoa(noMonth,X,'missing.xlsx'),/Mese e anno/);
assert.throws(()=>assertWorkbookSize(new Uint8Array(10*1024*1024+1)),/10 MB/);
console.log('PASS: baseline 1166 rows, January/February, exact associations, changed frequencies, missing activities, source references, date/format/size rejection.');
