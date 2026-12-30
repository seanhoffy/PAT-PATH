// Pure calculation functions for the Stages 4-9 demand funnel.
// No React/DOM references so these are reusable across the on-screen components,
// the PDF export, and (if ever added) tests.

import {
    STAGE8_SITE_MODE_SITE_BY_SITE,
    STAGE4_CONTEXT_DEFAULTS,
    STAGE5_CONTEXT_DEFAULTS,
    STAGE7_CONTEXT_DEFAULTS,
} from '../constants/funnelDefaults';
import { runFunnelSimulation } from './monteCarlo';

const isBlank = (v) => v === '' || v === null || v === undefined || Number.isNaN(Number(v));

// Which stages each context dropdown fills, and from which bucket table.
const CONTEXT_FILL_SOURCES = {
    awarenessInterest: { stage4: STAGE4_CONTEXT_DEFAULTS, stage5: STAGE5_CONTEXT_DEFAULTS },
    geographicAccess: { stage7: STAGE7_CONTEXT_DEFAULTS },
};

// Parses a bucket's display range ('55–65%' or a single '47%') into numeric
// bounds. A single-value bucket gets low = high = value, which the Monte
// Carlo treats identically to blank bounds (zero variance).
const parseRangeLabel = (range, fallback) => {
    const nums = String(range ?? '').match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
    if (nums.length === 0) return { low: fallback, high: fallback };
    return { low: nums[0], high: nums[nums.length - 1] };
};

/**
 * Base/lower/upper values a context bucket fills in (W1), keyed by stage:
 * e.g. getContextFillValues('awarenessInterest', 'progressiveUrban') →
 * { stage4: { value: 60, low: 55, high: 65 }, stage5: { value: 52, low: 50, high: 55 } }.
 * Returns {} for a blank or unknown bucket.
 */
export const getContextFillValues = (dropdown, contextKey) => {
    const sources = CONTEXT_FILL_SOURCES[dropdown] || {};
    const fill = {};
    Object.entries(sources).forEach(([stage, table]) => {
        const row = table[contextKey];
        if (!row) return;
        fill[stage] = { value: row.value, ...parseRangeLabel(row.range, row.value) };
    });
    return fill;
};

/**
 * True when the user has typed something into any field a bucket would
 * fill, and it differs from what the bucket would put there — i.e. filling
 * would overwrite their own numbers, so ask first.
 */
export const contextFillWouldOverwrite = (funnelState, fill) =>
    Object.entries(fill).some(([stage, values]) =>
        ['value', 'low', 'high'].some((field) => {
            const current = funnelState?.[stage]?.[field];
            return !isBlank(current) && Number(current) !== values[field];
        })
    );

/** True when a stage's current values exactly match the bucket's fill. */
export const stageMatchesContextFill = (stageState, fillValues) =>
    !!fillValues && ['value', 'low', 'high'].every((field) =>
        !isBlank(stageState?.[field]) && Number(stageState[field]) === fillValues[field]
    );

/**
 * True for any entered (non-blank) value over 100 — shared by every % field
 * across Stages 4-9 so "can't exceed 100%" validation reads identically
 * everywhere instead of each stage re-deriving its own check.
 */
export const isOverHundred = (v) => !isBlank(v) && (Number(v) > 100 || Number(v) < 0);

/**
 * True when a Base Case falls outside its own Lower/Upper Bound — shared by
 * every Low/Base/High triple across Stages 4-9. Only fires once all three
 * are entered (a partially-filled range isn't a violation yet).
 */
export const isOutOfBounds = (low, base, high) => !isBlank(low) && !isBlank(base) && !isBlank(high)
    && (Number(base) < Number(low) || Number(base) > Number(high));

/**
 * Stage-by-stage input errors (Task list item 1). Mirrors exactly what each
 * stage component flags on screen — a % outside 0-100, or a Base Case outside
 * its own Lower/Upper Bound — so results can be withheld until every visible
 * error is cleared. Returns the display names of the stages with errors.
 */
export const getFunnelInputErrors = (funnelState) => {
    if (!funnelState) return [];
    const errors = [];
    const simpleStage = (key, name) => {
        const { value, low, high } = funnelState[key] || {};
        if ([value, low, high].some(isOverHundred) || isOutOfBounds(low, value, high)) errors.push(name);
    };
    simpleStage('stage4', 'Awareness');
    simpleStage('stage5', 'Interest');
    const s6 = funnelState.stage6 || {};
    const ind = s6.individual || {};
    const grp = s6.group || {};
    if ([s6.pctIndividual, ind.pct, ind.low, ind.high, grp.pct, grp.low, grp.high].some(isOverHundred)
        || isOutOfBounds(ind.low, ind.pct, ind.high)
        || isOutOfBounds(grp.low, grp.pct, grp.high)) {
        errors.push('Can Afford');
    }
    simpleStage('stage7', 'Geographic Accessibility');
    return errors;
};

