import { Paper, Box, Typography, TextField, Table, TableBody, TableRow, TableCell, Alert } from '@mui/material';
import { NumericFormat } from 'react-number-format';
import ProbabilityTypeTag from './ProbabilityTypeTag';
import Callout from './Callout';
import TableHeaderRow from './TableHeaderRow';
import SourcesList from './SourcesList';
import FunnelPlot from './FunnelPlot';
import { isOverHundred, isOutOfBounds } from '../../utils/funnelCalculations';
import { requiredFieldSx, COLORS } from '../../constants/colors';
import {
    STAGE5_LABEL,
    STAGE5_TABLE_B_HINT,
    STAGE4_5_COMBINED_TABLE,
    STAGE5_CAVEAT,
    STAGE5_SOURCES,
    PROBABILITY_TYPES,
    PERCENT_OVER_100_ERROR,
    BOUNDS_ORDER_ERROR,
} from '../../constants/funnelDefaults';
import { withTerms } from '../common/Terms';

// Stage 5 — Interest, Conditional on Awareness ("Among those who know about
// it, who would actually consider it?").
const StageInterest = ({ value, low, high, awarenessInterestContext, filledFromLabel, onChange, onRangeChange, previewRows }) => {
    const hasPercentOver100 = [value, low, high].some(isOverHundred);
    const baseOutOfBounds = isOutOfBounds(low, value, high);
    return (
        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
            <Box display="flex" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="h5">Interest</Typography>
                <ProbabilityTypeTag type={PROBABILITY_TYPES.CONDITIONAL} priorStages="Funnel Input, Awareness" />
            </Box>
            <Typography variant="subtitle1" fontWeight="bold" color="text.secondary" sx={{ mb: 2 }}>
                “Among those who know about it, who would actually consider it?”
            </Typography>

            <Typography variant="subtitle2" fontWeight="bold" sx={{ mt: 2, mb: 1 }}>
                Table B — Combined Awareness + Interest
            </Typography>
            <Table size="small">
                <TableHeaderRow columns={['Context', 'Aware', 'Interest Given Aware', 'Combined (reference only)', 'Rationale', 'Source']} />
                <TableBody>
                    {STAGE4_5_COMBINED_TABLE.map((row) => (
                        <TableRow key={row.context} selected={!!row.key && row.key === awarenessInterestContext}>
                            <TableCell>{row.context}</TableCell>
                            <TableCell sx={{ width: 110, whiteSpace: 'nowrap' }}>{row.aware}</TableCell>
                            <TableCell>{row.interestGivenAware}</TableCell>
                            <TableCell sx={{ width: 145, color: COLORS.neutralGray }}>{row.combined}</TableCell>
                            <TableCell>{withTerms(row.rationale)}</TableCell>
                            <TableCell>{row.source || '—'}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>

            <Callout>{STAGE5_CAVEAT}</Callout>

            <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                {STAGE5_LABEL}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {STAGE5_TABLE_B_HINT}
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
                        inputProps={{ 'aria-label': `${STAGE5_LABEL} — lower bound`, style: { textAlign: 'center' } }}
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
                        inputProps={{ 'aria-label': STAGE5_LABEL, style: { textAlign: 'center' } }}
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
                        inputProps={{ 'aria-label': `${STAGE5_LABEL} — upper bound`, style: { textAlign: 'center' } }}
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

            <SourcesList sources={STAGE5_SOURCES} />
        </Paper>
    );
};

export default StageInterest;
