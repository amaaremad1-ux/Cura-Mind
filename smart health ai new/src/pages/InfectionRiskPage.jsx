/**
 * Infection & Exposure Risk Assessment — /infection-risk
 *
 * Deterministic WHO rabies exposure classification and CDC/ACIP tetanus wound
 * management, from src/lib/exposureProphylaxis.js. This page replaced an
 * earlier version that produced a "High/Low" rabies risk using Math.random();
 * that was not a clinical tool and no longer exists anywhere in the codebase.
 */
import { useState } from 'react';
import { Panel, StatCard, Badge, ProtoTag } from '../components/ui/index.js';
import {
  ANIMALS,
  EXPOSURES,
  WOUND_TYPES,
  classifyRabiesExposure,
  rabiesPepPlan,
  tetanusProphylaxis,
} from '../lib/exposureProphylaxis.js';
import { logEvent } from '../lib/audit.js';
import { ARTIFACTS, getRegistryEntry } from '../lib/registry.js';
import { validateModelInput } from '../lib/modelGovernance.js';
import { useArtifactAuthorization } from '../hooks/useArtifactAuthorization.js';

const CATEGORY_LABEL = {
  I: 'Category I — no PEP',
  II: 'Category II — vaccine only',
  III: 'Category III — vaccine + immunoglobulin',
};

