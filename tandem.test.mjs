import assert from 'node:assert/strict';
import test from 'node:test';
import { findCurrentMatch, idealCurrent, integrateUntil, parseReferenceSpectrum, siliconGap, subcellCurrents } from './tandem.mjs';

const flat = Array.from({ length: 200 }, (_, index) => ({ nm: 200 + 5 * index, irradiance: 1 }));

test('parser selects global irradiance and validates wavelength order', () => {
    assert.deepEqual(parseReferenceSpectrum('reference\nwavelength,extraterrestrial,global,direct\n300,1,2,4\n400,3,5,6'),
        [{ nm: 300, irradiance: 2 }, { nm: 400, irradiance: 5 }]);
    assert.throws(() => parseReferenceSpectrum('wavelength,global\n300,1\n300,2'));
});

test('trapezoidal integration handles a cutoff within a wavelength segment', () => {
    const ramp = [{ nm: 10, irradiance: 0 }, { nm: 20, irradiance: 10 }];
    assert.equal(integrateUntil(ramp, 16, point => point.irradiance), 18);
    assert.equal(integrateUntil(ramp, 9, point => point.irradiance), 0);
});

test('photon current agrees with a flat-irradiance analytic integral', () => {
    const electronVoltnm = 1239.8419843320026;
    const cutoff = electronVoltnm / 1.7;
    const expected = 0.1 * (cutoff ** 2 - 200 ** 2) / (2 * electronVoltnm);
    assert.ok(Math.abs(idealCurrent(flat, 1.7) - expected) < 1e-10);
});

test('photon current is conserved between top absorption and transmitted silicon light', () => {
    const { top, silicon, series } = subcellCurrents(flat, 1.7, 0.9);
    assert.ok(Math.abs(top + silicon - idealCurrent(flat, siliconGap)) < 1e-12);
    assert.equal(series, Math.min(top, silicon));
    assert.equal(subcellCurrents(flat, 1.7, 0).top, 0);
});

test('current-matching root has equal subcell currents and maximizes their minimum locally', () => {
    const match = findCurrentMatch(flat, 0.9);
    assert.ok(Math.abs(match.mismatch) < 1e-9);
    assert.ok(match.series > subcellCurrents(flat, match.gap - 0.02, 0.9).series);
    assert.ok(match.series > subcellCurrents(flat, match.gap + 0.02, 0.9).series);
    assert.throws(() => findCurrentMatch(flat, 0.01));
});
