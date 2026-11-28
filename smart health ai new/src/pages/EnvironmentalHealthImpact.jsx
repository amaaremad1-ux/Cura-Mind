/**
 * EnvironmentalHealthImpact (`/eco-health`) — converts ambient exposures into
 * US-EPA-style AQI values, WHO-2021 guideline exceedances, concentration–
 * response attributable fractions, and a personal effective dose after
 * behavioural modification.
 *
 * Clinical honesty notes baked into the page:
 *  - EPA AQI breakpoints are transcribed piecewise-linear tables; the page
 *    states they must be verified against the current EPA technical document.
 *  - Concentration–response functions come from cohort and time-series meta-
 *    analyses with residual co-pollutant confounding; attributable fractions
 *    assume causality and a valid baseline mortality rate, both stated.
 *  - For PM2.5 there is no demonstrated safe threshold, so the linear
 *    no-threshold extrapolation below the AQG is an assumption, labelled as one.
 *  - City values are illustrative annual means for teaching, not live data.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);

/* ------------------------------------------------------------- AQI machinery */

const AQI_BANDS = [[0, 50], [51, 100], [101, 150], [151, 200], [201, 300], [301, 500]];

/**
 * EPA piecewise-linear breakpoint tables.
 *
 * PM2.5 uses the table revised in the 2024 PM NAAQS reconsideration (effective
 * 6 May 2024), which lowered the 24-h breakpoints alongside the annual standard
 * (12.0 → 9.0 µg/m³). Using the pre-2024 table understates the AQI of every
 * polluted city by 5–15 index points, which changes the band — and therefore
 * the public-health message — for concentrations between 55 and 125 µg/m³.
 */
const BREAKPOINTS = {
  pm25: { unit: 'µg/m³ (24 h)', table: [[0, 9.0], [9.1, 35.4], [35.5, 55.4], [55.5, 125.4], [125.5, 225.4], [225.5, 325.4]] },
  pm10: { unit: 'µg/m³ (24 h)', table: [[0, 54], [55, 154], [155, 254], [255, 354], [355, 424], [425, 604]] },
  o3: { unit: 'ppb (8 h)', table: [[0, 54], [55, 70], [71, 85], [86, 105], [106, 200], [201, 404]] },
  no2: { unit: 'ppb (1 h)', table: [[0, 53], [54, 100], [101, 360], [361, 649], [650, 1249], [1250, 2049]] },
  so2: { unit: 'ppb (1 h)', table: [[0, 35], [36, 75], [76, 185], [186, 304], [305, 604], [605, 1004]] },
  co: { unit: 'ppm (8 h)', table: [[0, 4.4], [4.5, 9.4], [9.5, 12.4], [12.5, 15.4], [15.5, 30.4], [30.5, 50.4]] },
};

function aqiFor(key, conc) {
  const table = BREAKPOINTS[key].table;
  const idx = table.reduce((a, row, i) => (conc >= row[0] ? i : a), 0);
  const [cLow, cHigh] = table[idx];
  const [iLow, iHigh] = AQI_BANDS[Math.min(idx, AQI_BANDS.length - 1)];
  const span = cHigh - cLow;
  return span > 0 ? Math.round(((iHigh - iLow) / span) * (Math.min(conc, cHigh) - cLow) + iLow) : iLow;
}

const aqiBandLabel = (aqi) => (aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : aqi <= 150 ? 'Unhealthy for sensitive groups' : aqi <= 200 ? 'Unhealthy' : aqi <= 300 ? 'Very unhealthy' : 'Hazardous');
const aqiTone = (aqi) => (aqi <= 50 ? 'ok' : aqi <= 100 ? 'info' : aqi <= 150 ? 'warn' : 'crit');

/* ------------------------------------------------------------- WHO AQG 2021 */

const WHO_AQG = {
  pm25: { aqg: 15, label: 'PM2.5 24 h', aqgAnnual: 5 },
  pm10: { aqg: 45, label: 'PM10 24 h', aqgAnnual: 15 },
  o3: { aqg: 100, label: 'O3 peak-season 8 h', aqgAnnual: 100 },
  no2: { aqg: 25, label: 'NO2 24 h', aqgAnnual: 10 },
  so2: { aqg: 40, label: 'SO2 24 h', aqgAnnual: 40 },
  co: { aqg: 4, label: 'CO 24 h (mg/m³ ≈ ppm)', aqgAnnual: 4 },
};

