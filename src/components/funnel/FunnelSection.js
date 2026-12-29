import { useEffect, useMemo, useState } from 'react';
import { Box, Typography, Alert, Paper } from '@mui/material';
import { COLORS } from '../../constants/colors';
import MethodsPreamble from './MethodsPreamble';
import FunnelInputSelector from './FunnelInputSelector';
import StageAwareness from './StageAwareness';
import StageInterest from './StageInterest';
import StageAfford from './StageAfford';
import StageGeographic from './StageGeographic';
import StageCapacity from './StageCapacity';
import InputsRecapTable from './InputsRecapTable';
import ScenarioExplorerTable from './ScenarioExplorerTable';
import DemandDistributionChart from './DemandDistributionChart';
import SensitivityTornadoChart from './SensitivityTornadoChart';
import Callout from './Callout';
import ContextFillDialog from '../dialogs/ContextFillDialog';
import { useFunnelReducer } from './useFunnelReducer';
import { deriveFunnelCore, buildFunnelScenario, applyCapacityCapToScenario, getFunnelInputErrors, buildPartialFunnelRows, validateFunnelRequiredStages, getStageInputBounds, getStage6SplitFootnote, getContextFillValues, contextFillWouldOverwrite, stageMatchesContextFill } from '../../utils/funnelCalculations';
import { AWARENESS_INTEREST_CONTEXTS, GEOGRAPHIC_ACCESS_CONTEXTS } from '../../constants/funnelDefaults';

const CONTEXT_LISTS = {
    awarenessInterest: AWARENESS_INTEREST_CONTEXTS,
    geographicAccess: GEOGRAPHIC_ACCESS_CONTEXTS,
};
const CONTEXT_STAGE_NAMES = {
    awarenessInterest: 'Awareness and Interest',
    geographicAccess: 'Geographic Accessibility',
};
// Amber that stays readable on the dark-blue results banner.
const CAP_ON_COLOR = '#FFC266';

const contextLabel = (dropdown, key) => CONTEXT_LISTS[dropdown].find((c) => c.key === key)?.label;