/**
 * 'TRD' when the funnel starts from a TRD cell, else 'MDD' — drives the
 * population labels in the funnel plot and recap tables (Task list item 4).
 */
export const conditionForSelection = (selection) => (String(selection || '').endsWith('TRD') ? 'TRD' : 'MDD');

/**
 * Percent retained relative to the prior stage's N, rounded to 1 decimal place.
 * Callers pass UNROUNDED counts (Task list item 25) — computing from rounded
 * counts showed e.g. "69.7% of prior" for a 70% input on small populations.
 */
const pctOfPrior = (n, prior) => {
    if (!prior || prior <= 0) return 0;
    return Math.round((n / prior) * 1000) / 10;
};

/**
 * Display rounding for a percentage rate (2 decimal places) — applied at
 * render time only, never to the internal simulation math, so precision is
 * unaffected. Simulated rates in particular are raw triangular-distribution
 * draws (e.g. 42.19104629996875) and must never be shown unrounded.
 */
export const formatRate = (rate) => {
    if (rate === null || rate === undefined || Number.isNaN(Number(rate))) return null;
    return Math.round(Number(rate) * 100) / 100;
};

/**
 * One-line summary of Stage 6's Individual/Group split and price tiers.
 * Shared by the History page and the PDF export. Degrades to per-arm-only
 * text if the split hasn't been entered yet, rather than crashing on blanks.
 */
export const stage6SummaryLabel = (stage6) => {
    if (!stage6) return '—';
    const { individual, group, pctIndividual } = stage6;
    const armLabel = (armName, row, pct) => {
        const priceText = !isBlank(row?.price) ? `$${Number(row.price).toLocaleString()}` : '—';
        const baseText = formatRate(row?.pct) !== null ? `${formatRate(row.pct)}%` : '—';
        const pctText = pct === null ? '—' : `${pct}%`;
        return `${pctText} ${armName} @ ${priceText} (Base Case ${baseText})`;
    };
    if (isBlank(pctIndividual)) {
        return `Individual @ ${formatRate(individual?.pct) ?? '—'}% / Group @ ${formatRate(group?.pct) ?? '—'}%`;
    }
    const indivSplit = Number(pctIndividual);
    return `${armLabel('individual', individual, indivSplit)} · ${armLabel('group', group, 100 - indivSplit)}`;
};

/**
 * Footnote tying the Inputs Recap table's asterisked "Can afford" row back
 * to the Individual/Group split entered above Table C. Returns null until
 * the split itself has been entered, so the caller can omit the asterisk
 * and footnote entirely rather than showing a dangling reference.
 */
export const getStage6SplitFootnote = (stage6) => {
    const { pctIndividual } = stage6 || {};
    if (isBlank(pctIndividual)) return null;

    const indivSplit = Number(pctIndividual);
    const groupSplit = 100 - indivSplit;
    return `Based on ${indivSplit}% individual vs ${groupSplit}% group split you inputted above Table C.`;
};

/**
 * Chain-multiply Stage 4-7 percentages against a starting N (the selected
 * Stage-3 2x2 cell value, per CC-1). Always recomputes top-to-bottom from
 * raw inputs rather than patching incrementally.
 */
export const computeFunnelChain = (startN, { stage4, stage5, stage6, stage7 }) => {
    const base = Number(startN) || 0;
    const d = base * ((Number(stage4) || 0) / 100);
    const e = d * ((Number(stage5) || 0) / 100);
    const f = e * ((Number(stage6) || 0) / 100);
    const g = f * ((Number(stage7) || 0) / 100);
    return {
        D: Math.round(d),
        E: Math.round(e),
        F: Math.round(f),
        G: Math.round(g),
        raw: { C: base, D: d, E: e, F: f, G: g },
    };
};

/**
 * Build the funnel row list (Stage-3 output through Effective Demand) plus the
 * final effective-demand figure, for a given starting N and set of Stage 4-7
 * percentages. Shared by the Inputs Recap, the Scenario Explorer, and the
 * funnel plot so row-shaping logic lives in exactly one place.
 */
