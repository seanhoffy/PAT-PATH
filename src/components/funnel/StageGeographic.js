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
    STAGE7_LABEL,
    STAGE7_CONTEXT_DEFAULTS,
    STAGE7_MEDICAL_TOURISM_FOOTNOTE,
    STAGE7_VETERANS_NOTE,
    STAGE7_SOURCES,
    GEOGRAPHIC_ACCESS_CONTEXTS,
    GEOGRAPHIC_ACCESS_CONTEXT_HELPER_TEXT,
    PROBABILITY_TYPES,
    PERCENT_OVER_100_ERROR,
    BOUNDS_ORDER_ERROR,
} from '../../constants/funnelDefaults';
import { withTerms } from '../common/Terms';

const CONTEXT_ROW_LABELS = {
    progressiveUrban: 'Progressive / Urban',
    mixedUrbanSuburban: 'Mixed Urban / Suburban',
    mixedUrbanRural: 'Mixed Urban-Rural',
    conservativeRural: 'Conservative / Rural',
    optedOut: 'Opted-Out',
};

// Stage 7 — Geographic Accessibility, Conditional on Stages 4-6 ("Who can
// physically reach a provider?").
const StageGeographic = ({ value, low, high, geographicAccessContext, filledFromLabel, onContextChange, onChange, onRangeChange, previewRows }) => {
    const hasPercentOver100 = [value, low, high].some(isOverHundred);
    const baseOutOfBounds = isOutOfBounds(low, value, high);
    return (
        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
        <Box display="flex" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="h5">Geographic Accessibility</Typography>
            <ProbabilityTypeTag type={PROBABILITY_TYPES.CONDITIONAL} priorStages="Awareness, Interest, Afford" />
        </Box>
        <Typography variant="subtitle1" fontWeight="bold" color="text.secondary" sx={{ mb: 2 }}>
            “Who can physically reach a provider?”
        </Typography>

        <FormControl sx={{ mb: 1, minWidth: 320 }}>
            <InputLabel id="geographic-access-context-label">Geographic Access context</InputLabel>
            <Select
                labelId="geographic-access-context-label"
                label="Geographic Access context"
                value={geographicAccessContext}
                onChange={(e) => onContextChange('geographicAccess', e.target.value)}
            >
                {GEOGRAPHIC_ACCESS_CONTEXTS.map(({ key, label }) => (
                    <MenuItem key={key} value={key}>{label}</MenuItem>
                ))}
            </Select>
        </FormControl>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {GEOGRAPHIC_ACCESS_CONTEXT_HELPER_TEXT}
        </Typography>

        {geographicAccessContext === 'optedOut' && <Callout>{STAGE7_MEDICAL_TOURISM_FOOTNOTE}</Callout>}

        <Typography variant="subtitle2" fontWeight="bold" sx={{ mt: 2, mb: 1 }}>
            Table E — Geographic Accessibility
        </Typography>
        <Table size="small">
            <TableHeaderRow columns={['Setting', 'Default', 'Basis', 'Source']} />
            <TableBody>
                {Object.entries(STAGE7_CONTEXT_DEFAULTS).map(([key, row]) => (
                    <TableRow key={key} selected={key === geographicAccessContext}>
                        <TableCell>{CONTEXT_ROW_LABELS[key]}</TableCell>
                        <TableCell>{row.range}</TableCell>
                        <TableCell>{withTerms(row.basis)}</TableCell>
                        <TableCell>{row.source || '—'}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>

        <Callout title="Veterans / specific populations">{STAGE7_VETERANS_NOTE}</Callout>

        <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
            {STAGE7_LABEL}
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
                    inputProps={{ 'aria-label': `${STAGE7_LABEL} — lower bound`, style: { textAlign: 'center' } }}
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
                    inputProps={{ 'aria-label': STAGE7_LABEL, style: { textAlign: 'center' } }}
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
                    inputProps={{ 'aria-label': `${STAGE7_LABEL} — upper bound`, style: { textAlign: 'center' } }}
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

        <SourcesList sources={STAGE7_SOURCES} />
    </Paper>
    );
};

export default StageGeographic;
