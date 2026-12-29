import { Table, TableBody, TableRow, TableCell, Typography } from '@mui/material';
import TableHeaderRow from './TableHeaderRow';
import { formatRate } from '../../utils/funnelCalculations';

const ROW_KEY_TO_STAGE = { D: 'stage4', E: 'stage5', F: 'stage6', G: 'stage7' };

const boundCell = (bounds, rowKey, bound) => {
    const stageKey = ROW_KEY_TO_STAGE[rowKey];
    const raw = stageKey ? bounds?.[stageKey]?.[bound] : null;
    const formatted = formatRate(raw);
    return formatted !== null ? `${formatted}%` : '—';
};

// Read-only funnel row table (Stage 3 output through Effective demand).
// Shared by the live Inputs Recap and the History page's saved-model cards
// so both render identically off the same data shape. `bounds` (from
// getStageInputBounds) is optional — omit it to hide the Low/High columns
// (and, with them, the "Input Values you Provided" supertitle, which has
// nothing to span without them).
// `stage6SplitFootnote` (from getStage6SplitFootnote), if present, is shown
// as a left-justified asterisked footnote below the table rather than its
// own row — "Can afford" gets a matching asterisk so it's clear which row
// it explains.
const FunnelRowsTable = ({ rows, bounds, stage6SplitFootnote, condition = 'MDD' }) => (
    <>
        <Table size="small">
            <TableHeaderRow
                columns={bounds
                    ? ['Stage', 'Lower Bound', 'Base Case', 'Upper Bound', `People with ${condition} Retained (Calculated)`]
                    : ['Stage', 'Base Case', `People with ${condition} Retained (Calculated)`]}
                superHeader={bounds ? { label: 'Input Values you Provided', startIndex: 1, span: 3 } : undefined}
            />
            <TableBody>
                {rows.map((row) => (
                    <TableRow key={row.key}>
                        <TableCell>{row.stage}{row.key === 'F' && stage6SplitFootnote ? '*' : ''}</TableCell>
                        {bounds && <TableCell>{boundCell(bounds, row.key, 'low')}</TableCell>}
                        <TableCell>{formatRate(row.rate) !== null ? `${formatRate(row.rate)}%` : '—'}</TableCell>
                        {bounds && <TableCell>{boundCell(bounds, row.key, 'high')}</TableCell>}
                        <TableCell>{Number(row.n).toLocaleString()}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
        {stage6SplitFootnote && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'left', mt: 1 }}>
                *{stage6SplitFootnote}
            </Typography>
        )}
    </>
);

export default FunnelRowsTable;