export const buildFunnelRows = (startN, percents, condition = 'MDD') => {
    const base = Number(startN) || 0;
    const chain = computeFunnelChain(base, percents);
    const { raw } = chain;

    const rows = [
        {
            key: 'C',
            stage: `Population with ${condition}`,
            type: 'base',
            rate: null,
            n: Math.round(base),
            pctOfPrior: null,
        },
        {
            key: 'D',
            stage: 'Awareness',
            type: 'independent',
            rate: percents.stage4,
            n: chain.D,
            pctOfPrior: pctOfPrior(raw.D, raw.C),
        },
        {
            key: 'E',
            stage: 'Interest',
            type: 'conditional',
            rate: percents.stage5,
            n: chain.E,
            pctOfPrior: pctOfPrior(raw.E, raw.D),
        },
        {
            key: 'F',
            stage: 'Can afford',
            type: 'conditional',
            rate: percents.stage6,
            n: chain.F,
            pctOfPrior: pctOfPrior(raw.F, raw.E),
        },
        {
            key: 'G',
            stage: 'Geographic Accessibility',
            type: 'conditional',
            rate: percents.stage7,
            n: chain.G,
            pctOfPrior: pctOfPrior(raw.G, raw.F),
        },
    ];

    return { rows, effectiveDemand: chain.G };
};

/**
 * Build (or recompute) one Scenario Explorer column. Conservative/Optimistic
 * vary only Stage 4-7 percentages; the starting N (Stage 1-3 base) is shared
 * across all three columns per the agreed scope.
 */
export const buildScenarioColumn = (startN, percents, condition) => buildFunnelRows(startN, percents, condition);

/**
 * Stage 8 — capacity check. Independent of the funnel chain; never multiplies
 * into it. All blending happens in the hours domain (clients-per-FTE is a
 * reciprocal quantity — averaging it directly across the individual/group
 * split would be mathematically wrong; see Marseille et al. 2023 sourcing
 * notes). Internal math is kept at full precision; callers round for display.
 *
 * `pctIndividual` is sourced from Stage 6's % Individual/Group split (it's
 * only entered there, not in stage8 itself) — passed in explicitly so this
 * function doesn't need to know which stage owns the field.
 */
export const computeStage8Capacity = (stage8, pctIndividual) => {
    const headcount = Number(stage8?.facilitators) || 0;
    const conversionFactor = Number(stage8?.conversionFactor) || 0;
    const fte = headcount * conversionFactor;

    // Deliberately undefaulted — while blank, no implicit split (not 50%,
    // not a stale prior value) is substituted; the provider arm simply does
    // not compute.
    const providerReady = !isBlank(pctIndividual);
    let blendedHours = null;
    let clientsPerFTE = null;
    let providerCapacity = null;

    if (providerReady) {
        const pct = Number(pctIndividual) / 100;
        const hoursIndividual = Number(stage8.hoursIndividual) || 0;
        const hoursGroup = Number(stage8.hoursGroup) || 0;
        blendedHours = pct * hoursIndividual + (1 - pct) * hoursGroup;

        const annualHoursPerFTE = Number(stage8.annualHoursPerFTE) || 0;
        clientsPerFTE = blendedHours > 0 ? annualHoursPerFTE / blendedHours : 0;
        providerCapacity = fte * clientsPerFTE;
    }

    // Site-by-site mode: rows are grouped {count, clientsPerSite} entries
    // (e.g. "1 site @ 30/yr", "5 sites @ 50/yr avg") rather than one program-
    // wide average — only rows with both fields filled contribute.
    const siteMode = stage8?.siteMode === STAGE8_SITE_MODE_SITE_BY_SITE
        ? STAGE8_SITE_MODE_SITE_BY_SITE
        : 'program';

    let sitesFilled = false;
    let siteCapacity = null;
    let totalSites = null;

    if (siteMode === STAGE8_SITE_MODE_SITE_BY_SITE) {
        const rows = (stage8?.siteGroups || []).filter((row) => !isBlank(row?.count) && !isBlank(row?.clientsPerSite));
        sitesFilled = rows.length > 0;
        if (sitesFilled) {
            siteCapacity = rows.reduce((sum, row) => sum + (Number(row.count) || 0) * (Number(row.clientsPerSite) || 0), 0);
            totalSites = rows.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
        }
    } else {
        sitesFilled = !isBlank(stage8?.sites);
        if (sitesFilled) {
            siteCapacity = (Number(stage8.sites) || 0) * (Number(stage8.clientsPerSite) || 0);
            totalSites = Number(stage8.sites) || 0;
        }
    }

    // Take the minimum of the two arms rather than multiplying constraints,
    // to limit double-counting the workforce/site interaction (a facilitator
    // with no room to work in has a low effective FTE, i.e. the two arms are
    // not fully independent).
    let capacity = null;
    let bindingArm = null; // 'workforce' | 'sites'
    if (providerReady) {
        if (sitesFilled) {
            capacity = Math.min(providerCapacity, siteCapacity);
            bindingArm = providerCapacity <= siteCapacity ? 'workforce' : 'sites';
        } else {
            capacity = providerCapacity;
            bindingArm = 'workforce';
        }
    }

    // A capacity figure only means something once the user has actually
    // entered a headcount and FTE conversion factor. Blank is "not entered",
    // not zero facilitators — a typed 0 still counts as entered.
    const capacityEntered = providerReady && !isBlank(stage8?.facilitators) && !isBlank(stage8?.conversionFactor);

    return { fte, blendedHours, clientsPerFTE, providerCapacity, siteCapacity, totalSites, capacity, bindingArm, providerReady, capacityEntered, sitesFilled, siteMode };
};

