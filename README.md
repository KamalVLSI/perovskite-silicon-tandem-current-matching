# Perovskite–Silicon Tandem Current Matching

A photovoltaic device model that computes how a **two-terminal perovskite–silicon tandem** splits incoming photons between its two subcells. It sweeps the perovskite bandgap and finds the value that matches subcell currents. Wafer-scale measurement studies emphasize spectral response because a series tandem is sensitive to which subcell limits the current. [Wafer-scale tandem benchmarking study](https://www.sciencedirect.com/science/article/pii/S2542435126004344)

![Perovskite, silicon, and series-limited current versus bandgap under two spectra](results/current-matching.svg)

## Simulation results

| Scenario | Matched top gap | Matched current | Series-limited current at fixed 1.642 eV |
| --- | ---: | ---: | ---: |
| AM1.5G, ideal absorption above the top gap | 1.720 eV | 21.91 mA/cm² | 19.47 mA/cm² |
| AM1.5G, 90% absorption above the top gap | 1.642 eV | 21.91 mA/cm² | 21.91 mA/cm² |
| Reduced short-wavelength light, 90% top absorption | 1.600 eV | 20.65 mA/cm² | 19.65 mA/cm² |

At the fixed 1.642 eV design point, the reduced short-wavelength scenario yields **19.65 mA/cm²** in the top cell and **21.65 mA/cm²** in silicon. The perovskite subcell limits the current. The equal matched currents in the first two rows follow from ideal photon collection and a lossless split. Changing top absorptance changes which bandgap reaches the equal split.

## Model

- Integrate the ASTM G173 global tilted **AM1.5G** spectrum. The downloaded wavelength table integrates to **1,000.37 W/m²**. Convert spectral irradiance to photon flux using photon energy `hc / wavelength`, and integrate up to each bandgap cutoff using trapezoids with an interpolated endpoint.
- Use a 1.12 eV silicon gap. Above the perovskite gap, the top cell absorbs either 100% or 90% of the photons. All remaining photons above the silicon gap are available to the bottom cell. Each absorbed photon contributes one electron in this model.
- Use the minimum of the two subcell currents as the series-current proxy. The synthetic spectrum scales the tabulated irradiance below 650 nm by 0.85 and keeps the other wavelengths unchanged. This isolates a spectral sensitivity case. The model reports current density. Device efficiency additionally depends on voltage, fill factor, recombination, and real device optical losses.

The dataset is downloaded from a pinned pvlib revision and checked against its SHA‑256 digest before use. The independent simulation and documentation were prepared with AI assistance. [Reference spectrum documentation](https://pvlib-python.readthedocs.io/en/stable/reference/generated/pvlib.spectrum.get_reference_spectra.html) · [Pinned spectrum file](https://github.com/pvlib/pvlib-python/blob/79f012c79814189fce371845929c28b3c247ff28/pvlib/data/ASTMG173.csv)

## Reproduce

```sh
node --test tandem.test.mjs
node study.mjs
npx --yes --package=vega-lite@6.5.0 -- vl2svg plot.vl.json results/current-matching.svg
```

The study uses Node.js with built-in `fetch`. For an offline run, pass a path to the pinned CSV as `node study.mjs path/to/ASTMG173.csv`. All five tests passed, including analytic photon integration, current conservation, cutoff interpolation, and current matching. The [bandgap sweep](results/bandgap-sweep.csv) and [matching summary](results/current-match.csv) contain the simulation outputs.
