import { Paper, Box, Typography, TextField, Table, TableBody, TableRow, TableCell, FormControl, InputLabel, Select, MenuItem, Alert } from '@mui/material';
import { NumericFormat } from 'react-number-format';
import ProbabilityTypeTag from './ProbabilityTypeTag';
import Callout from './Callout';
import TableHeaderRow from './TableHeaderRow';
import SourcesList from './SourcesList';
import FunnelPlot from './FunnelPlot';
import { isOverHundred, isOutOfBounds } from '../../utils/funnelCalculations';
import { requiredFieldSx } from '../../constants/colors';
import {
    STAGE4_LABEL,
    STAGE4_CONTEXT_DEFAULTS,
    STAGE4_REFERENCE_ROW,
    STAGE4_HELPER_TEXT,
    STAGE4_SOURCES,
    AWARENESS_INTEREST_CONTEXTS,
    AWARENESS_INTEREST_CONTEXT_HELPER_TEXT,
    PROBABILITY_TYPES,
    PERCENT_OVER_100_ERROR,
    BOUNDS_ORDER_ERROR,
    BOUNDS_EXPLAINER,
} from '../../constants/funnelDefaults';
import { withTerms } from '../common/Terms';

const CONTEXT_ROW_LABELS = {
    progressiveUrban: 'Progressive / Urban',
    moderateMixed: 'Moderate / Mixed',
    conservativeRural: 'Conservative / Rural',
};

// Stage 4 — Awareness ("Who knows this therapy exists?"). Independent.
const StageAwareness = ({ value, low, high, awarenessInterestContext, filledFromLabel, onContextChange, onChange, onRangeChange, previewRows }) => {
    const hasPercentOver100 = [value, low, high].some(isOverHundred);
    const baseOutOfBounds = isOutOfBounds(low, value, high);

    return (
        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
            <Box display="flex" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="h5">Awareness</Typography>
                <ProbabilityTypeTag type={PROBABILITY_TYPES.INDEPENDENT} />
            </Box>
            <Typography variant="subtitle1" fontWeight="bold" color="text.secondary" sx={{ mb: 2 }}>
                “Who knows this therapy exists?”
            </Typography>

            <FormControl sx={{ mb: 1, minWidth: 320 }}>
                <InputLabel id="awareness-interest-context-label">Awareness / Interest context</InputLabel>
                <Select
                    labelId="awareness-interest-context-label"
                    label="Awareness / Interest context"
                    value={awarenessInterestContext}
                    onChange={(e) => onContextChange('awarenessInterest', e.target.value)}
                >
                    {AWARENESS_INTEREST_CONTEXTS.map(({ key, label }) => (
                        <MenuItem key={key} value={key}>{label}</MenuItem>
                    ))}
                </Select>
            </FormControl>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {AWARENESS_INTEREST_CONTEXT_HELPER_TEXT}
            </Typography>

            <Typography variant="subtitle2" fontWeight="bold" sx={{ mt: 2, mb: 1 }}>
                Table A — Context-Driven Awareness Estimates
            </Typography>
            <Table size="small">
                <TableHeaderRow columns={['Context', 'Aware', 'Rationale anchor', 'Source']} />
                <TableBody>
                    {Object.entries(STAGE4_CONTEXT_DEFAULTS).map(([key, row]) => (
                        <TableRow key={key} selected={key === awarenessInterestContext}>
                            <TableCell>{CONTEXT_ROW_LABELS[key]}</TableCell>
                            <TableCell>{row.range}</TableCell>
                            <TableCell>{withTerms(row.rationale)}</TableCell>
                            <TableCell>{row.source || '—'}</TableCell>
                        </TableRow>
                    ))}
                    <TableRow>
                        <TableCell>{STAGE4_REFERENCE_ROW.label}</TableCell>
                        <TableCell>{STAGE4_REFERENCE_ROW.range}</TableCell>
                        <TableCell>{withTerms(STAGE4_REFERENCE_ROW.rationale)}</TableCell>
                        <TableCell>{STAGE4_REFERENCE_ROW.source || '—'}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>

            <Callout>{STAGE4_HELPER_TEXT}</Callout>

            <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                {STAGE4_LABEL}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {BOUNDS_EXPLAINER}
            </Typography>
            <Box display="flex" justifyContent="center" gap={2} sx={{ mb: 0.5 }}>
                <Box>
                    <Typography variant="caption" color="text.secondary" display="block">Lower Bound</Typography>
                    <NumericFormat
                        customInput={TextField}
                        suffix=" %"
                        decimalScale={2}
                        value={low}
                        onValueChange={(values) => onRangeChange('low', values.value === '' ? '' : values.floatValue)}
                        inputProps={{ 'aria-label': `${STAGE4_LABEL} — lower bound`, style: { textAlign: 'center' } }}
                        sx={{ width: 70 }}
                    />
                </Box>
                <Box>
                    <Typography variant="caption" color="text.secondary" display="block">Base Case</Typography>
                    <NumericFormat
                        customInput={TextField}
                        suffix=" %"
                        decimalScale={2}
                        value={value}
                        onValueChange={(values) => onChange(values.value === '' ? '' : values.floatValue)}
                        inputProps={{ 'aria-label': STAGE4_LABEL, style: { textAlign: 'center' } }}
                        sx={{ width: 70, ...requiredFieldSx(value === '' || value === null || value === undefined) }}
                    />
                </Box>
                <Box>
                    <Typography variant="caption" color="text.secondary" display="block">Upper Bound</Typography>
                    <NumericFormat
                        customInput={TextField}
                        suffix=" %"
                        decimalScale={2}
                        value={high}
                        onValueChange={(values) => onRangeChange('high', values.value === '' ? '' : values.floatValue)}
                        inputProps={{ 'aria-label': `${STAGE4_LABEL} — upper bound`, style: { textAlign: 'center' } }}
                        sx={{ width: 70 }}
                    />
                </Box>
            </Box>
            {filledFromLabel && (
                <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ mb: 1 }}>
                    Filled from {filledFromLabel}. Edit as needed.
                </Typography>
            )}
            {hasPercentOver100 && (
                <Alert severity="error" sx={{ mb: 2 }}>{PERCENT_OVER_100_ERROR}</Alert>
            )}
            {baseOutOfBounds && (
                <Alert severity="error" sx={{ mb: 2 }}>{BOUNDS_ORDER_ERROR}</Alert>
            )}

            {previewRows?.length > 1 && <FunnelPlot rows={previewRows} title="Results so far" />}

            <SourcesList sources={STAGE4_SOURCES} />
        </Paper>
    );
};

export default StageAwareness;