export const capacityExceeded = (finalFunnelN, capacityN) => {
    return (Number(finalFunnelN) || 0) > (Number(capacityN) || 0);
};

/**
 * Whether Stage 6 has everything it needs — the split, plus each row's own
 * Base Case, except a row weighted at exactly 0% (the other row entered at
 * 100%), which is greyed out and cleared in the UI, so its Base Case no
 * longer feeds the blend and isn't required either. Single source of truth
 * for both validateFunnelRequiredStages and buildPartialFunnelRows' preview
 * cutoff, so the two can't silently drift apart on what "filled" means.
 */
const isStage6Filled = (stage6) => {
    const splitPct = isBlank(stage6?.pctIndividual) ? null : Number(stage6.pctIndividual);
    if (splitPct === null) return false;
    const individualRequired = splitPct !== 0;
    const groupRequired = splitPct !== 100;
    return (!individualRequired || !isBlank(stage6?.individual?.pct))
        && (!groupRequired || !isBlank(stage6?.group?.pct));
};

/**
 * Stages 4-7 are required for the funnel chain to mean anything; Stage 8
 * (capacity) is an independent, optional capacity check. Used to gate the
 * on-screen funnel display and to block saving/downloading an incomplete
 * model.
 */
export const validateFunnelRequiredStages = (funnelState) => {
    if (
        isBlank(funnelState?.stage4?.value)
        || isBlank(funnelState?.stage5?.value)
        || !isStage6Filled(funnelState?.stage6)
        || isBlank(funnelState?.stage7?.value)
    ) {
        return { isValid: false, message: 'Please complete Awareness, Interest, Afford, and Geographic Accessibility before saving or downloading.' };
    }
    const inputErrors = getFunnelInputErrors(funnelState);
    if (inputErrors.length > 0) {
        return { isValid: false, hasInputErrors: true, message: `Please fix the input errors in ${inputErrors.join(', ')} before saving or downloading.` };
    }
    return { isValid: true };
};

/**
 * Whether Stage 8 has enough input to compute a capacity figure. The sole
 * gate is the % Individual/Group split (entered in Stage 6) — headcount/
 * conversion factor being blank still yields a valid (zero) FTE and
 * capacity, not an "incomplete" state.
 */
export const isStage8Complete = (pctIndividual) => !isBlank(pctIndividual);

/**
 * Resolves Stage 6's Individual and Group Base Case %'s into one effective %
 * (the real funnel input for Stage 6) via a weighted average using the %
 * Individual/Group split. A blank split degrades to 0% individual (i.e. the
 * Group % alone) rather than crashing on a never-migrated saved object.
 */
export const getStage6Value = (stage6) => {
    const splitPct = isBlank(stage6?.pctIndividual) ? 0 : Number(stage6.pctIndividual);
    const individualPct = Number(stage6?.individual?.pct) || 0;
    const groupPct = Number(stage6?.group?.pct) || 0;
    return (splitPct / 100) * individualPct + ((100 - splitPct) / 100) * groupPct;
};

const FUNNEL_STAGE_ORDER = ['stage4', 'stage5', 'stage6', 'stage7'];
const STAGE_DISPLAY_NAMES = { stage4: 'Awareness', stage5: 'Interest', stage6: 'Can Afford', stage7: 'Geographic Accessibility' };

const isStageFilled = (funnelState, key) => {
    if (key === 'stage6') return isStage6Filled(funnelState?.stage6);
    return !isBlank(funnelState?.[key]?.value);
};