/* ------------------------------------------------------------- CRFs */

const CRFS = [
  { key: 'pm25lt', pollutant: 'PM2.5, long-term', outcome: 'All-cause mortality', rr: 1.06, per: 10, unit: 'µg/m³', source: 'Hoek 2013 meta-analysis of cohort studies', grade: 'High (consistent cohorts)' },
  { key: 'pm25cp', pollutant: 'PM2.5, long-term', outcome: 'Cardiopulmonary mortality', rr: 1.11, per: 10, unit: 'µg/m³', source: 'Cohort meta-analyses (ACS, ESCAPE)', grade: 'High' },
  { key: 'pm25st', pollutant: 'PM2.5, short-term', outcome: 'Daily all-cause mortality', rr: 1.007, per: 10, unit: 'µg/m³', source: 'Time-series meta-analyses', grade: 'High' },
  { key: 'no2lt', pollutant: 'NO2, long-term', outcome: 'All-cause mortality', rr: 1.02, per: 10, unit: 'µg/m³', source: 'WHO 2021 systematic review', grade: 'Moderate (co-pollutant confounding)' },
  { key: 'o3st', pollutant: 'O3, short-term', outcome: 'Daily all-cause mortality', rr: 1.003, per: 10, unit: 'µg/m³', source: 'Time-series meta-analyses', grade: 'Moderate' },
  { key: 'radon', pollutant: 'Radon, indoor', outcome: 'Lung cancer', rr: 1.12, per: 100, unit: 'Bq/m³', source: 'Pooled residential case-control studies', grade: 'High' },
  { key: 'noise', pollutant: 'Road-traffic noise Lden', outcome: 'Ischaemic heart disease', rr: 1.05, per: 10, unit: 'dB', source: 'WHO environmental noise guidelines', grade: 'Moderate' },
];

/* ------------------------------------------------------------- cities */

/**
 * City presets. `pm25a` is the ANNUAL mean (what long-term cohort studies and
 * the WHO annual AQG of 5 µg/m³ refer to); `pm25` is a representative polluted
 * 24-h day (what the EPA 24-h AQI table refers to). Keeping them separate is
 * not pedantry: applying a long-term concentration–response function to a 24-h
 * concentration inflates the attributable burden several-fold, and applying the
 * annual mean to the 24-h AQI table understates the index. Values are
 * illustrative teaching approximations of published urban monitoring, not live
 * feeds, and each city's true distribution is far wider than a single number.
 */
const CITIES = [
  { key: 'delhi', name: 'Delhi', pm25: 168, pm25a: 92, pm10: 190, o3: 42, no2: 44, so2: 8, co: 1.4 },
  { key: 'lahore', name: 'Lahore', pm25: 160, pm25a: 88, pm10: 175, o3: 40, no2: 40, so2: 9, co: 1.3 },
  { key: 'dhaka', name: 'Dhaka', pm25: 140, pm25a: 78, pm10: 150, o3: 38, no2: 36, so2: 7, co: 1.2 },
  { key: 'cairo', name: 'Cairo', pm25: 120, pm25a: 67, pm10: 135, o3: 45, no2: 34, so2: 6, co: 1.1 },
  { key: 'beijing', name: 'Beijing', pm25: 62, pm25a: 35, pm10: 70, o3: 55, no2: 22, so2: 4, co: 0.9 },
  { key: 'jakarta', name: 'Jakarta', pm25: 70, pm25a: 39, pm10: 75, o3: 40, no2: 24, so2: 5, co: 1.0 },
  { key: 'warsaw', name: 'Warsaw', pm25: 42, pm25a: 24, pm10: 40, o3: 35, no2: 18, so2: 4, co: 0.6 },
  { key: 'mexico', name: 'Mexico City', pm25: 38, pm25a: 21, pm10: 45, o3: 62, no2: 26, so2: 4, co: 0.8 },
  { key: 'london', name: 'London', pm25: 20, pm25a: 11, pm10: 17, o3: 30, no2: 24, so2: 2, co: 0.4 },
  { key: 'la', name: 'Los Angeles', pm25: 22, pm25a: 9, pm10: 22, o3: 58, no2: 16, so2: 1, co: 0.4 },
  { key: 'sydney', name: 'Sydney', pm25: 13, pm25a: 7, pm10: 14, o3: 26, no2: 10, so2: 1, co: 0.3 },
  { key: 'helsinki', name: 'Helsinki', pm25: 9, pm25a: 5, pm10: 11, o3: 24, no2: 9, so2: 1, co: 0.3 },
];