export default function InfectionRiskPage() {
  const [exposureIds, setExposureIds] = useState(['bite']);
  const [animalId, setAnimalId] = useState('dog');
  const [daysSince, setDaysSince] = useState(0);
  const [vaccinated, setVaccinated] = useState(false);
  const [immuno, setImmuno] = useState(false);

  const [woundTypeId, setWoundTypeId] = useState('animal');
  const [series, setSeries] = useState(true);
  const [years, setYears] = useState(12);
  const [tdap, setTdap] = useState(true);

  const authorization = useArtifactAuthorization(ARTIFACTS.INFECTION_EXPOSURE, 'research');
  const modelInput = {
    animalId,
    exposureIds,
    previouslyVaccinated: vaccinated,
    immunocompromised: immuno,
    daysSinceExposure: daysSince,
    woundTypeId,
    completedPrimarySeries: series,
    yearsSinceLastDose: series ? years : null,
    tdapAvailable: tdap,
  };
  const inputValidation = validateModelInput(
    getRegistryEntry(ARTIFACTS.INFECTION_EXPOSURE)?.governance?.inputSchema,
    modelInput,
  );
  const canExecute = authorization.status === 'allowed' && inputValidation.valid;
  const exposure = canExecute ? classifyRabiesExposure({ exposureIds, animalId }) : null;
  const plan = exposure ? rabiesPepPlan({
    category: exposure.category,
    previouslyVaccinated: vaccinated,
    immunocompromised: immuno,
    daysSinceExposure: daysSince,
    lowRiskAnimal: exposure.lowRiskAnimal,
    noExposureSelected: exposure.noExposureSelected,
  }) : null;
  const tetanus = canExecute ? tetanusProphylaxis({
    woundTypeId,
    completedPrimarySeries: series,
    yearsSinceLastDose: series ? years : null,
    tdapAvailable: tdap,
  }) : null;

  const toggleExposure = (id) => {
    setExposureIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  if (authorization.status === 'loading' || authorization.status === 'disabled') {
    return (
      <Panel title="Checking model authorization" subtitle="The registry is checked before the local exposure rules run.">
        <p aria-live="polite">Waiting for research-use authorization. No calculation has run.</p>
      </Panel>
    );
  }
  if (authorization.status === 'denied') {
    return (
      <Panel title="Model execution blocked" subtitle="No exposure or wound rule was evaluated.">
        <p role="alert">{authorization.decision?.reason || 'Registry authorization was not granted.'}</p>
      </Panel>
    );
  }
  if (!inputValidation.valid) {
    return (
      <Panel title="Model input validation blocked execution" subtitle="The registered input schema rejected one or more values.">
        <p role="alert">{inputValidation.errors.join('; ')}</p>
        <p className="fact-note">No exposure or wound rule was evaluated. Correct the inputs and try again.</p>
      </Panel>
    );
  }
  if (!exposure || !plan || !tetanus) return null;

  return (
    <div className="celine-module">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <h2 className="page-title">Infection &amp; Exposure Risk Assessment</h2>
          <p className="page-subtitle">
            WHO rabies exposure categories and CDC/ACIP tetanus wound management, computed locally
            and deterministically from the structured inputs below.
          </p>
        </div>
        <ProtoTag compact />
      </div>

      <div className="celine-alert celine-alert-bad" style={{ marginTop: 12 }}>
        <strong>If this is a real exposure, act now.</strong> Wash every wound with soap and running
        water for 15 minutes immediately, then go to an emergency department or a rabies treatment
        centre today. Clinical rabies is almost universally fatal once symptoms begin, and
        post-exposure prophylaxis only works before that point. This page explains the reasoning; it
        does not replace the clinic.
      </div>

      <div className="stat-grid" style={{ margin: '16px 0' }}>
        <StatCard label="Rabies exposure category" value={exposure.category} unit="WHO" tone={plan.tone} note={CATEGORY_LABEL[exposure.category]} />
        <StatCard label="Vaccine doses indicated" value={plan.schedule.length} unit="doses" tone={plan.schedule.length ? 'warn' : 'good'} note={vaccinated ? 'Previously vaccinated — 2-dose booster schedule' : plan.schedule.length ? 'Essen IM schedule' : 'No vaccine indicated'} />
        <StatCard label="Immunoglobulin" value={exposure.category === 'III' && !vaccinated ? 'Required' : 'Not indicated'} tone={exposure.category === 'III' && !vaccinated ? 'bad' : 'good'} note="20 IU/kg human RIG or 40 IU/kg equine RIG, infiltrated into and around the wounds" />
        <StatCard label="Tetanus action" value={tetanus.tig ? 'TIG + vaccine' : tetanus.action.includes('booster') ? 'Booster' : tetanus.action.includes('now') ? 'Vaccine + series' : 'None'} tone={tetanus.tone} note={tetanus.woundLabel} />
      </div>

      <Panel title="1 · Exposure" subtitle="Select every exposure that occurred — the highest applicable category governs">
        <div className="chip-row">
          {EXPOSURES.map((e) => (
            <button key={e.id} type="button" className={`chip${exposureIds.includes(e.id) ? ' chip-on' : ''}`} onClick={() => toggleExposure(e.id)}>
              {e.label} <Badge tone={e.category === 'III' ? 'bad' : e.category === 'II' ? 'warn' : 'good'}>{e.category}</Badge>
            </button>
          ))}
        </div>
        <label style={{ display: 'block', marginTop: 12 }}>
          <span style={{ display: 'block', fontSize: '0.82rem', opacity: 0.85 }}>Animal involved</span>
          <select className="chip" value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
            {ANIMALS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </label>
        <p className="fact-note" style={{ marginTop: 8 }}>{exposure.animal.note}</p>
        {exposure.batOverride && (
          <div className="celine-alert" style={{ marginTop: 8 }}>
            <strong>Bat contact overrides the category to III.</strong> Bat teeth can puncture skin
            without leaving a mark that a person can see, so any direct contact with a bat is
            managed as a Category III exposure regardless of what the exposure list says.
          </div>
        )}
        <div className="celine-grid-2" style={{ marginTop: 12 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8 }}>
              <span style={{ display: 'block', fontSize: '0.82rem', opacity: 0.85 }}>Days since exposure</span>
              <input
                type="number"
                min={0}
                max={365}
                value={daysSince}
                onChange={(e) => setDaysSince(Math.max(0, Number(e.target.value) || 0))}
                style={{ width: '100%', padding: '6px 8px' }}
              />
            </label>
          </div>
          <div className="chip-row">
            <button type="button" className={`chip${vaccinated ? ' chip-on' : ''}`} onClick={() => setVaccinated((v) => !v)}>
              Documented complete prior rabies vaccination
            </button>
            <button type="button" className={`chip${immuno ? ' chip-on' : ''}`} onClick={() => setImmuno((v) => !v)}>
              Immunocompromised
            </button>
          </div>
        </div>
      </Panel>

      <Panel title="2 · Rabies post-exposure prophylaxis" subtitle={plan.headline} aside={<Badge tone={plan.tone}>Category {plan.category}</Badge>}>
        {plan.schedule.length > 0 && (
          <table className="data-table">
            <thead>
              <tr><th className="num">Day</th><th>Action</th></tr>
            </thead>
            <tbody>
              {plan.schedule.map((s) => (
                <tr key={s.day}>
                  <td className="num">{s.day}</td>
                  <td>{s.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <ul style={{ marginTop: 12, paddingLeft: 18 }}>
          {plan.actions.map((a) => <li key={a} style={{ marginBottom: 6 }}>{a}</li>)}
        </ul>
        <div className="celine-alert" style={{ marginTop: 12 }}>{plan.animalObservation}</div>
      </Panel>

      <Panel title="3 · Tetanus prophylaxis for the wound" subtitle="Two questions decide everything: wound class, and primary-series status with the interval since the last dose">
        <div className="celine-grid-2">
          <div>
            <label style={{ display: 'block', marginBottom: 10 }}>
              <span style={{ display: 'block', fontSize: '0.82rem', opacity: 0.85 }}>Wound classification</span>
              <select className="chip" value={woundTypeId} onChange={(e) => setWoundTypeId(e.target.value)}>
                {WOUND_TYPES.map((w) => <option key={w.id} value={w.id}>{w.label}{w.highRisk ? ' (high risk)' : ''}</option>)}
              </select>
            </label>
            <div className="chip-row">
              <button type="button" className={`chip${series ? ' chip-on' : ''}`} onClick={() => setSeries((v) => !v)}>
                Completed 3-dose primary series
              </button>
              <button type="button" className={`chip${tdap ? ' chip-on' : ''}`} onClick={() => setTdap((v) => !v)}>
                Tdap available
              </button>
            </div>
          </div>
          <div>
            <label style={{ display: 'block' }}>
              <span style={{ display: 'block', fontSize: '0.82rem', opacity: 0.85 }}>
                Years since last tetanus dose: {series ? years : 'unknown'}
              </span>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={years}
                disabled={!series}
                onChange={(e) => setYears(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>
            <p className="fact-note" style={{ marginTop: 6 }}>
              Applicable threshold for this wound: {tetanus.threshold} years.
            </p>
          </div>
        </div>

        <div className={`celine-alert ${tetanus.tone === 'bad' ? 'celine-alert-bad' : tetanus.tone === 'good' ? 'celine-alert-good' : ''}`} style={{ marginTop: 12 }}>
          <strong>{tetanus.action}.</strong> {tetanus.reasoning}
          {tetanus.tigDose && <div style={{ marginTop: 6 }}>{tetanus.tigDose}.</div>}
          <div className="fact-note" style={{ marginTop: 6 }}>{tetanus.note}</div>
        </div>

        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn"
            onClick={() => logEvent('PREDICTION_GENERATED', 'Exposure and wound-rule assessment recorded.', {
              artifactId: ARTIFACTS.INFECTION_EXPOSURE,
              modelVersion: authorization.decision?.entry?.version || 'unversioned-source',
              authorizedUse: 'research',
            })}
          >
            Log this assessment to the audit trail
          </button>
        </div>
      </Panel>

      <Panel title="4 · What this page cannot know" subtitle="The gaps that make real clinical assessment necessary">
        <table className="data-table">
          <thead>
            <tr><th>Gap</th><th>Why it matters</th></tr>
          </thead>
          <tbody>
            <tr><td>Local rabies epidemiology</td><td>Whether canine rabies is endemic where the bite happened changes the threshold for starting PEP. National guidance varies and this calculator has no jurisdiction.</td></tr>
            <tr><td>Product availability</td><td>RIG is in chronic global shortage and is frequently unavailable in exactly the countries that need it most. The plan above assumes it can be obtained.</td></tr>
            <tr><td>Wound inspection</td><td>Category depends on whether the skin is genuinely broken. That is a physical examination finding, not something a person can reliably self-report — especially for bat exposure.</td></tr>
            <tr><td>Vaccination records</td><td>"Previously vaccinated" means a documented complete series with a cell-culture vaccine. A remembered single dose does not qualify, and assuming it does removes the immunoglobulin the person needs.</td></tr>
            <tr><td>Other pathogens</td><td>Bites transmit much more than rabies: Pasteurella, Capnocytophaga, Bartonella, and in the right setting plague and other zoonoses. Antibiotic prophylaxis is a separate decision, usually indicated for cat bites, hand bites, crush injuries and bites in immunocompromised people.</td></tr>
          </tbody>
        </table>
        <p className="fact-note" style={{ marginTop: 10 }}>
          Sources: WHO rabies position paper, Weekly Epidemiological Record 2018;93:201-230.
          CDC/ACIP tetanus wound-management recommendations. Both reproduced as deterministic rules
          in src/lib/exposureProphylaxis.js.
        </p>
      </Panel>
    </div>
  );
}