/**
 * Funnel bar-chart rows for "however far the user has actually filled in,
 * up through `upToKey`" — Population plus one bar per stage in order,
 * stopping at the first stage (within that cap) that isn't fully entered
 * yet. Powers the live "Results so far" preview shown under each of Stages
 * 4-7; unlike buildFunnelRows, a blank stage omits its bar entirely rather
 * than silently treating it as 0%.
 */
export const buildPartialFunnelRows = (startN, funnelState, upToKey) => {
    const cutoff = FUNNEL_STAGE_ORDER.indexOf(upToKey);
    const percents = {};
    const erroredStages = getFunnelInputErrors(funnelState);
    for (let i = 0; i <= cutoff; i++) {
        const key = FUNNEL_STAGE_ORDER[i];
        if (!isStageFilled(funnelState, key)) break;
        // A stage showing an input error gets no bar (Task list item 1).
        if (erroredStages.includes(STAGE_DISPLAY_NAMES[key])) break;
        percents[key] = key === 'stage6' ? getStage6Value(funnelState.stage6) : Number(funnelState[key].value);
    }
    const filledCount = Object.keys(percents).length;
    const { rows } = buildFunnelRows(startN, percents, conditionForSelection(funnelState?.funnelInputSelection));
    return rows.slice(0, 1 + filledCount);
};

/**
 * The base case (Moderate column) always reflects the live Stage 4-7 inputs.
 * Older saved models may still carry `scenario.moderateOverrides` from when
 * the Scenario Explorer cells were editable; it's deliberately ignored.
 */
export const getModeratePercents = (funnelState) => ({
    stage4: funnelState.stage4.value,
    stage5: funnelState.stage5.value,
    stage6: getStage6Value(funnelState.stage6),
    stage7: funnelState.stage7.value,
});

// Fixed forever once shipped — changing it would reshuffle every
// never-migrated legacy model's Conservative/Optimistic on next view.
const LEGACY_SIMULATION_SEED = 42;

const toRangeTriple = (modeValue, low, high) => {
    const mode = Number(modeValue) || 0;
    let numLow = isBlank(low) ? mode : Number(low);
    let numHigh = isBlank(high) ? mode : Number(high);
    if (numLow > numHigh) [numLow, numHigh] = [numHigh, numLow];
    return { low: numLow, mode, high: numHigh };
};

/**
 * Single choke point for the Monte Carlo Scenario Explorer's input ranges —
 * every consumer (live reducer render, PDF export, History page) goes
 * through this. A missing/blank range degrades to low = high = mode, so that
 * stage contributes zero variance rather than throwing on a raw,
 * never-migrated saved object.
 *
 * Stage 6 is compound rather than a flat {low,mode,high} like the other
 * three stages: Individual and Group each keep their own range, sampled
 * independently every run and blended by the fixed % Individual/Group split
 * (see runFunnelSimulation) — that's what "weighted-average the final %
 * output of Can afford" means applied per simulated run, not just to the
 * point estimate.
 */
export const getFunnelSimulationRanges = (funnelState, moderatePercents) => {
    const stage6 = funnelState.stage6 || {};
    const splitWeight = (isBlank(stage6.pctIndividual) ? 0 : Number(stage6.pctIndividual)) / 100;

    const stage6Ranges = {
        individual: toRangeTriple(stage6.individual?.pct, stage6.individual?.low, stage6.individual?.high),
        group: toRangeTriple(stage6.group?.pct, stage6.group?.low, stage6.group?.high),
        splitWeight,
    };

    return {
        stage4: toRangeTriple(moderatePercents.stage4, funnelState.stage4?.low, funnelState.stage4?.high),
        stage5: toRangeTriple(moderatePercents.stage5, funnelState.stage5?.low, funnelState.stage5?.high),
        stage6: stage6Ranges,
        stage7: toRangeTriple(moderatePercents.stage7, funnelState.stage7?.low, funnelState.stage7?.high),
    };
};

export const getFunnelSimulationSeed = (funnelState) =>
    (isBlank(funnelState?.scenario?.seed) ? LEGACY_SIMULATION_SEED : Number(funnelState.scenario.seed));

/**
 * Raw, as-entered Low/High bounds for Stages 4-7 (no mode-defaulting, unlike
 * getFunnelSimulationRanges) — for display in the Inputs Recap, where a blank
 * bound should show as blank, not silently collapse to the point estimate.
 *
 * Stage 6's bound is the Individual/Group arms' own Low/High blended by the
 * % Individual/Group split, so the single "Can afford" row still shows one
 * coherent Lower/Upper Bound pair. A row with no explicit Low/High falls back to its
 * own Base Case % (degenerate bound), matching toRangeTriple's behavior. A
 * row weighted at 0% (greyed out, cleared) contributes nothing regardless of
 * its own value, so it doesn't block the blend the way a genuinely-missing
 * value on the weighted-in row still does — the other row's bound is used
 * directly.
 */