/* ------------------------------------------------------------- component */

export default function EnvironmentalHealthImpact() {
  const { isDoctor } = useRole();
  const [cityKey, setCityKey] = useState('delhi');
  const [pm25, setPm25] = useState(168);
  const [pm25a, setPm25a] = useState(92);
  const [pm10, setPm10] = useState(190);
  const [o3, setO3] = useState(42);
  const [no2, setNo2] = useState(44);
  const [so2, setSo2] = useState(8);
  const [co, setCo] = useState(1.4);
  const [baselineMort, setBaselineMort] = useState(800);
  const [outdoorFrac, setOutdoorFrac] = useState(20);
  const [mask, setMask] = useState(false);
  const [purifier, setPurifier] = useState(false);
  const [routeChange, setRouteChange] = useState(false);
  const [temp, setTemp] = useState(33);
  const [humidity, setHumidity] = useState(60);
  const [noise, setNoise] = useState(68);
  const [radon, setRadon] = useState(60);

  const loadCity = (key) => {
    const c = CITIES.reduce((a, x) => (x.key === key ? x : a), CITIES[0]);
    setCityKey(key);
    setPm25(c.pm25); setPm25a(c.pm25a); setPm10(c.pm10); setO3(c.o3); setNo2(c.no2); setSo2(c.so2); setCo(c.co);
  };

  const aqis = useMemo(() => ({
    pm25: aqiFor('pm25', pm25),
    pm10: aqiFor('pm10', pm10),
    o3: aqiFor('o3', o3),
    no2: aqiFor('no2', no2),
    so2: aqiFor('so2', so2),
    co: aqiFor('co', co),
  }), [pm25, pm10, o3, no2, so2, co]);

  const overall = useMemo(() => {
    const entries = Object.entries(aqis);
    return entries.reduce((a, [k, v]) => (v > a.v ? { k, v } : a), { k: 'pm25', v: 0 });
  }, [aqis]);

  /**
   * Attributable burden.
   *
   * The exposure metric MUST match the concentration–response function. The
   * long-term cohort slope (RR 1.06 per 10 µg/m³, Hoek 2013) is an ANNUAL-mean
   * effect, so it is applied here to the annual mean above the WHO annual AQG
   * of 5 µg/m³ — not to a 24-h concentration, which would inflate the burden
   * several-fold by treating one bad day as a year of exposure.
   *
   * Two shapes are computed and reported as a bracket rather than one number:
   *  - log-linear: RR = 1.06^(Δ/10), the published slope held constant. Above
   *    ~40 µg/m³ this is an upper bound, because every integrated exposure–
   *    response curve (including the GBD MR-BRT) flattens at high dose.
   *  - saturating: RR = exp(β·Δ^γ), β = ln(1.06)/10 so the low-dose slope is
   *    identical, γ = 0.75 to make the curve bend over at high dose. γ is an
   *    assumption of this page chosen to reproduce the qualitative GBD shape;
   *    it is not a fitted published parameter and is labelled as an assumption
   *    wherever the number appears.
   */
  const attributable = useMemo(() => {
    const crf = CRFS[0];
    const excess = Math.max(pm25a - WHO_AQG.pm25.aqgAnnual, 0);
    const beta = Math.log(crf.rr) / crf.per;
    const gamma = 0.75;
    const rr = crf.rr ** (excess / crf.per);
    const af = rr > 0 ? (rr - 1) / rr : 0;
    const rrSat = excess > 0 ? Math.exp(beta * excess ** gamma) : 1;
    const afSat = (rrSat - 1) / rrSat;
    return {
      excess, beta, gamma,
      rr, af, deaths: af * baselineMort,
      rrSat, afSat, deathsSat: afSat * baselineMort,
    };
  }, [pm25a, baselineMort]);

  const personal = useMemo(() => {
    const outdoor = outdoorFrac / 100;
    const indoorBase = pm25 * 0.6; // indoor/outdoor ratio without filtration
    const indoor = purifier ? indoorBase * 0.4 : indoorBase;
    const outdoorEff = (mask ? pm25 * 0.05 : pm25) * (routeChange ? 0.8 : 1);
    const dose = outdoor * outdoorEff + (1 - outdoor) * indoor;
    return { dose, outdoorEff, indoor, reduction: pm25 > 0 ? (1 - dose / pm25) * 100 : 0 };
  }, [pm25, outdoorFrac, mask, purifier, routeChange]);

  const heat = useMemo(() => {
    const band = temp >= 40 && humidity >= 50 ? { label: 'Extreme danger — heat stroke likely with exposure', tone: 'crit' }
      : temp >= 40 ? { label: 'Danger — sunstroke probable with prolonged exposure', tone: 'crit' }
        : temp >= 32 && humidity >= 60 ? { label: 'Extreme caution — heat cramps and exhaustion likely', tone: 'warn' }
          : temp >= 32 ? { label: 'Caution — fatigue possible with prolonged activity', tone: 'warn' }
            : temp >= 27 ? { label: 'Elevated — hydrate, shade rest breaks', tone: 'info' }
              : { label: 'No heat stress', tone: 'ok' };
    return band;
  }, [temp, humidity]);

  const cold = useMemo(() => {
    const mmt = 22; // minimum-mortality temperature proxy
    const below = Math.max(mmt - temp, 0);
    const rr = 1.006 ** below;
    return { below, rr };
  }, [temp]);

  const noiseRr = 1.05 ** (Math.max(noise - 55, 0) / 10);
  const radonRr = 1.12 ** (radon / 100);

  return (
    <PageShell
      kicker="Environmental medicine"
      title="Environmental Health Impact"
      doctorLead="Six criteria pollutants scored through EPA piecewise-linear AQI tables, exceedance ratios against WHO-2021 guidelines, concentration–response attributable fractions with their confounding caveats, and a personal effective dose after mask, filtration and route modification."
      patientLead="Air, heat, noise and radon each add measurable risk on top of everything else. This page turns the numbers for a city into a single air-quality index, shows how many deaths per 100,000 people that adds, and what masks, filters and route changes actually remove."
      guidance="Attributable-fraction arithmetic assumes the cohort associations are causal and that the baseline death rate is right — both are stated assumptions, not proven facts for any single city."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">AQI by pollutant</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">attributable burden</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">personal dose</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Overall AQI"
          value={overall.v}
          ci={aqiBandLabel(overall.v)}
          doctorNote={`driving pollutant: ${overall.k.toUpperCase()}`}
          patientNote={overall.v <= 100 ? 'Air is broadly acceptable' : 'Air is harmful today'}
          tone={aqiTone(overall.v)}
        />
        <StatCard
          label="PM2.5 vs WHO AQGs"
          value={`${f1(pm25a / WHO_AQG.pm25.aqgAnnual)}×`}
          ci={`annual ${pm25a} vs AQG 5 µg/m³`}
          doctorNote={`24-h ${pm25} µg/m³ = ${f1(pm25 / WHO_AQG.pm25.aqg)}× the 24-h AQG of 15 · ${f1(attributable.excess)} µg/m³ of annual excess drives the burden`}
          patientNote={pm25a > 5 ? 'Year-round air is above the level WHO calls safe' : 'Year-round air is within the safe level'}
          tone={pm25a / WHO_AQG.pm25.aqgAnnual > 8 ? 'crit' : pm25a > WHO_AQG.pm25.aqgAnnual ? 'warn' : 'ok'}
        />
        <StatCard
          label="Attributable deaths"
          value={`${f1(attributable.deathsSat)}–${f1(attributable.deaths)}`}
          unit="per 100,000 / yr"
          ci={`AF ${(attributable.afSat * 100).toFixed(1)}–${(attributable.af * 100).toFixed(1)} %`}
          doctorNote={`saturating RR ${f3(attributable.rrSat)} → log-linear RR ${f3(attributable.rr)} · baseline mortality ${baselineMort}/100,000`}
          patientNote="Deaths added each year by breathing air above the safe level"
          tone={attributable.deaths > 100 ? 'crit' : attributable.deaths > 30 ? 'warn' : 'ok'}
        />
        <StatCard
          label="Personal effective PM2.5"
          value={f1(personal.dose)}
          unit="µg/m³"
          ci={`${f1(personal.reduction)} % below ambient`}
          doctorNote={`outdoor ${f1(personal.outdoorEff)} · indoor ${f1(personal.indoor)} · ${outdoorFrac} % of time outside`}
          patientNote="What your lungs actually meet in a day"
          tone={personal.dose > 35 ? 'crit' : personal.dose > 15 ? 'warn' : 'ok'}
        />
      </Grid>

      <SectionCard
        title="City presets — illustrative teaching values"
        subtitle="Annual mean and a representative polluted 24-h day for each city; not live monitoring data"
      >
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {CITIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => loadCity(c.key)}
              className={`rounded-lg border p-2 text-left transition ${cityKey === c.key ? 'border-cyan-400/60 bg-cyan-400/10' : 'border-slate-700/60 bg-slate-900/50 hover:border-slate-500/60'}`}
            >
              <div className="text-[11px] text-slate-200">{c.name}</div>
              <div className="font-mono text-[10px] text-slate-500">annual {c.pm25a} · 24 h {c.pm25}</div>
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Criteria pollutants — AQI, WHO guideline and exceedance"
        subtitle="EPA piecewise-linear breakpoints (PM2.5 per the 2024 revised table); WHO 2021 air-quality guidelines"
        right={<StatusBadge level={aqiTone(overall.v)} doctor={`AQI ${overall.v} (${overall.k})`} patient={aqiBandLabel(overall.v)} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-[11px] text-slate-400">PM2.5 {pm25} µg/m³ (24 h)
              <input type="range" min="0" max="400" step="1" value={pm25} onChange={(e) => setPm25(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">PM10 {pm10} µg/m³ (24 h)
              <input type="range" min="0" max="600" step="1" value={pm10} onChange={(e) => setPm10(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">Ozone {o3} ppb (8 h)
              <input type="range" min="0" max="200" step="1" value={o3} onChange={(e) => setO3(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">NO2 {no2} ppb (1 h)
              <input type="range" min="0" max="500" step="1" value={no2} onChange={(e) => setNo2(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">SO2 {so2} ppb (1 h)
              <input type="range" min="0" max="300" step="1" value={so2} onChange={(e) => setSo2(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">CO {f1(co)} ppm (8 h)
              <input type="range" min="0" max="30" step="0.1" value={co} onChange={(e) => setCo(Number(e.target.value))} className="mt-1 w-full" />
            </label>
          </div>
          <DataTable
            caption="AQI by pollutant with guideline context"
            columns={[
              { key: 'p', label: 'Pollutant' },
              { key: 'c', label: 'Concentration', align: 'right' },
              { key: 'aqi', label: 'AQI', align: 'right' },
              { key: 'band', label: 'Band' },
              { key: 'aqg', label: '× WHO 24-h AQG', align: 'right' },
            ]}
            rows={[
              { key: 'pm25', p: 'PM2.5', c: `${pm25} µg/m³`, aqi: aqis.pm25, band: aqiBandLabel(aqis.pm25), aqg: `${f1(pm25 / WHO_AQG.pm25.aqg)}×` },
              { key: 'pm10', p: 'PM10', c: `${pm10} µg/m³`, aqi: aqis.pm10, band: aqiBandLabel(aqis.pm10), aqg: `${f1(pm10 / WHO_AQG.pm10.aqg)}×` },
              { key: 'o3', p: 'Ozone', c: `${o3} ppb`, aqi: aqis.o3, band: aqiBandLabel(aqis.o3), aqg: `${f1(o3 / WHO_AQG.o3.aqg)}×` },
              { key: 'no2', p: 'NO2', c: `${no2} ppb`, aqi: aqis.no2, band: aqiBandLabel(aqis.no2), aqg: `${f1(no2 / (WHO_AQG.no2.aqg * 1.91))}×` },
              { key: 'so2', p: 'SO2', c: `${so2} ppb`, aqi: aqis.so2, band: aqiBandLabel(aqis.so2), aqg: `${f1(so2 / (WHO_AQG.so2.aqg * 0.38))}×` },
              { key: 'co', p: 'CO', c: `${f1(co)} ppm`, aqi: aqis.co, band: aqiBandLabel(aqis.co), aqg: `${f1(co / WHO_AQG.co.aqg)}×` },
            ]}
          />
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          The AQI is a communication instrument, not a risk model: its bands are policy breakpoints, and the same AQI of 160 in
          PM2.5 and in ozone carries different biology. NO2 and SO2 guideline ratios convert ppb to µg/m³ at 25 °C
          (NO2 ×1.91, SO2 ×2.62 → ratio shown against the 24-h guideline).
        </p>
      </SectionCard>

      <SectionCard
        title="Concentration–response and attributable burden"
        subtitle="AF = (RR − 1) / RR applied to a stated baseline mortality rate, using the ANNUAL mean against the ANNUAL guideline"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-[11px] text-slate-400">Annual mean PM2.5 {pm25a} µg/m³ (annual WHO AQG 5)
              <input type="range" min="1" max="140" step="1" value={pm25a} onChange={(e) => setPm25a(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">Baseline crude mortality {baselineMort} per 100,000 / yr
              <input type="range" min="300" max="1600" step="10" value={baselineMort} onChange={(e) => setBaselineMort(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 text-[11px] leading-relaxed text-slate-300">
              <div>Excess annual PM2.5 above the WHO annual AQG: {pm25a} − {WHO_AQG.pm25.aqgAnnual} = {f1(attributable.excess)} µg/m³</div>
              <div className="mt-1">β = ln(1.06) / 10 = {f3(attributable.beta * 1000)}/1000 per µg/m³</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">Log-linear (upper bound)</div>
              <div>RR = 1.06^({f1(attributable.excess)} / 10) = {f3(attributable.rr)}</div>
              <div>AF = (RR − 1) / RR = {(attributable.af * 100).toFixed(1)} % → {f1(attributable.deaths)} deaths / 100,000 / yr</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">Saturating (γ = {attributable.gamma}, lower bound)</div>
              <div>RR = exp(β · {f1(attributable.excess)}^{attributable.gamma}) = exp(β · {f1(attributable.excess ** attributable.gamma)}) = {f3(attributable.rrSat)}</div>
              <div>AF = {(attributable.afSat * 100).toFixed(1)} % → {f1(attributable.deathsSat)} deaths / 100,000 / yr</div>
              <p className="mt-2 text-slate-500">
                At a city of 10 million the two shapes give ≈ {Math.round(attributable.deathsSat * 100).toLocaleString()} to ≈ {Math.round(attributable.deaths * 100).toLocaleString()} deaths
                per year. That spread is the honest answer: the published cohort slope is measured between roughly 10 and
                30 µg/m³, so extrapolating it unchanged to 90 µg/m³ over-states burden, while a saturating curve
                under-states it near the guideline where the real risk rises steeply.
              </p>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              A 24-h concentration of {pm25} µg/m³ is deliberately NOT used here. The short-term CRF
              (RR {f3(CRFS[2].rr)} per 10 µg/m³ for daily mortality) belongs to time-series analyses of day-to-day
              variation and answers a different question: how many people die on a bad day who would not have died that
              day. Long-term burden and short-term burden overlap and must never be added together.
            </p>
          </div>
          <DataTable
            caption="Published concentration–response functions used or shown here"
            columns={[
              { key: 'pollutant', label: 'Exposure' },
              { key: 'outcome', label: 'Outcome' },
              { key: 'rr', label: 'RR per unit', align: 'right' },
              { key: 'source', label: 'Source' },
              { key: 'grade', label: 'Evidence grade' },
            ]}
            rows={CRFS.map((c) => ({
              key: c.key,
              pollutant: c.pollutant,
              outcome: c.outcome,
              rr: `${f2(c.rr)} per ${c.per} ${c.unit}`,
              source: c.source,
              grade: c.grade,
            }))}
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Personal effective dose — what behaviour actually removes"
        subtitle="Indoor/outdoor time weighting with mask filtration, indoor filtration and route change"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-[11px] text-slate-400">Time outdoors {outdoorFrac} %
              <input type="range" min="0" max="100" step="5" value={outdoorFrac} onChange={(e) => setOutdoorFrac(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => setMask((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${mask ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>Fitted N95/FFP2 outdoors (≈ 95 % PM filtration)</button>
              <button type="button" onClick={() => setPurifier((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${purifier ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>HEPA purifier indoors (≈ 60 % further reduction)</button>
              <button type="button" onClick={() => setRouteChange((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${routeChange ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>Low-traffic route (≈ 20 % outdoor reduction)</button>
            </div>
            <div className="space-y-2">
              <Bar value={Math.min(pm25 / 200, 1)} tone="crit" label={`Ambient PM2.5 ${pm25} µg/m³`} />
              <Bar value={Math.min(personal.dose / 200, 1)} tone={personal.dose > 35 ? 'warn' : 'ok'} label={`Personal effective dose ${f1(personal.dose)} µg/m³ (−${f1(personal.reduction)} %)`} />
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            The uncomfortable result: at {outdoorFrac} % time outdoors, indoor air dominates the daily dose, so a mask alone
            removes less than a purifier does — and in cities where indoor air is outdoor air infiltrating plus cooking and
            biomass smoke, neither reaches the WHO guideline. Filtration shifts the curve; only emission reduction moves the
            ambient number that every cohort effect is anchored to. Mask fit matters more than mask rating: an unfitted FFP2
            leaks around the seal and behaves closer to 60–70 % than 95 %.
          </p>
        </div>
      </SectionCard>

      <SectionCard
        title="Beyond air — heat, cold, noise and radon"
        subtitle="Each with its own exposure metric and its own evidence base"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-[11px] text-slate-400">Air temperature {temp} °C
              <input type="range" min="-15" max="50" step="1" value={temp} onChange={(e) => setTemp(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">Relative humidity {humidity} %
              <input type="range" min="10" max="100" step="5" value={humidity} onChange={(e) => setHumidity(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">Road-traffic noise Lden {noise} dB
              <input type="range" min="40" max="90" step="1" value={noise} onChange={(e) => setNoise(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">Indoor radon {radon} Bq/m³
              <input type="range" min="0" max="600" step="10" value={radon} onChange={(e) => setRadon(Number(e.target.value))} className="mt-1 w-full" />
            </label>
          </div>
          <div className="space-y-2 text-[11px] leading-relaxed">
            <div className={`rounded-lg border p-3 ${heat.tone === 'crit' ? 'border-rose-400/50 bg-rose-400/10 text-rose-100' : heat.tone === 'warn' ? 'border-amber-400/50 bg-amber-400/10 text-amber-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-300'}`}>
              Heat: {heat.label}. Humidity sets the ceiling on evaporative cooling, which is why 33 °C at 60 % RH stresses a
              working body more than 40 °C in dry air stresses a resting one.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-slate-300">
              Cold: {f1(cold.below)} degree-days below the ≈ 22 °C minimum-mortality point → RR {f2(cold.rr)}. Cold kills more
              people than heat in most climates (≈ 7 % vs ≈ 0.4 % of deaths in the multi-country Gasparrini analysis), mostly
              through delayed cardiovascular and respiratory effects that never get coded as cold.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-slate-300">
              Noise: Lden {noise} dB is {f1(Math.max(noise - 55, 0))} dB above the 55 dB WHO guideline → IHD RR {f2(noiseRr)};
              night levels above 40 dB fragment sleep and carry the hypertension association independently of the daytime average.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-slate-300">
              Radon: {radon} Bq/m³ → lung-cancer RR {f2(radonRr)} against the pooled residential evidence; WHO reference level
              100 Bq/m³ (national limits up to 300). It is the second cause of lung cancer after smoking and the first in
              never-smokers, and it is fixable with sub-slab depressurisation.
            </div>
          </div>
        </div>
      </SectionCard>

      {isDoctor ? (
        <SectionCard
          title="Limitations — what this page assumes and cannot prove"
          subtitle="Read before quoting an attributable-death figure"
        >
          <DataTable
            columns={[
              { key: 'item', label: 'Assumption' },
              { key: 'consequence', label: 'Consequence' },
            ]}
            rows={[
              { key: 'bp', item: 'EPA AQI breakpoints transcribed', consequence: 'Verify against the current EPA technical assistance document before operational use; bands shift when EPA revises them' },
              { key: 'conf', item: 'Co-pollutant confounding in CRFs', consequence: 'PM2.5 coefficients absorb part of the effect of correlated pollutants; NO2 and O3 coefficients are the most confounded' },
              { key: 'lnt', item: 'Linear no-threshold below the AQG', consequence: 'No demonstrated safe threshold for PM2.5, but the extrapolation to zero is an assumption that inflates attributable fractions at low concentrations' },
              { key: 'mis', item: 'Exposure misclassification', consequence: 'Monitor-to-person error biases cohort CRFs toward the null; personal dose here uses a fixed indoor/outdoor ratio, not measurement' },
              { key: 'base', item: 'Baseline mortality rate', consequence: 'Attributable deaths scale linearly with the user-supplied crude rate; city age-structures differ widely' },
              { key: 'city', item: 'City values are illustrative', consequence: 'Teaching means, not monitoring data; never present them as a current measurement' },
            ]}
          />
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