// Top-level container for Stages 4-9. Owns the reducer and composes every
// cross-cutting piece and stage subcomponent. Lifts its whole state upward
// via onFunnelStateChange, mirroring the results/setResults lifted-state
// pattern already used elsewhere in the app.
const FunnelSection = ({ cellValues, onFunnelStateChange, initialState }) => {
    const [state, dispatch] = useFunnelReducer(initialState);
    // A bucket pick waiting on the "replace your values?" dialog (W1).
    const [pendingContextFill, setPendingContextFill] = useState(null);

    // Picking a bucket fills its stages' values; if that would overwrite
    // numbers the user typed, ask first.
    const handleContextChange = (dropdown, value) => {
        const fill = getContextFillValues(dropdown, value);
        if (contextFillWouldOverwrite(state, fill)) {
            setPendingContextFill({ dropdown, value, fill });
        } else {
            dispatch({ type: 'APPLY_CONTEXT_FILL', dropdown, value, fill });
        }
    };

    // "Filled from <bucket>. Edit as needed." shows while a stage still
    // holds exactly its selected bucket's values.
    const filledFromLabel = (dropdown, stage) => {
        const key = state.contexts[dropdown];
        const fill = getContextFillValues(dropdown, key)[stage];
        return stageMatchesContextFill(state[stage], fill) ? contextLabel(dropdown, key) : null;
    };

    const {
        funnelInputN,
        condition,
        capApplied,
        funnelRows,
        effectiveDemand,
        displayedEffectiveDemand,
        capacityN,
        capacityRounded,
        capacityReady,
        exceedsCapacity,
        stage8Capacity,
    } = deriveFunnelCore(state, cellValues);

    // Task list item 1: while any stage shows an input error, results are
    // withheld entirely — the Monte Carlo doesn't run and no figures show.
    const inputErrors = getFunnelInputErrors(state);
    const hasInputErrors = inputErrors.length > 0;

    // The Monte Carlo simulation (100,000 iterations) is the expensive part
    // of Stage 9 — memoized on just the pieces that feed it, so editing a
    // Stage 8 capacity field (or anything else) doesn't rerun it. Each of
    // stage4-7/scenario keeps a stable object reference across unrelated
    // dispatches (the reducer only replaces the slice it actually touches),
    // so reference equality here is sufficient — no need to list every field.
    const rawScenario = useMemo(
        () => (hasInputErrors ? null : buildFunnelScenario(funnelInputN, state)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [funnelInputN, hasInputErrors, state.funnelInputSelection, state.stage4, state.stage5, state.stage6, state.stage7, state.scenario]
    );
    // Task list item 2: one cap, applied to every effective-demand figure.
    const scenario = applyCapacityCapToScenario(rawScenario, capApplied, capacityN);

    const requiredValidation = validateFunnelRequiredStages(state);
    const funnelReady = requiredValidation.isValid;
    const stageInputBounds = getStageInputBounds(state);

    // Live "Results so far" preview under each of Stages 4-7 — each bounded
    // to its own stage (never shows a later stage's bar even if that one's
    // already filled in too), per buildPartialFunnelRows.
    const stage4PreviewRows = buildPartialFunnelRows(funnelInputN, state, 'stage4');
    const stage5PreviewRows = buildPartialFunnelRows(funnelInputN, state, 'stage5');
    const stage6PreviewRows = buildPartialFunnelRows(funnelInputN, state, 'stage6');
    const stage7PreviewRows = buildPartialFunnelRows(funnelInputN, state, 'stage7');

    const capacityShown = capacityReady && state.stage8.facilitators !== '' && state.stage8.facilitators !== null && state.stage8.facilitators !== undefined;

    useEffect(() => {
        if (!onFunnelStateChange) return;
        onFunnelStateChange(state, {
            funnelInputN,
            funnelRows,
            effectiveDemand,
            displayedEffectiveDemand,
            capacityN,
            exceedsCapacity,
            stage8Capacity,
            scenario,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state, funnelInputN]);

    return (
        <Box sx={{ mt: 4 }}>
            <Typography variant="h4" sx={{ mb: 1, textAlign: 'center' }}>
                Demand Funnel
            </Typography>
            <Typography
                variant="subtitle1"
                color="text.secondary"
                sx={{ mb: 3, fontStyle: 'bold', textAlign: 'center', maxWidth: '860px', mx: 'auto' }}
            >
                This next section narrows the raw prevalence estimate down to a realistic annual utilization
                number by applying real world funnel factors including: <strong>awareness, interest, affordability,
                    geographic access, and provider capacity</strong>.
            </Typography>

            <MethodsPreamble />

            <Callout>
                You will need to provide plausible estimates for these values in your location.
                Reference info and typical ranges are provided if needed. Required fields are shaded light blue until you fill them in.
            </Callout>

            <ContextFillDialog
                open={!!pendingContextFill}
                bucketLabel={pendingContextFill && contextLabel(pendingContextFill.dropdown, pendingContextFill.value)}
                stageNames={pendingContextFill && CONTEXT_STAGE_NAMES[pendingContextFill.dropdown]}
                onUseBucket={() => {
                    dispatch({ type: 'APPLY_CONTEXT_FILL', ...pendingContextFill });
                    setPendingContextFill(null);
                }}
                onKeepMine={() => {
                    dispatch({ type: 'SET_CONTEXT', dropdown: pendingContextFill.dropdown, value: pendingContextFill.value });
                    setPendingContextFill(null);
                }}
                onClose={() => setPendingContextFill(null)}
            />

            <FunnelInputSelector
                cellValues={cellValues}
                selection={state.funnelInputSelection}
                onChange={(value) => dispatch({ type: 'SET_FUNNEL_INPUT_SELECTION', value })}
            />

            <StageAwareness
                value={state.stage4.value}
                low={state.stage4.low}
                high={state.stage4.high}
                awarenessInterestContext={state.contexts.awarenessInterest}
                filledFromLabel={filledFromLabel('awarenessInterest', 'stage4')}
                onContextChange={handleContextChange}
                onChange={(value) => dispatch({ type: 'SET_STAGE_VALUE', stage: 'stage4', value })}
                onRangeChange={(bound, value) => dispatch({ type: 'SET_STAGE_RANGE', stage: 'stage4', bound, value })}
                previewRows={stage4PreviewRows}
            />

            <StageInterest
                value={state.stage5.value}
                low={state.stage5.low}
                high={state.stage5.high}
                awarenessInterestContext={state.contexts.awarenessInterest}
                filledFromLabel={filledFromLabel('awarenessInterest', 'stage5')}
                onChange={(value) => dispatch({ type: 'SET_STAGE_VALUE', stage: 'stage5', value })}
                onRangeChange={(bound, value) => dispatch({ type: 'SET_STAGE_RANGE', stage: 'stage5', bound, value })}
                previewRows={stage5PreviewRows}
            />

            <StageAfford
                stage6={state.stage6}
                hoursIndividual={state.stage8.hoursIndividual}
                hoursGroup={state.stage8.hoursGroup}
                onRowFieldChange={(row, field, value) => dispatch({ type: 'SET_STAGE6_ROW_FIELD', row, field, value })}
                onSplitChange={(value) => dispatch({ type: 'SET_STAGE6_SPLIT', value })}
                onClearRow={(row) => dispatch({ type: 'CLEAR_STAGE6_ROW', row })}
                previewRows={stage6PreviewRows}
            />

            <StageGeographic
                value={state.stage7.value}
                low={state.stage7.low}
                high={state.stage7.high}
                geographicAccessContext={state.contexts.geographicAccess}
                filledFromLabel={filledFromLabel('geographicAccess', 'stage7')}
                onContextChange={handleContextChange}
                onChange={(value) => dispatch({ type: 'SET_STAGE_VALUE', stage: 'stage7', value })}
                onRangeChange={(bound, value) => dispatch({ type: 'SET_STAGE_RANGE', stage: 'stage7', bound, value })}
                previewRows={stage7PreviewRows}
            />

            <StageCapacity
                stage8={state.stage8}
                pctIndividual={state.stage6.pctIndividual}
                effectiveDemand={effectiveDemand}
                displayedEffectiveDemand={displayedEffectiveDemand}
                capacityN={capacityN}
                capacityReady={capacityReady}
                exceedsCapacity={exceedsCapacity}
                onFieldChange={(field, value) => dispatch({ type: 'SET_STAGE8_FIELD', field, value })}
                onApplyCap={() => dispatch({ type: 'APPLY_CAPACITY_CAP' })}
                onRemoveCap={() => dispatch({ type: 'REMOVE_CAPACITY_CAP' })}
            />

            <Typography variant="h5" sx={{ mt: 4 }}>
                Effective Demand
            </Typography>
            <Typography variant="subtitle1" fontWeight="bold" color="text.secondary" sx={{ mb: 2 }}>
                “Your realistic annual utilization estimate.”
            </Typography>
            {hasInputErrors ? (
                <Alert severity="error" sx={{ mb: 3 }}>
                    Results are hidden until the input errors in {inputErrors.join(', ')} are fixed.
                </Alert>
            ) : funnelReady ? (
                <>
                    <Paper
                        elevation={3}
                        sx={{
                            p: 4,
                            mb: 3,
                            textAlign: 'center',
                            backgroundColor: COLORS.primary,
                            color: COLORS.white,
                            borderRadius: 2,
                        }}
                    >
                        <Typography variant="overline" sx={{ letterSpacing: 2, opacity: 0.85 }}>
                            Effective Demand
                        </Typography>
                        <Box display="flex" alignItems="center" justifyContent="center" gap={3}>
                            <Box sx={{ minWidth: 90 }}>
                                <Typography variant="caption" sx={{ opacity: 0.85, display: 'block' }}>
                                    10th percentile
                                </Typography>
                                <Typography variant="h6" fontWeight="bold">
                                    {Number(scenario.conservative.effectiveDemand || 0).toLocaleString()}
                                </Typography>
                            </Box>
                            <Typography variant="h2" fontWeight="bold" sx={{ lineHeight: 1.1 }}>
                                {Number(displayedEffectiveDemand || 0).toLocaleString()}
                                <Typography component="span" variant="h5" sx={{ ml: 1, opacity: 0.85 }}>
                                    /yr
                                </Typography>
                            </Typography>
                            <Box sx={{ minWidth: 90 }}>
                                <Typography variant="caption" sx={{ opacity: 0.85, display: 'block' }}>
                                    90th percentile
                                </Typography>
                                <Typography variant="h6" fontWeight="bold">
                                    {Number(scenario.optimistic.effectiveDemand || 0).toLocaleString()}
                                </Typography>
                            </Box>
                        </Box>
                        {/* Capacity is a qualifier on the demand figure, not a second
                            headline. It turns amber while the capacity cap is on. */}
                        <Box
                            sx={{
                                mt: 2,
                                pt: 1.5,
                                borderTop: '1px solid rgba(255, 255, 255, 0.25)',
                                color: capApplied ? CAP_ON_COLOR : 'inherit',
                            }}
                        >
                            <Typography variant="body1" sx={{ opacity: capApplied ? 1 : 0.85 }}>
                                Estimated provider capacity:{' '}
                                <strong>{capacityShown ? `${capacityRounded.toLocaleString()}/yr` : '—'}</strong>
                                {!capacityShown && ' (complete Provider Capacity to see this)'}
                            </Typography>
                            {capApplied && (
                                <Typography variant="body2">
                                    Capacity cap on: the demand and both percentiles above, Table G and the chart below are all limited to capacity.
                                </Typography>
                            )}
                        </Box>
                    </Paper>

                    <InputsRecapTable funnelRows={funnelRows} bounds={stageInputBounds} stage6SplitFootnote={getStage6SplitFootnote(state.stage6)} condition={condition} />

                    {!scenario.hasSimulationVariance && (
                        <Alert severity="info" sx={{ mb: 3 }}>
                            The 10th and 90th percentiles currently equal the base case. Add a Lower/Upper Bound to any stage above to see a realistic spread.
                        </Alert>
                    )}

                    <ScenarioExplorerTable scenario={scenario} capApplied={capApplied} />

                    <DemandDistributionChart
                        simulationRuns={scenario.simulationRuns}
                        cap={capApplied ? scenario.cap : null}
                        conservative={scenario.conservative}
                        moderate={scenario.moderate}
                        optimistic={scenario.optimistic}
                    />

                    {scenario.hasSimulationVariance && (
                        <SensitivityTornadoChart
                            tornado={scenario.tornado}
                            pointEstimate={scenario.uncappedBaseCase}
                            capApplied={capApplied}
                        />
                    )}
                </>
            ) : (
                <Alert severity="info" sx={{ mb: 3 }}>
                    Final Results requires completing all required data entry.
                </Alert>
            )}
        </Box>
    );
};

export default FunnelSection;
