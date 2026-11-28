/**
 * OncoImmunologyMatch (`/onco-immune`) — turns a tumour's immune contexture
 * into a ranked list of checkpoint-inhibitor strategies, with the resistance
 * mechanisms and toxicity trade-offs that decide between them.
 *
 * Clinical honesty notes baked into the page:
 *  - Expected response rates are anchored to published phase-3 trial arms and
 *    are then *modified* by resistance biology with transparent multipliers.
 *    The multipliers are teaching devices derived from the direction and
 *    rough magnitude of published associations (B2M loss, HLA LOH, STK11/KEAP1,
 *    oncogene-addicted tumours); they are not a validated predictive model and
 *    the page says so next to every modified number.
 *  - PD-L1 assays are not interchangeable (22C3 CPS, 28-8, SP142), TMB depends on
 *    the panel, and MSI can be tested three ways that disagree at the margins.
 *    All of that is in the limitations table, not hidden.
 *  - irAE frequencies come from the combination-versus-monotherapy contrast in
 *    CheckMate 067 (grade 3–5 ≈ 59 % vs ≈ 22 %), quoted as the trade-off it is.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);

/* ------------------------------------------------------------- indications */

const INDICATIONS = [
  { key: 'melanoma', label: 'Melanoma (advanced)', base: 58, regimen: 'Nivolumab + ipilimumab', trial: 'CheckMate 067 (phase 3)', landmark: 'ORR 58 %, median PFS 11.5 mo vs 6.9 mo nivo alone', biomarker: 'None required — benefit across PD-L1 strata', mono: 45 },
  { key: 'nsclc', label: 'NSCLC, non-squamous, no EGFR/ALK', base: 48, regimen: 'Pembrolizumab + platinum–pemetrexed', trial: 'KEYNOTE-189 (phase 3)', landmark: 'ORR 48 %, OS benefit independent of PD-L1', biomarker: 'PD-L1 stratifies mono- vs chemo-combination', mono: 45 },
  { key: 'msi-crc', label: 'Colorectal, MSI-H / dMMR', base: 45, regimen: 'Pembrolizumab first line', trial: 'KEYNOTE-177 (phase 3)', landmark: 'ORR 45 %, median PFS 16.5 mo vs 8.2 mo chemotherapy', biomarker: 'MSI-H / dMMR mandatory (tissue-agnostic approval)', mono: 45 },
  { key: 'rcc', label: 'Renal cell carcinoma, IMDC intermediate/poor', base: 59, regimen: 'Pembrolizumab + axitinib', trial: 'KEYNOTE-426 (phase 3)', landmark: 'ORR 59 %, OS and PFS benefit', biomarker: 'None required', mono: 20 },
  { key: 'urothelial', label: 'Urothelial carcinoma (advanced)', base: 68, regimen: 'Enfortumab vedotin + pembrolizumab', trial: 'EV-302 (phase 3)', landmark: 'ORR 68 %, median OS 31.5 mo vs 16.1 mo', biomarker: 'None required', mono: 24 },
  { key: 'tnbc', label: 'Triple-negative breast cancer', base: 65, regimen: 'Pembrolizumab + chemotherapy', trial: 'KEYNOTE-355 (phase 3)', landmark: 'Benefit confined to CPS ≥ 10; ORR ≈ 65 % in that stratum', biomarker: 'PD-L1 CPS ≥ 10 (22C3)', mono: 0 },
  { key: 'hcc', label: 'Hepatocellular carcinoma', base: 30, regimen: 'Atezolizumab + bevacizumab', trial: 'IMbrave150 (phase 3)', landmark: 'ORR 30 %, OS 19.2 mo vs 13.4 mo sorafenib', biomarker: 'None required; variceal screening before bevacizumab', mono: 15 },
  { key: 'gastric', label: 'Gastric / GEJ adenocarcinoma', base: 52, regimen: 'Pembrolizumab + chemotherapy', trial: 'KEYNOTE-859 (phase 3)', landmark: 'OS benefit concentrated at CPS ≥ 10', biomarker: 'PD-L1 CPS', mono: 0 },
];

/* ------------------------------------------------------------- resistance biology */