export const getStageInputBounds = (funnelState) => {
    const stage6 = funnelState?.stage6 || {};
    const boundOrNull = (v) => (isBlank(v) ? null : Number(v));
    const splitPct = isBlank(stage6.pctIndividual) ? null : Number(stage6.pctIndividual);
    const blendBound = (bound) => {
        if (splitPct === null) return null;
        const indivWeight = splitPct / 100;
        const groupWeight = (100 - splitPct) / 100;
        const indivVal = stage6.individual?.[bound] ?? stage6.individual?.pct;
        const groupVal = stage6.group?.[bound] ?? stage6.group?.pct;
        if ((indivWeight > 0 && isBlank(indivVal)) || (groupWeight > 0 && isBlank(groupVal))) return null;
        return indivWeight * (isBlank(indivVal) ? 0 : Number(indivVal)) + groupWeight * (isBlank(groupVal) ? 0 : Number(groupVal));
    };
    return {
        stage4: { low: boundOrNull(funnelState?.stage4?.low), high: boundOrNull(funnelState?.stage4?.high) },
        stage5: { low: boundOrNull(funnelState?.stage5?.low), high: boundOrNull(funnelState?.stage5?.high) },
        stage6: { low: blendBound('low'), high: blendBound('high') },
        stage7: { low: boundOrNull(funnelState?.stage7?.low), high: boundOrNull(funnelState?.stage7?.high) },
    };
};

/**
 * Buckets simulated effective-demand outcomes into `bucketCount` equal-width
 * bins for the distribution histogram.
 */
export const buildHistogramBuckets = (sortedRuns, bucketCount = 25, cap = null) => {
    // Optional capacity cap (Task list item 2): min() keeps the order sorted.
    const values = sortedRuns.map((r) => (cap === null || cap === undefined ? r.effectiveDemand : Math.min(r.effectiveDemand, cap)));
    const min = values[0] ?? 0;
    const max = values[values.length - 1] ?? 0;
    const width = (max - min) / bucketCount || 1;
    const buckets = Array.from({ length: bucketCount }, (_, i) => ({
        rangeStart: min + i * width,
        rangeEnd: min + (i + 1) * width,
        count: 0,
    }));
    values.forEach((v) => {
        const idx = Math.min(bucketCount - 1, Math.floor((v - min) / width));
        buckets[idx].count += 1;
    });
    return buckets;
};

/**
 * Converts the Stage 1-3 base results (the "Potential Demand" 2x2 grid) into
 * the { trialMDD, realMDD, trialTRD, realTRD } shape CC-1's selector expects.
 * This is the funnel's starting N — Stage 1-3 output is used directly, with
 * no further user-adjustable percentage layered on top.
 */
export const cellValuesFromResults = (results) => ({
    trialMDD: Number(results?.trial?.MDD) || 0,
    realMDD: Number(results?.real?.MDD) || 0,
    trialTRD: Number(results?.trial?.TRD) || 0,
    realTRD: Number(results?.real?.TRD) || 0,
});

/**
 * The cheap half of Stage 9's display derivation: the real funnel chain
 * (Stage 3 output through Effective Demand) and the Stage 8 capacity check.
 * Split out from deriveFunnelDisplay so the live app (FunnelSection) can
 * recompute this on every render without also re-running the expensive
 * Monte Carlo simulation below.
 */
