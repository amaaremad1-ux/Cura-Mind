/**
 * Exposure and infection prophylaxis engine — rabies and tetanus.
 *
 * Sources reproduced here
 *   Rabies: WHO position paper, Weekly Epidemiological Record No 13, 2018,
 *           93:201-230 (exposure categories I-III, PEP regimens, RIG dosing).
 *   Tetanus: CDC/ACIP recommendations for wound management — the "clean and
 *           minor" vs "all other wounds" split with the 5-year and 10-year
 *           booster thresholds and the tetanus-immune-globulin rule for
 *           people with an incomplete or unknown primary series.
 *
 * DETERMINISM
 * There is no randomness anywhere in this file. The same structured input
 * always produces the same category, the same actions and the same schedule.
 * A previous version of this page produced a "High/Low" rabies risk with
 * Math.random(), which is not a clinical tool and has been removed.
 */

export const ANIMALS = [
  { id: 'dog', label: 'Dog', note: 'The dominant source of human rabies globally; ~99% of human cases in Asia and Africa.' },
  { id: 'cat', label: 'Cat', note: 'High risk of transmitting rabies where canine rabies is endemic; bites infect more often than dog bites because of puncture depth.' },
  { id: 'bat', label: 'Bat', note: 'ANY contact with a bat is treated as Category III even when no bite is visible — bat teeth leave marks that can be undetectable.' },
  { id: 'livestock', label: 'Livestock (cattle, sheep, goat, horse)', note: 'Herbivores rarely transmit rabies; assess individually rather than assuming safety.' },
  { id: 'rodent', label: 'Small rodent or lagomorph (rat, mouse, squirrel, rabbit, hare)', note: 'Almost never infected with rabies and almost never transmit it to humans; PEP is usually unnecessary after such a bite in most countries.' },
  { id: 'wild', label: 'Wild carnivore (fox, raccoon, jackal, mongoose, skunk)', note: 'High-risk reservoir species.' },
  { id: 'unknown', label: 'Unknown / animal not available for observation', note: 'Treat as high risk: an animal that cannot be observed for 10 days or tested cannot be relied on to exclude rabies.' },
];

export const EXPOSURES = [
  { id: 'touch-feed', label: 'Touching or feeding an animal, or licks on intact skin', category: 'I' },
  { id: 'nibble', label: 'Nibbling of uncovered skin', category: 'II' },
  { id: 'minor-scratch', label: 'Minor scratches or abrasions without bleeding', category: 'II' },
  { id: 'bite', label: 'Single or multiple transdermal bites', category: 'III' },
  { id: 'scratch-bleed', label: 'Scratches that break the skin and bleed', category: 'III' },
  { id: 'lick-broken', label: 'Licks on broken skin', category: 'III' },
  { id: 'mucous', label: 'Contamination of mucous membrane (eye, mouth, nose) with saliva', category: 'III' },
  { id: 'bat', label: 'Direct contact with a bat, including an unnoticed bite', category: 'III' },
];

export const WOUND_TYPES = [
  { id: 'clean-minor', label: 'Clean, minor wound', highRisk: false },
  { id: 'contaminated', label: 'Contaminated with dirt, faeces, soil or saliva', highRisk: true },
  { id: 'puncture', label: 'Puncture wound', highRisk: true },
  { id: 'crush', label: 'Crush injury', highRisk: true },
  { id: 'devitalised', label: 'Wound with devitalised tissue', highRisk: true },
  { id: 'burn', label: 'Burn or frostbite', highRisk: true },
  { id: 'animal', label: 'Animal or human bite', highRisk: true },
  { id: 'missile', label: 'Penetrating trauma / projectile wound', highRisk: true },
];

const ORDER = { I: 1, II: 2, III: 3 };

/**
 * Classify a rabies exposure. Returns the highest applicable category, because
 * a person with both a lick on intact skin and a bleeding bite is Category III.
 */
export function classifyRabiesExposure({ exposureIds = [], animalId = 'unknown' } = {}) {
  const chosen = exposureIds
    .map((id) => EXPOSURES.find((e) => e.id === id))
    .filter(Boolean);

  const category = chosen.reduce((acc, e) => (ORDER[e.category] > ORDER[acc] ? e.category : acc), 'I');
  const effective = animalId === 'bat' && category !== 'III' ? 'III' : category;
  const batOverride = animalId === 'bat' && category !== 'III';

  return {
    category: effective,
    matched: chosen.map((e) => ({ label: e.label, category: e.category })),
    batOverride,
    lowRiskAnimal: animalId === 'rodent',
    animal: ANIMALS.find((a) => a.id === animalId) ?? ANIMALS[6],
    noExposureSelected: chosen.length === 0,
  };
}

