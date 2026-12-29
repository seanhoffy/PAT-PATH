import { Paper, Typography, Table, TableBody, TableRow, TableCell } from '@mui/material';
import TableHeaderRow from './TableHeaderRow';
import Callout from './Callout';
import { STAGE9_MONTE_CARLO_EXPLAINER } from '../../constants/funnelDefaults';

// Stage 9, component 2 — Monte Carlo Simulation Results. Read-only: Lower
// Bound and Upper Bound are the 10th/90th percentile of a 100,000-run
// simulation over each stage's range (entered on the stage inputs above),
// Base Case is the point estimate carried through the same funnel math.
// Only the final Effective Demand figure is shown — the per-stage
// percentages that feed it are already visible above, in the stage inputs
// and the Inputs Recap table.
const ScenarioExplorerTable = ({ scenario, capApplied }) => (
    <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
        <Typography variant="h5" sx={{ mb: 2 }}>Monte Carlo Simulation Results</Typography>
        <Callout title="What is a Monte Carlo simulation?">{STAGE9_MONTE_CARLO_EXPLAINER}</Callout>
        <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 1 }}>
            Table G — Monte Carlo Simulation Results
        </Typography>
        <Table size="small">
            <TableHeaderRow columns={['Stage', 'Lower Bound', 'Base Case', 'Upper Bound']} />
            <TableBody>
                <TableRow>
                    <TableCell sx={{ fontWeight: 'bold' }}>Effective Demand (funnel){capApplied ? ', capped at capacity' : ''}</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>{Number(scenario.conservative.effectiveDemand).toLocaleString()}</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>{Number(scenario.moderate.effectiveDemand).toLocaleString()}</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>{Number(scenario.optimistic.effectiveDemand).toLocaleString()}</TableCell>
                </TableRow>
            </TableBody>
        </Table>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
            Lower Bound and Upper Bound reflect the{' '}
            <Typography component="span" variant="caption" fontWeight="bold">10th percentile</Typography> and{' '}
            <Typography component="span" variant="caption" fontWeight="bold">90th percentile</Typography> outcomes of a
            100,000-run Monte Carlo simulation over each stage&apos;s range entered above; Base Case reflects your point
            estimate carried through the same funnel math.
            {capApplied && ` With the capacity cap on, all three figures are limited to capacity (${Number(scenario.cap).toLocaleString()}/yr).`}
        </Typography>
    </Paper>
);

export default ScenarioExplorerTable;