export const deriveFunnelCore = (funnelState, cellValues) => {
    if (!funnelState) return null;

    const funnelInputN = Number(cellValues?.[funnelState.funnelInputSelection]) || 0;
    const stage6Value = getStage6Value(funnelState.stage6);
    const livePercents = {
        stage4: funnelState.stage4.value,
        stage5: funnelState.stage5.value,
        stage6: stage6Value,
        stage7: funnelState.stage7.value,
    };
    const condition = conditionForSelection(funnelState.funnelInputSelection);
    const { rows: funnelRows, effectiveDemand } = buildFunnelRows(funnelInputN, livePercents, condition);

    const stage8Capacity = computeStage8Capacity(funnelState.stage8, funnelState.stage6?.pctIndividual);
    // Capacity is only compared (warning, cap) once it has actually been
    // entered — a blank headcount must never read as zero capacity, or the
    // cap would pull demand to 0. While not entered, the cap has no effect.
    const capacityReady = stage8Capacity.capacityEntered;
    const capacityN = capacityReady ? (stage8Capacity.capacity ?? 0) : 0;
    const exceedsCapacity = capacityReady && capacityExceeded(effectiveDemand, capacityN);
    // Clamp rather than substitute: the cap should only ever pull the
    // displayed figure DOWN toward capacity, never show a stale capacity
    // number that's now higher than the (recalculated) real demand. Also
    // require capacityReady: a legacy saved model may have capacityCapApplied
    // true under the OLD field shape, where capacityN now resolves to 0 (no
    // pctIndividual to compute from) — without this guard the clamp would
    // wrongly zero out that model's displayed demand instead of just falling
    // back to the uncapped figure.
    // capacityN (the site/workforce capacity check) is not itself rounded to
    // a whole number, unlike effectiveDemand — round the clamped result so a
    // capacity-bound figure never displays fractional clients.
    const displayedEffectiveDemand = Math.round((funnelState.stage8.capacityCapApplied && capacityReady)
        ? Math.min(capacityN, effectiveDemand)
        : effectiveDemand);

    return {
        funnelInputN,
        condition,
        capApplied: !!(funnelState.stage8.capacityCapApplied && capacityReady),
        funnelRows,
        effectiveDemand,
        displayedEffectiveDemand,
        capacityN,
        capacityRounded: Math.round(capacityN),
        capacityReady,
        exceedsCapacity,
        stage8Capacity,
    };
};

const correlation = (xs, ys) => {
    const n = xs.length;
    if (n === 0) return 0;
    const mx = xs.reduce((sum, x) => sum + x, 0) / n;
    const my = ys.reduce((sum, y) => sum + y, 0) / n;
    let num = 0;
    let dx2 = 0;
    let dy2 = 0;
    for (let i = 0; i < n; i++) {
        const dx = xs[i] - mx;
        const dy = ys[i] - my;
        num += dx * dy;
        dx2 += dx * dx;
        dy2 += dy * dy;
    }
    const denom = Math.sqrt(dx2 * dy2);
    return denom > 0 ? num / denom : 0;
};

const STAGE_ROW_KEYS = { stage4: 'D', stage5: 'E', stage6: 'F', stage7: 'G' };

/**
 * Sensitivity ("tornado") analysis — restored per Task list item 31 after
 * its removal in ade4f28. Two things are computed differently and combined:
 *  - low/high bar ends: hold the other three stages at their base case and
 *    evaluate only the low/high endpoints of one stage's own range — matches
 *    the methodology memo's own chart.
 *  - pctOfSwing ("share of uncertainty"): a variance decomposition over the
 *    full simulation — the squared Pearson correlation (R²) between each
 *    stage's sampled rate and the run's effective demand, normalized so the
 *    four shares sum to 100%. This reproduces the memo's reported shares
 *    (a plain swing-width ratio does not).
 *
 * Stage 6 is compound (Individual + Group arms) and is collapsed to one
 * equivalent triple via the split weight, so Can afford reads as one bar.
 * Always computed on uncapped demand: it shows what drives the funnel's
 * uncertainty, which the capacity cap would otherwise flatten.
 */
export const computeTornadoSensitivity = (startN, ranges, simulationRuns) => {
    const stageMeta = [
        { key: 'stage4', label: 'Awareness' },
        { key: 'stage5', label: 'Interest' },
        { key: 'stage6', label: 'Can afford' },
        { key: 'stage7', label: 'Geographic Accessibility' },
    ];
    const stage6Blend = (field) => ranges.stage6.splitWeight * ranges.stage6.individual[field]
        + (1 - ranges.stage6.splitWeight) * ranges.stage6.group[field];
    const effectiveRanges = {
        ...ranges,
        stage6: { low: stage6Blend('low'), mode: stage6Blend('mode'), high: stage6Blend('high') },
    };

    const basePercents = Object.fromEntries(stageMeta.map(({ key }) => [key, effectiveRanges[key].mode]));
    const outcomes = simulationRuns.map((r) => r.effectiveDemand);

    const results = stageMeta.map(({ key, label }) => {
        const lowN = buildFunnelRows(startN, { ...basePercents, [key]: effectiveRanges[key].low }).effectiveDemand;
        const highN = buildFunnelRows(startN, { ...basePercents, [key]: effectiveRanges[key].high }).effectiveDemand;

        const rowKey = STAGE_ROW_KEYS[key];
        const sampledRates = simulationRuns.map((r) => Number(r.rows.find((row) => row.key === rowKey).rate) || 0);
        const rSquared = correlation(sampledRates, outcomes) ** 2;

        return { key, label, low: Math.min(lowN, highN), high: Math.max(lowN, highN), swing: Math.abs(highN - lowN), rSquared };
    });

    const totalRSquared = results.reduce((sum, r) => sum + r.rSquared, 0) || 1;
    return results
        .map((r) => ({ ...r, pctOfSwing: Math.round((r.rSquared / totalRSquared) * 1000) / 10 }))
        .sort((a, b) => b.pctOfSwing - a.pctOfSwing);
};

