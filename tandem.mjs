const planck = 6.62607015e-34;
const lightSpeed = 299792458;
const charge = 1.602176634e-19;
const hcEvNm = planck * lightSpeed * 1e9 / charge;

export const siliconGap = 1.12;

export function parseReferenceSpectrum(csv) {
    const lines = csv.trim().split(/\r?\n/);
    const header = lines.findIndex(line => line.startsWith('wavelength,'));
    if (header < 0) throw new Error('Missing wavelength header');
    const global = lines[header].split(',').indexOf('global');
    if (global < 0) throw new Error('Missing AM1.5G global irradiance column');
    const points = lines.slice(header + 1).map(line => {
        const values = line.split(',');
        return { nm: Number(values[0]), irradiance: Number(values[global]) };
    });
    if (points.length < 2 || points.some(({ nm, irradiance }, index) => (
        !Number.isFinite(nm) || nm <= 0 || !Number.isFinite(irradiance) || irradiance < 0 ||
        (index > 0 && nm <= points[index - 1].nm)
    ))) throw new Error('Malformed spectrum');
    return points;
}

export function integrateUntil(points, limit, valueOf) {
    let area = 0;
    for (let index = 1; index < points.length; index++) {
        const left = points[index - 1];
        const right = points[index];
        if (limit <= left.nm) break;
        const upper = Math.min(right.nm, limit);
        const a = valueOf(left);
        const b = valueOf(right);
        const endValue = a + (b - a) * (upper - left.nm) / (right.nm - left.nm);
        area += (a + endValue) * (upper - left.nm) / 2;
    }
    return area;
}

export function idealCurrent(points, gap) {
    // q times photon flux, with A/m² converted to mA/cm².
    return integrateUntil(points, hcEvNm / gap,
        ({ nm, irradiance }) => charge * irradiance * (nm * 1e-9) / (planck * lightSpeed) * 0.1);
}

export function subcellCurrents(points, topGap, topAbsorptance) {
    if (topGap < siliconGap || topAbsorptance < 0 || topAbsorptance > 1) {
        throw new RangeError('Expected top gap ≥ silicon gap and absorptance in [0, 1]');
    }
    const top = topAbsorptance * idealCurrent(points, topGap);
    const silicon = idealCurrent(points, siliconGap) - top;
    return { top, silicon, series: Math.min(top, silicon), mismatch: top - silicon };
}

export function findCurrentMatch(points, topAbsorptance, lowerGap = 1.45, upperGap = 2.05) {
    if (subcellCurrents(points, lowerGap, topAbsorptance).mismatch < 0 ||
        subcellCurrents(points, upperGap, topAbsorptance).mismatch > 0) {
        throw new RangeError('Bandgap interval does not bracket current matching');
    }
    for (let step = 0; step < 40; step++) {
        const middle = (lowerGap + upperGap) / 2;
        if (subcellCurrents(points, middle, topAbsorptance).mismatch > 0) lowerGap = middle;
        else upperGap = middle;
    }
    const gap = (lowerGap + upperGap) / 2;
    return { gap, ...subcellCurrents(points, gap, topAbsorptance) };
}
