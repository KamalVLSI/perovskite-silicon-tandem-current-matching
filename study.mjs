import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { findCurrentMatch, integrateUntil, parseReferenceSpectrum, subcellCurrents } from './tandem.mjs';

const reference = 'https://raw.githubusercontent.com/pvlib/pvlib-python/79f012c79814189fce371845929c28b3c247ff28/pvlib/data/ASTMG173.csv';
const expectedHash = '91964ac23c0ec82dbbda4a7f160a5f5faf551dfe18ffae7e2446d74b57ee7859';
let csv;
if (process.argv[2]) {
    csv = await readFile(process.argv[2]);
} else {
    const response = await fetch(reference);
    if (!response.ok) throw new Error(`Reference download failed: HTTP ${response.status}`);
    csv = Buffer.from(await response.arrayBuffer());
}
if (createHash('sha256').update(csv).digest('hex') !== expectedHash) {
    throw new Error('AM1.5G reference checksum did not match');
}

const standard = parseReferenceSpectrum(csv.toString('utf8'));
const dimmedBlue = standard.map(({ nm, irradiance }) => ({
    nm, irradiance: nm < 650 ? 0.85 * irradiance : irradiance,
}));
const scenarios = [
    { name: 'AM1.5G ideal', spectrum: standard, absorptance: 1 },
    { name: 'AM1.5G 90% absorption', spectrum: standard, absorptance: 0.9 },
    { name: 'Reduced blue 90% absorption', spectrum: dimmedBlue, absorptance: 0.9 },
];
const fixedGap = findCurrentMatch(standard, 0.9).gap;
const rows = [];
const summaries = [];
const precision = value => value.toFixed(6);

for (const { name, spectrum, absorptance } of scenarios) {
    const match = findCurrentMatch(spectrum, absorptance);
    const fixed = subcellCurrents(spectrum, fixedGap, absorptance);
    const irradiance = integrateUntil(spectrum, Infinity, point => point.irradiance);
    summaries.push([name, irradiance, match.gap, match.series, fixedGap, fixed.top, fixed.silicon, fixed.series]);
    for (let step = 145; step <= 205; step++) {
        const gap = step / 100;
        const { top, silicon, series } = subcellCurrents(spectrum, gap, absorptance);
        rows.push([name, gap, top, silicon, series]);
    }
    console.log(JSON.stringify({ name, irradiance, match, fixed }));
}

const output = new URL('results/', import.meta.url);
await mkdir(output, { recursive: true });
for (const [file, header, samples] of [
    ['bandgap-sweep.csv', 'scenario,top_gap_ev,top_ma_cm2,silicon_ma_cm2,series_ma_cm2', rows],
    ['current-match.csv', 'scenario,irradiance_w_m2,matched_gap_ev,matched_series_ma_cm2,fixed_gap_ev,fixed_top_ma_cm2,fixed_silicon_ma_cm2,fixed_series_ma_cm2', summaries],
]) {
    const lines = samples.map(([name, ...values]) => [name, ...values.map(precision)].join(','));
    await writeFile(new URL(file, output), [header, ...lines].join('\n') + '\n');
}
