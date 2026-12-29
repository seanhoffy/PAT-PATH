// Comparable fingerprint of a model's inputs (Stages 1-3 form + Stages 4-9
// funnel state), used to tell whether the calculator holds unsaved changes
// relative to the run saved in History (Task list item 27).
import { normalizeObject } from './firebaseHelpers';
import { initialFunnelState } from '../components/funnel/useFunnelReducer';

// Shape a funnel object the way the live reducer holds it: a saved model's
// stage6/stage8 are merged over the current defaults on restore (see
// useFunnelReducer), and the saved copy carries a derived effectiveDemand
// the live state doesn't. Without this, an untouched saved model would
// always read as "changed".
const normalizeFunnel = (funnel) => {
    if (!funnel) return null;
    // eslint-disable-next-line no-unused-vars
    const { effectiveDemand, ...rest } = funnel;
    const defaults = initialFunnelState();
    return {
        ...rest,
        stage6: { ...defaults.stage6, ...rest.stage6 },
        stage8: { ...defaults.stage8, ...rest.stage8 },
    };
};

export const modelSnapshotKey = (inputs, funnel) =>
    JSON.stringify(normalizeObject({ inputs: inputs || null, funnel: normalizeFunnel(funnel) }));