/**
 * The expensive half: the Monte Carlo Scenario Explorer (100,000-iteration
 * simulation). Depends only on funnelInputN and Stages 4-7 (plus the
 * simulation seed) — never on Stage 8 — so callers that re-render on every
 * keystroke (FunnelSection) can memoize this separately and skip it
 * entirely when, say, a Stage 8 capacity field changes.
 */
export const buildFunnelScenario = (funnelInputN, funnelState) => {
    const moderatePercents = getModeratePercents(funnelState);
    const moderate = buildFunnelRows(funnelInputN, moderatePercents, conditionForSelection(funnelState.funnelInputSelection));

    // Monte Carlo Scenario Explorer: a pure, seeded function of
    // (startN, ranges, seed) — reopening a saved model with nothing edited
    // reproduces byte-identical Conservative/Optimistic automatically, no
    // stored snapshot needed. A model with no ranges at all (every existing
    // saved model today) degrades to low === high === mode per stage, so
    // every simulated run is identical and conservative/optimistic come out
    // exactly equal to moderate — never null, never a crash.
    const simulationRanges = getFunnelSimulationRanges(funnelState, moderatePercents);
    const simulationSeed = getFunnelSimulationSeed(funnelState);
    const simulation = runFunnelSimulation(funnelInputN, simulationRanges, simulationSeed, 100000, buildFunnelRows);
    // stage6 is compound (Individual + Group arms), not a flat {low,high}
    // like the other three — check both arms for variance.
    const hasSimulationVariance = ['stage4', 'stage5', 'stage7']
        .some((key) => simulationRanges[key].low !== simulationRanges[key].high)
        || simulationRanges.stage6.individual.low !== simulationRanges.stage6.individual.high
        || simulationRanges.stage6.group.low !== simulationRanges.stage6.group.high;

    const tornado = computeTornadoSensitivity(funnelInputN, simulationRanges, simulation.sorted);

    return {
        conservative: simulation.conservative,
        moderate,
        optimistic: simulation.optimistic,
        simulationRuns: simulation.sorted,
        hasSimulationVariance,
        tornado,
        // Uncapped base case, for the tornado's reference line.
        uncappedBaseCase: moderate.effectiveDemand,
    };
};

/**
 * Task list item 2: with the capacity cap on, every effective-demand figure —
 * base case, 10th and 90th percentiles, Table G and the histogram — is
 * capped at capacity, so they all describe the same quantity. Capping each
 * percentile is identical to capping every simulated run and then taking
 * the percentile (min(·, cap) is monotone), so this equals a draw-by-draw
 * cap. The histogram applies the same cap per run (see buildHistogramBuckets).
 * Returns the scenario unchanged when the cap is off.
 */
export const applyCapacityCapToScenario = (scenario, capApplied, capacityN) => {
    if (!scenario || !capApplied) return scenario;
    const cap = Math.round(Number(capacityN) || 0);
    const capColumn = (col) => ({ ...col, effectiveDemand: Math.min(col.effectiveDemand, cap) });
    return {
        ...scenario,
        conservative: capColumn(scenario.conservative),
        moderate: capColumn(scenario.moderate),
        optimistic: capColumn(scenario.optimistic),
        cap,
    };
};

/**
 * Given a raw funnel reducer state and the Stage-3 2x2 cell values, derive
 * every display-ready figure (funnel rows, effective demand, capacity check,
 * scenario columns). Shared by the PDF export and the History page — one-shot
 * consumers that don't need deriveFunnelCore/buildFunnelScenario split apart.
 * The live app (FunnelSection) calls those two directly instead, so it can
 * memoize the simulation separately from the cheap per-render math.
 */
export const deriveFunnelDisplay = (funnelState, cellValues) => {
    const core = deriveFunnelCore(funnelState, cellValues);
    if (!core) return null;
    const scenario = applyCapacityCapToScenario(
        buildFunnelScenario(core.funnelInputN, funnelState),
        core.capApplied,
        core.capacityN,
    );
    return { ...core, scenario };
};