/**
 * Post-exposure prophylaxis plan.
 *
 * `previouslyVaccinated` means a documented complete pre-exposure or PEP series
 * with a cell-culture vaccine. That changes everything: two booster doses only,
 * and no immunoglobulin at all, because the person already has memory B cells.
 */
export function rabiesPepPlan({
  category = 'I',
  previouslyVaccinated = false,
  immunocompromised = false,
  daysSinceExposure = 0,
  lowRiskAnimal = false,
  noExposureSelected = false,
} = {}) {
  const actions = [];
  const schedule = [];
  let tone = 'good';
  let headline = 'No post-exposure prophylaxis indicated';

  // Wound care applies to every category above I and is the single most
  // effective intervention available.
  if (category !== 'I') {
    actions.push('Immediate and thorough washing of every wound and of any site that contacted saliva, for a minimum of 15 minutes, with soap and running water.');
    actions.push('After washing, apply a virucidal preparation: povidone-iodine or alcohol. This measurably reduces transmission risk and is not optional.');
    actions.push('Do not suture wounds primarily if it can be avoided. If suturing is necessary, infiltrate rabies immunoglobulin into and around the wound first and use loose, widely spaced sutures.');
    actions.push('Assess tetanus prophylaxis and antibiotic cover for the bite separately — rabies PEP does not address either.');
  }

  if (noExposureSelected) {
    headline = 'No exposure selected';
    tone = 'neutral';
    actions.length = 0;
    actions.push('Select the exposure type above. A plan cannot be produced from no input.');
  } else if (category === 'I') {
    headline = 'Category I — no PEP required if the history is reliable';
    tone = 'good';
    actions.push('Wash the contacted skin. No vaccine and no immunoglobulin are indicated for Category I exposure.');
    actions.push('This conclusion depends entirely on the skin being genuinely intact. Any doubt about a break in the skin, any bat contact, and any mucous-membrane contact moves the person to Category III.');
  } else if (lowRiskAnimal && category !== 'III') {
    headline = 'Small rodent or lagomorph bite — PEP usually unnecessary';
    tone = 'good';
    actions.push('Small rodents and lagomorphs almost never carry rabies and almost never transmit it. In most countries no PEP is indicated after such a bite.');
    actions.push('Confirm the local position: national guidance varies, and this calculator cannot know your jurisdiction.');
  } else {
    if (previouslyVaccinated) {
      headline = 'Category II/III in a previously vaccinated person — two booster doses, no immunoglobulin';
      tone = 'warn';
      schedule.push({ day: 0, action: 'One full IM dose of cell-culture rabies vaccine (deltoid; anterolateral thigh in infants). Never into the gluteal region.' });
      schedule.push({ day: 3, action: 'One full IM dose.' });
      actions.push('Rabies immunoglobulin is NOT given to previously vaccinated people, regardless of category. Giving it adds nothing and consumes a scarce product.');
    } else {
      if (category === 'II') {
        headline = 'Category II — vaccine only';
        tone = 'warn';
      } else {
        headline = 'Category III — vaccine plus rabies immunoglobulin';
        tone = 'bad';
      }

      schedule.push({ day: 0, action: 'First IM dose of cell-culture vaccine, plus immunoglobulin if Category III.' });
      schedule.push({ day: 3, action: 'Second IM dose.' });
      schedule.push({ day: 7, action: 'Third IM dose.' });
      schedule.push({ day: 14, action: 'Fourth IM dose (Essen 4-dose IM regimen).' });
      if (immunocompromised) {
        schedule.push({ day: 28, action: 'Fifth IM dose. Immunocompromised people receive the 5-dose Essen regimen and should have serology checked 2-4 weeks after the series.' });
      }

      actions.push('Alternative regimens are equally valid and often cheaper: the Zagreb 2-1-1 IM schedule (two deltoid doses on day 0, one each on days 7 and 21) and the updated Thai Red Cross 2-site intradermal schedule (days 0, 3, 7, 28). Intradermal schedules use roughly a fifth of the vaccine volume and must never be given at the same site as immunoglobulin.');

      if (category === 'III') {
        actions.push('Rabies immunoglobulin (RIG) is indicated and must be infiltrated into and around every wound, with any remainder given IM at a site distant from the vaccine. Dose: 20 IU/kg for human RIG, 40 IU/kg for equine RIG. Weight-based, not wound-based.');
        actions.push('RIG is useful even if the person presents late: it can be given up to day 7 after the first vaccine dose. After day 7 the vaccine has already provoked an active response and RIG is no longer recommended.');
      }
      if (immunocompromised) {
        actions.push('Immunocompromised status is not a contraindication to rabies PEP — there is none. It does mean the 5-dose regimen and post-series serology.');
      }
    }

    actions.push(daysSinceExposure > 0
      ? `Exposure was ${daysSinceExposure} day(s) ago. PEP remains indicated at any interval before the onset of symptoms — there is no cutoff after which it becomes pointless. Start it now rather than reasoning about how late it is.`
      : 'Start PEP today. Incubation is usually 2-3 months but ranges from under a week to over a year, and the window closes the moment symptoms begin.');
    actions.push('Once clinical rabies appears the disease is almost universally fatal. Every decision on this page exists to prevent that point being reached.');
  }

  return {
    headline,
    tone,
    category,
    previouslyVaccinated,
    immunocompromised,
    daysSinceExposure,
    actions: actions.filter(Boolean),
    schedule,
    animalObservation:
      'If the biting animal is a healthy, observable dog, cat or ferret, it can be confined and observed for 10 days. PEP should still be started immediately rather than delayed for the observation; if the animal remains healthy at day 10, or laboratory testing of the animal is negative, the series can be discontinued.',
  };
}