const RESISTANCE = [
  { key: 'b2m', label: 'B2M loss / HLA class I downregulation', mult: 0.2, mechanism: 'Neoantigens cannot be presented — CD8 T cells are blind regardless of infiltration', reversible: 'Not with current ICI; adoptive cell therapy trials' },
  { key: 'hlaLoh', label: 'HLA loss of heterozygosity', mult: 0.5, mechanism: 'Half the presentation repertoire deleted; subclonal LOH seeds escape', reversible: 'No' },
  { key: 'stk11', label: 'STK11/LKB1 co-mutation (NSCLC)', mult: 0.6, mechanism: 'Immune-desert contexture, low PD-L1, neutrophil-rich stroma', reversible: 'Partly — combination trials ongoing' },
  { key: 'keap1', label: 'KEAP1 co-mutation', mult: 0.7, mechanism: 'Antioxidant programme blunts T-cell effector function in the microenvironment', reversible: 'No' },
  { key: 'mdm2', label: 'MDM2 amplification', mult: 0.8, mechanism: 'Associated with hyperprogression on ICI in early series', reversible: 'MDM2 inhibitors in trials' },
  { key: 'oncogene', label: 'Oncogene-addicted (EGFR / ALK)', mult: 0.3, mechanism: 'Low TMB, non-inflamed; targeted therapy is the effective line, ICI adds toxicity and pneumonitis risk', reversible: 'Use the targeted agent first' },
  { key: 'ifng', label: 'JAK1/2 or IFNGR1 loss', mult: 0.25, mechanism: 'Interferon-γ signalling dead — PD-L1 cannot be induced and MHC cannot be upregulated', reversible: 'No' },
  { key: 'pten', label: 'PTEN loss (melanoma)', mult: 0.75, mechanism: 'PI3K activation reduces T-cell infiltration and autophagy-dependent antigen presentation', reversible: 'PI3K/AKT combinations in trials' },
];

/* ------------------------------------------------------------- irAE table */

const IRAE = [
  { system: 'Skin', freq: '≈ 30–45 % any grade', onset: 'Weeks 1–6', grade3: '≈ 2–5 %', note: 'Vitiligo in melanoma correlates with response' },
  { system: 'Gut (colitis)', freq: '≈ 10–27 % (combination higher)', onset: 'Weeks 6–12', grade3: '≈ 3–13 %', note: 'Distinguish from infection; steroids then vedolizumab' },
  { system: 'Liver (hepatitis)', freq: '≈ 5–15 %', onset: 'Weeks 6–14', grade3: '≈ 2–7 %', note: 'Transaminitis before bilirubin; check viral and drug causes' },
  { system: 'Endocrine — thyroid', freq: '≈ 10–20 %', onset: 'Weeks 4–12', grade3: 'Rare', note: 'Usually permanent hypothyroidism; replacement, not steroids' },
  { system: 'Endocrine — hypophysitis', freq: '≈ 1–10 % (ipilimumab-driven)', onset: 'Weeks 8–12', grade3: '≈ 1–3 %', note: 'Headache + fatigue; ACTH/TSH axis; hydrocortisone replacement' },
  { system: 'Lung (pneumonitis)', freq: '≈ 3–5 % (higher with prior RT)', onset: 'Median 2–3 mo', grade3: '≈ 1–2 %', note: 'The irAE most often fatal with combination in NSCLC' },
  { system: 'Heart (myocarditis)', freq: '≈ 0.5–1 %', onset: 'Median 30 days', grade3: '≈ 0.4 % but case-fatality ≈ 40 %', note: 'Troponin + ECG at any suspicion; overlap with myositis and myasthenia' },
  { system: 'Nervous (neuropathy, MG)', freq: '≈ 1–3 %', onset: 'Weeks 4–12', grade3: '≈ 1 %', note: 'Myasthenia gravis can present with respiratory failure' },
];

/* ------------------------------------------------------------- component */

