import { useReducer } from 'react';
import {
    DEFAULT_FUNNEL_INPUT_CELL,
    DEFAULT_AWARENESS_INTEREST_CONTEXT,
    DEFAULT_GEOGRAPHIC_ACCESS_CONTEXT,
} from '../../constants/funnelDefaults';
// Re-exported so existing imports of these two helpers from this module keep
// working; the canonical definitions live in funnelCalculations.js (shared
// with the PDF export and History page).
export { getStage6Value, getModeratePercents } from '../../utils/funnelCalculations';

export const initialFunnelState = () => ({
    contexts: {
        awarenessInterest: DEFAULT_AWARENESS_INTEREST_CONTEXT,
        geographicAccess: DEFAULT_GEOGRAPHIC_ACCESS_CONTEXT,
    },
    funnelInputSelection: DEFAULT_FUNNEL_INPUT_CELL,
    // Stage 4/5/6/7 start blank rather than pre-filled with our reference
    // estimates — the user should knowingly choose their own regional value,
    // not silently inherit it.
    stage4: { value: '', low: '', high: '' },
    stage5: { value: '', low: '', high: '' },
    // Table D — two fixed rows (not a selectable preset list). pctIndividual
    // is the % of the aware-and-interested population served under the
    // Individual price tier (Group is the remainder) — it also feeds Stage
    // 8's individual/group hours-per-client blend, so it's only entered here.
    stage6: {
        individual: { price: '', low: '', high: '', pct: '', comment: '' },
        group: { price: '', low: '', high: '', pct: '', comment: '' },
        pctIndividual: '',
    },
    stage7: { value: '', low: '', high: '' },
    stage8: {
        facilitators: '',          // headcount, blank default
        conversionFactor: 0.20,    // pre-filled, fully editable
        hoursIndividual: 29.6,     // Sunstone individual default
        hoursGroup: 20.2,          // Sunstone group-monitoring default
        annualHoursPerFTE: 1890,   // advanced, collapsed by default
        siteMode: 'program',       // Site check approach — 'program' (A) or 'siteBySite' (B)
        sites: '',                 // Option A, optional site check, blank default
        clientsPerSite: 275,       // Option A, Oregon observed default
        siteGroups: [{ id: 1, count: '', clientsPerSite: '' }], // Option B rows
        capacityCapApplied: false,
    },
    // Monte Carlo Scenario Explorer: seed is generated once, at model-creation
    // time, so the simulation (a pure function of startN/ranges/seed) always
    // reproduces the same Conservative/Optimistic on reload — no snapshot of
    // results needs to be stored. conservative/optimistic are no longer
    // manually-typed override maps.
    scenario: {
        seed: Math.floor(Math.random() * 2 ** 31),
    },
});

export const funnelReducer = (state, action) => {
    switch (action.type) {
        case 'SET_CONTEXT': {
            // Changes the selected bucket only (table highlight) — used when
            // the user chooses to keep their own values over the bucket's.
            const { dropdown, value } = action;
            return { ...state, contexts: { ...state.contexts, [dropdown]: value } };
        }

        case 'APPLY_CONTEXT_FILL': {
            // W1 (beta testing): picking a bucket fills its stages' base/
            // lower/upper values, which stay editable. Fields start blank and
            // nothing fills on load, so the values only ever come from a
            // bucket the user actively chose; FunnelSection asks before this
            // overwrites anything they typed.
            const { dropdown, value, fill } = action; // fill: { stage4: {value, low, high}, ... }
            const next = { ...state, contexts: { ...state.contexts, [dropdown]: value } };
            Object.entries(fill).forEach(([stage, values]) => {
                next[stage] = { ...state[stage], ...values };
            });
            return next;
        }

        case 'SET_FUNNEL_INPUT_SELECTION':
            return { ...state, funnelInputSelection: action.value };

        case 'SET_STAGE_VALUE': {
            const { stage, value } = action; // stage: 'stage4' | 'stage5' | 'stage7'
            // Preserve low/high — this used to reset to `{ value }` alone,
            // which silently dropped the Monte Carlo range on every edit.
            return { ...state, [stage]: { ...state[stage], value } };
        }

        case 'SET_STAGE_RANGE': {
            const { stage, bound, value } = action; // bound: 'low' | 'high'
            return { ...state, [stage]: { ...state[stage], [bound]: value } };
        }

        case 'SET_STAGE6_ROW_FIELD': {
            const { row, field, value } = action; // row: 'individual' | 'group'
            return {
                ...state,
                stage6: {
                    ...state.stage6,
                    [row]: { ...state.stage6[row], [field]: value },
                },
            };
        }

        case 'SET_STAGE6_SPLIT':
            return { ...state, stage6: { ...state.stage6, pctIndividual: action.value } };

        // Fired when a row's own split weight hits 0% (the other row is at
        // 100%) — its Price/Base Case/Range/Comment no longer mean anything
        // until the split changes back, so they're wiped rather than left
        // behind as stale, inactive values.
        case 'CLEAR_STAGE6_ROW': {
            const { row } = action; // row: 'individual' | 'group'
            return {
                ...state,
                stage6: {
                    ...state.stage6,
                    [row]: { price: '', low: '', high: '', pct: '', comment: '' },
                },
            };
        }

        // A cap left on while the headcount is blank is simply paused (see
        // deriveFunnelCore) and resumes once a number is re-entered —
        // switching it off here would drop it mid-edit, e.g. backspacing
        // "13" to type "12".
        case 'SET_STAGE8_FIELD':
            return { ...state, stage8: { ...state.stage8, [action.field]: action.value } };

        case 'APPLY_CAPACITY_CAP':
            return { ...state, stage8: { ...state.stage8, capacityCapApplied: true } };

        case 'REMOVE_CAPACITY_CAP':
            return { ...state, stage8: { ...state.stage8, capacityCapApplied: false } };

        default:
            return state;
    }
};

// If `restoredState` is provided (e.g. hydrated from Firestore autosave), it
// is used as the initial state directly rather than deriving fresh defaults.
// Stage 8 gets one exception: an old saved model's stage8 shape (facilitators/
// throughput/multiplier/capacityCapApplied only) is merged UNDER the new
// field defaults, so a resumed old model gets sensible values (conversionFactor
// 0.20, hoursIndividual 29.6, etc.) for fields it never had, while its old
// `facilitators` count and `capacityCapApplied` flag are preserved. Orphaned
// legacy keys (`throughput`, `multiplier`) simply ride along, unused.
//
// Stage 6 gets the same treatment: a pre-refactor saved model's stage6 shape
// (selectedRow/rowValues/userDefined, no individual/group/pctIndividual) is
// merged UNDER the new field defaults, so it resumes with blank Individual/
// Group rows instead of StageAfford crashing on `stage6.individual` being
// undefined. Its orphaned legacy keys ride along unused, same as stage8's.
export const useFunnelReducer = (restoredState) => useReducer(
    funnelReducer,
    undefined,
    () => {
        if (!restoredState) return initialFunnelState();
        return {
            ...restoredState,
            stage6: { ...initialFunnelState().stage6, ...restoredState.stage6 },
            stage8: { ...initialFunnelState().stage8, ...restoredState.stage8 },
        };
    }
);