/**
 * Tetanus prophylaxis. Two questions decide everything: is the wound clean and
 * minor, and has the person completed a 3-dose primary series (and when was
 * the last dose)?
 */
export function tetanusProphylaxis({
  woundTypeId = 'clean-minor',
  completedPrimarySeries = true,
  yearsSinceLastDose = null,
  tdapAvailable = true,
} = {}) {
  const wound = WOUND_TYPES.find((w) => w.id === woundTypeId) ?? WOUND_TYPES[0];
  const highRisk = wound.highRisk;
  const threshold = highRisk ? 5 : 10;

  const vaccine = tdapAvailable
    ? 'Tdap (preferred if the person has not previously received a pertussis-containing booster as an adult) or Td'
    : 'Td';

  let action = 'No tetanus prophylaxis required';
  let tig = false;
  let tone = 'good';
  let reasoning = '';

  if (!completedPrimarySeries || yearsSinceLastDose == null) {
    action = 'Give a tetanus-toxoid-containing vaccine now and complete the primary series';
    tig = true;
    tone = 'bad';
    reasoning = completedPrimarySeries
      ? 'The interval since the last dose is unknown, which is treated as an incomplete series — unknown is never assumed to be up to date.'
      : 'Fewer than three documented doses means no reliable antitoxin immunity, so passive protection with tetanus immune globulin is required in addition to active immunisation.';
  } else if (yearsSinceLastDose >= threshold) {
    action = `Give a booster dose of ${vaccine}`;
    tig = false;
    tone = 'warn';
    reasoning = `Last dose ${yearsSinceLastDose} year(s) ago, which is at or beyond the ${threshold}-year threshold that applies to ${highRisk ? 'a high-risk wound' : 'a clean, minor wound'}.`;
  } else {
    action = 'No tetanus toxoid needed for this wound';
    tig = false;
    tone = 'good';
    reasoning = `Last dose ${yearsSinceLastDose} year(s) ago, inside the ${threshold}-year threshold for ${highRisk ? 'a high-risk wound' : 'a clean, minor wound'}, with a documented complete primary series.`;
  }

  return {
    woundLabel: wound.label,
    highRisk,
    threshold,
    action,
    tig,
    tigDose: tig ? 'Tetanus immune globulin 250 IU IM, at a site distant from the vaccine' : null,
    tone,
    reasoning,
    note: highRisk
      ? 'High-risk wounds also need thorough debridement and removal of devitalised tissue and foreign material — prophylaxis does not substitute for wound care.'
      : 'Clean, minor wounds still need irrigation. The 10-year threshold is a prophylaxis rule, not a wound-care rule.',
  };
}