export default function OncoImmunologyMatch() {
  const { isDoctor } = useRole();
  const [indKey, setIndKey] = useState('nsclc');
  const [tmb, setTmb] = useState(8);
  const [cps, setCps] = useState(35);
  const [msi, setMsi] = useState(false);
  const [til, setTil] = useState(350);
  const [ifng, setIfng] = useState(1.2);
  const [neoantigens, setNeoantigens] = useState(120);
  const [strongBinders, setStrongBinders] = useState(35);
  const [resOn, setResOn] = useState({ b2m: false, hlaLoh: false, stk11: true, keap1: false, mdm2: false, oncogene: false, ifng: false, pten: false });
  const [autoimmune, setAutoimmune] = useState(false);
  const [priorIci, setPriorIci] = useState(false);
  const [combo, setCombo] = useState(true);

  const ind = useMemo(() => INDICATIONS.reduce((a, x) => (x.key === indKey ? x : a), INDICATIONS[0]), [indKey]);

  const phenotype = useMemo(() => {
    const inflamed = til >= 300 && ifng >= 0.5;
    const excluded = til >= 100 && til < 300;
    const desert = til < 100;
    const label = inflamed ? 'Inflamed ("hot")' : excluded ? 'Immune-excluded' : desert ? 'Immune-desert' : 'Indeterminate';
    const tideSurrogate = (desert ? 2.2 : excluded ? 1.1 : 0) + Math.max(0, 1.5 - ifng) + (til > 800 ? 0.6 : 0);
    return { label, inflamed, excluded, desert, tideSurrogate };
  }, [til, ifng]);

  const resistance = useMemo(() => {
    const active = RESISTANCE.filter((r) => resOn[r.key]);
    const mult = active.reduce((a, r) => a * r.mult, 1);
    return { active, mult };
  }, [resOn]);

  const estimate = useMemo(() => {
    const biomarkerOk = ind.key === 'msi-crc' ? msi : ind.key === 'tnbc' || ind.key === 'gastric' ? cps >= 10 : true;
    const strategyBase = combo ? ind.base : ind.mono;
    const tmbBoost = tmb >= 10 ? 1.15 : 1;
    const msiBoost = msi && ind.key !== 'msi-crc' ? 1.2 : 1;
    const pdlPenalty = !combo && cps < 1 ? 0.5 : 1;
    const phenoMult = phenotype.inflamed ? 1.1 : phenotype.excluded ? 0.75 : 0.5;
    const adjusted = strategyBase * tmbBoost * msiBoost * pdlPenalty * phenoMult * resistance.mult;
    return {
      biomarkerOk,
      adjusted: Math.min(adjusted, 90),
      unmodified: strategyBase,
      note: biomarkerOk ? 'Biomarker requirement met' : 'Biomarker requirement NOT met — this strategy is not indicated here',
    };
  }, [ind, combo, tmb, msi, cps, phenotype, resistance]);

  const irae = useMemo(() => {
    let grade3 = combo ? 59 : 22;
    if (autoimmune) grade3 = Math.min(grade3 * 1.4, 95);
    if (priorIci) grade3 = Math.min(grade3 * 1.2, 95);
    const level = grade3 >= 55 ? 'crit' : grade3 >= 30 ? 'warn' : 'ok';
    return { grade3, level };
  }, [combo, autoimmune, priorIci]);

  const recognition = useMemo(() => {
    const presented = neoantigens * (strongBinders / 100);
    const density = presented / 100;
    const band = density >= 1.2 ? 'High predicted neoantigen recognition' : density >= 0.5 ? 'Intermediate predicted recognition' : 'Low predicted recognition';
    return { presented, band };
  }, [neoantigens, strongBinders]);

  const toggleRes = (key) => setResOn((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <PageShell
      kicker="Onco-immunology"
      title="Tumour–Immune Matchmaker"
      doctorLead="Immune contexture in, ranked checkpoint strategy out: inflamed/excluded/desert classification, biomarker-gated regimen matching against phase-3 anchors, resistance-mechanism audit with explicit multipliers, and the grade-3/5 toxicity price of combination therapy."
      patientLead="Some cancer treatments work by taking the brakes off the patient's own immune cells. Whether they work depends on what the tumour looks like to the immune system. This page reads those features and lists the treatments they point to, with the side-effect trade-offs."
      guidance="Response-rate figures are trial anchors modified by teaching multipliers — they rank strategies, they do not predict an individual outcome."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">contexture in</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">ranked strategy out</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">resistance audit</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Immune phenotype"
          value={phenotype.label.split(' ')[0]}
          doctorNote={`${phenotype.label} · TIDE surrogate ${f2(phenotype.tideSurrogate)}`}
          patientNote={phenotype.inflamed ? 'Immune cells are inside the tumour' : 'Immune cells are kept out of the tumour'}
          tone={phenotype.inflamed ? 'ok' : phenotype.excluded ? 'warn' : 'crit'}
        />
        <StatCard
          label="Adjusted ORR estimate"
          value={f1(estimate.adjusted)}
          unit="%"
          ci={`trial anchor ${estimate.unmodified} %`}
          doctorNote={`${resistance.active.length} resistance mechanism(s) · multiplier ×${f2(resistance.mult)}`}
          patientNote="Rough chance this treatment shrinks the tumour"
          tone={estimate.adjusted >= 40 ? 'ok' : estimate.adjusted >= 20 ? 'warn' : 'crit'}
        />
        <StatCard
          label="Neoantigen recognition"
          value={f1(recognition.presented)}
          unit="strong binders"
          doctorNote={recognition.band}
          patientNote="How many tumour flags the immune system can see"
          tone={recognition.presented >= 120 ? 'ok' : 'info'}
        />
        <StatCard
          label="Grade 3–5 irAE risk"
          value={f1(irae.grade3)}
          unit="%"
          ci={combo ? 'combination' : 'monotherapy'}
          doctorNote={autoimmune ? 'pre-existing autoimmune disease multiplies this' : 'no baseline autoimmune disease'}
          patientNote="Chance of a severe immune side-effect"
          tone={irae.level}
        />
      </Grid>

      <SectionCard
        title="Tumour and immune contexture"
        subtitle="Every input below is an assay a real molecular tumour board would have in front of it"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-[11px] text-slate-400">
              Indication
              <select value={indKey} onChange={(e) => setIndKey(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200">
                {INDICATIONS.map((x) => (
                  <option key={x.key} value={x.key}>{x.label}</option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] text-slate-400">
              Tumour mutational burden {tmb} mut/Mb
              <input type="range" min="0" max="100" step="1" value={tmb} onChange={(e) => setTmb(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">
              PD-L1 CPS {cps}
              <input type="range" min="0" max="200" step="1" value={cps} onChange={(e) => setCps(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">
              CD8+ TIL density {til} cells/mm²
              <input type="range" min="0" max="1200" step="10" value={til} onChange={(e) => setTil(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">
              Interferon-γ signature z-score {f1(ifng)}
              <input type="range" min="-2" max="3" step="0.1" value={ifng} onChange={(e) => setIfng(Number(e.target.value))} className="mt-1 w-full" />
            </label>
          </div>
          <div className="space-y-3">
            <label className="block text-[11px] text-slate-400">
              Predicted neoantigens {neoantigens}
              <input type="range" min="0" max="600" step="10" value={neoantigens} onChange={(e) => setNeoantigens(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">
              Fraction with strong HLA binding (IC50 &lt; 50 nM) {strongBinders} %
              <input type="range" min="0" max="100" step="1" value={strongBinders} onChange={(e) => setStrongBinders(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setMsi((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${msi ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>
                MSI-H / dMMR {msi ? 'present' : 'absent (MSS)'}
              </button>
              <button type="button" onClick={() => setCombo((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${combo ? 'border-purple-400/60 bg-purple-400/10 text-purple-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>
                Strategy: {combo ? 'combination (anti-PD1 + anti-CTLA4 or + TKI/chemo)' : 'anti-PD1 monotherapy'}
              </button>
              <button type="button" onClick={() => setAutoimmune((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${autoimmune ? 'border-rose-400/60 bg-rose-400/10 text-rose-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>
                Pre-existing autoimmune disease {autoimmune ? 'yes' : 'no'}
              </button>
              <button type="button" onClick={() => setPriorIci((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${priorIci ? 'border-amber-400/60 bg-amber-400/10 text-amber-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>
                Prior checkpoint inhibitor {priorIci ? 'yes' : 'no'}
              </button>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <Bar value={Math.min(phenotype.tideSurrogate / 4, 1)} tone={phenotype.inflamed ? 'ok' : 'warn'} label={`TIDE-style resistance surrogate ${f2(phenotype.tideSurrogate)} (higher = more dysfunction/exclusion)`} />
              <p className="mt-2">
                {phenotype.inflamed
                  ? 'T cells are inside the tumour and interferon signalling is active — the contexture in which checkpoint blockade has its highest yield. At very high TIL density the TIDE framework reads dysfunction rather than absence, which is why the surrogate rises again above ≈ 800 cells/mm².'
                  : phenotype.excluded
                    ? 'T cells stop at the invasive margin. The rationale for adding a stroma- or angiogenesis-targeted agent (VEGF or TGF-β axis) lives exactly here.'
                    : 'No T-cell infiltration at all. Checkpoint blockade alone has little to release; priming strategies and oncologic control of the desert programme are the trial space.'}
              </p>
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Regimen match — anchored to the phase-3 evidence, modified transparently"
        subtitle={estimate.note}
        right={<StatusBadge level={estimate.biomarkerOk ? 'ok' : 'crit'} doctor={estimate.biomarkerOk ? 'biomarker gate passed' : 'biomarker gate failed'} patient={estimate.biomarkerOk ? 'Test requirements met' : 'Test requirements not met'} />}
      >
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-sm text-cyan-100">{ind.regimen}</div>
              <div className="font-mono text-[11px] text-slate-400">{ind.trial}</div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{ind.landmark}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Biomarker: {ind.biomarker}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Bar value={ind.base / 100} tone="info" label={`Published anchor ORR ${ind.base} % (${combo ? 'combination arm' : 'monotherapy arm ' + ind.mono + ' %'})`} />
              <Bar value={estimate.adjusted / 100} tone={estimate.adjusted >= 40 ? 'ok' : estimate.adjusted >= 20 ? 'warn' : 'crit'} label={`Contexture-adjusted estimate ${f1(estimate.adjusted)} %`} />
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
              Adjustment chain: anchor {estimate.unmodified} % × TMB≥10 {tmb >= 10 ? '1.15' : '1.00'} × MSI-H {msi && ind.key !== 'msi-crc' ? '1.20' : '1.00'} ×
              PD-L1&lt;1 on mono {(!combo && cps < 1) ? '0.50' : '1.00'} × phenotype {phenotype.inflamed ? '1.10' : phenotype.excluded ? '0.75' : '0.50'} ×
              resistance ×{f2(resistance.mult)} = {f1(estimate.adjusted)} %. The multipliers are teaching devices from published direction-of-effect data, not a validated model.
            </p>
          </div>
          <DataTable
            caption="All indications, ranked for the current contexture"
            columns={[
              { key: 'ind', label: 'Indication' },
              { key: 'reg', label: 'Reference regimen' },
              { key: 'anchor', label: 'Anchor ORR', align: 'right' },
              { key: 'adj', label: 'Adjusted here', align: 'right' },
              { key: 'gate', label: 'Biomarker gate' },
            ]}
            rows={INDICATIONS.map((x) => {
              const gateOk = x.key === 'msi-crc' ? msi : x.key === 'tnbc' || x.key === 'gastric' ? cps >= 10 : true;
              const base = combo ? x.base : x.mono;
              const adj = Math.min(base * (tmb >= 10 ? 1.15 : 1) * (msi && x.key !== 'msi-crc' ? 1.2 : 1) * ((!combo && cps < 1) ? 0.5 : 1) * (phenotype.inflamed ? 1.1 : phenotype.excluded ? 0.75 : 0.5) * resistance.mult, 90);
              return {
                key: x.key,
                ind: x.label,
                reg: x.regimen,
                anchor: `${x.base} %`,
                adj: gateOk ? `${f1(adj)} %` : 'not indicated',
                gate: gateOk ? 'met' : 'NOT met',
              };
            }).sort((a, b) => parseFloat(b.adj) - parseFloat(a.adj))}
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Resistance-mechanism audit — why an inflamed tumour can still escape"
        subtitle="Toggle what the molecular report shows; each active mechanism multiplies the estimate"
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {RESISTANCE.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => toggleRes(r.key)}
              className={`rounded-lg border p-3 text-left transition ${resOn[r.key] ? 'border-rose-400/50 bg-rose-400/10' : 'border-slate-700/60 bg-slate-900/50 hover:border-slate-500/60'}`}
            >
              <div className="text-[11px] text-slate-200">{r.label}</div>
              <div className="mt-1 text-[10px] leading-relaxed text-slate-500">{r.mechanism}</div>
              <div className="mt-1 font-mono text-[10px] text-rose-200">multiplier ×{r.mult}</div>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          Combined multiplier ×{f2(resistance.mult)}. B2M and JAK/IFNGR loss are the near-absolute ones: no amount of infiltration
          matters if antigen cannot be presented or interferon cannot signal. HLA LOH is usually subclonal, which is why escape
          emerges under treatment rather than being present at baseline imaging.
        </p>
      </SectionCard>

      <SectionCard
        title="The toxicity price — immune-related adverse events by system"
        subtitle={`Current strategy grade-3/5 estimate ${f1(irae.grade3)} % (CheckMate 067 contrast: 59 % combination vs 22 % monotherapy)`}
        right={<StatusBadge level={irae.level} doctor={`grade 3–5 ≈ ${f1(irae.grade3)} %`} patient={irae.level === 'crit' ? 'High chance of serious side-effects' : 'Side-effects usually manageable'} />}
      >
        <DataTable
          columns={[
            { key: 'system', label: 'System' },
            { key: 'freq', label: 'Any-grade frequency' },
            { key: 'onset', label: 'Typical onset' },
            { key: 'grade3', label: 'Grade ≥ 3' },
            { key: 'note', label: 'Bedside pearl' },
          ]}
          rows={IRAE.map((x) => ({ key: x.system, ...x }))}
        />
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          {autoimmune
            ? 'Pre-existing autoimmune disease is present: expect flare or de-novo irAE at roughly 1.4× the baseline figure, and involve the relevant specialist before the first dose — this modifies the risk/benefit conversation, it does not automatically exclude treatment.'
            : 'No baseline autoimmune disease: the figures above apply as published.'}
          {' '}Onset timing is the safety net: colitis and hepatitis cluster in the second month, myocarditis in the first, so the
          monitoring calendar is built around these windows rather than around visit convenience.
        </p>
      </SectionCard>

      {isDoctor ? (
        <SectionCard
          title="Assay caveats — the numbers above are only as good as the tests behind them"
          subtitle="Read before the molecular tumour board"
        >
          <DataTable
            columns={[
              { key: 'assay', label: 'Assay' },
              { key: 'problem', label: 'Where it misleads' },
            ]}
            rows={[
              { key: 'pdl1', assay: 'PD-L1 IHC', problem: '22C3 CPS, 28-8 and SP142 are not interchangeable; SP142 under-calls tumour cells; CPS includes immune cells, TPS does not; a single biopsy misses spatial heterogeneity' },
              { key: 'tmb', assay: 'TMB by panel', problem: 'Panel size and calling pipeline shift the 10 mut/Mb threshold; WES and panel disagree most near the cut; FFN artefacts inflate' },
              { key: 'msi', assay: 'MSI testing', problem: 'IHC (MLH1/PMS2/MSH2/MSH6), PCR pentaplex and NGS disagree at the margins; MLH1 loss needs BRAF/MLH1-methylation work-up to separate sporadic from Lynch' },
              { key: 'til', assay: 'TIL scoring', problem: 'H&E TIL percentage and CD8 IHC density use different denominators; IMMUNOSCORE standardises colon cancer only' },
              { key: 'ctdna', assay: 'ctDNA dynamics', problem: 'A falling ctDNA at week 6 predicts response earlier than RECIST, but a rising value is not yet a licensed reason to switch therapy' },
              { key: 'multi', assay: 'The multipliers on this page', problem: 'Direction and rough magnitude from published associations; not calibrated, not validated, never a substitute for trial eligibility' },
            ]}
          />
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
