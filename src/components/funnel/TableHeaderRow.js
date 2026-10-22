import { TableHead, TableRow, TableCell } from '@mui/material';
import { COLORS } from '../../constants/colors';

// Shared dark-header-row treatment for the funnel section's read-only
// tables, matching the spec document's own table styling. `columns` is an
// array of header cell labels (use '' for a blank leading column, e.g. a
// radio-button column with no header text).
//
// `superHeader` (optional): { label, startIndex, span } — adds a second row
// above the normal column labels with one spanning cell (e.g. "% that can
// afford" over adjacent Base Case / Range columns), blank elsewhere. Used by
// every table that has both a Base Case and a Range column.
const TableHeaderRow = ({ columns, superHeader }) => (
    <TableHead>
        {superHeader && (
            <TableRow sx={{ backgroundColor: COLORS.primary }}>
                {columns.map((col, index) => {
                    if (index === superHeader.startIndex) {
                        const divider = '1px solid rgba(255, 255, 255, 0.4)';
                        return (
                            <TableCell
                                key={`super-${index}`}
                                colSpan={superHeader.span}
                                sx={{
                                    color: COLORS.white, fontWeight: 'bold', textAlign: 'center', pb: 0.5,
                                    borderBottom: divider,
                                    // Explicit on both sides — the labeled
                                    // cell always gets its own dividers,
                                    // regardless of whether its blank
                                    // neighbor draws one (it doesn't). Left
                                    // isn't covered by the shared theme's
                                    // borderRight-only convention, and the
                                    // theme's default right divider is too
                                    // faint to read against this dark header.
                                    borderLeft: divider,
                                    borderRight: divider,
                                }}
                            >
                                {superHeader.label}
                            </TableCell>
                        );
                    }
                    if (index > superHeader.startIndex && index < superHeader.startIndex + superHeader.span) {
                        return null;
                    }
                    // No label lives above this column, so no vertical
                    // column divider between it and its blank neighbor —
                    // but the horizontal row divider underneath still runs
                    // the full width, same as the labeled cell's.
                    return (
                        <TableCell
                            key={`super-blank-${index}`}
                            sx={{ backgroundColor: COLORS.primary, borderBottom: '1px solid rgba(255, 255, 255, 0.4)', borderRight: 'none' }}
                        />
                    );
                })}
            </TableRow>
        )}
        <TableRow sx={{ backgroundColor: COLORS.primary }}>
            {columns.map((col, index) => (
                <TableCell key={`${col}-${index}`} sx={{ color: COLORS.white, fontWeight: 'bold', textAlign: 'center' }}>
                    {col}
                </TableCell>
            ))}
        </TableRow>
    </TableHead>
);

export default TableHeaderRow;
