import { memo } from 'react';
import { Paper, Typography, Box } from '@mui/material';

// Matches the PDF's native bar-chart reconstruction of the funnel (see
// FunnelBarChart in pdf.js) so the on-screen and exported versions look
// identical — same labels, same gray trailing track, same solid fill color.
// Label and value sit beside the track rather than stacked above it, so the
// bar itself only needs to be ~72% as wide; each bar is centered within its
// own track so the tapering still reads as an actual funnel shape. Value
// gets a fixed width (not just flexShrink:0) — the base row has no "(X% of
// prior)" suffix, so without a fixed width its shorter text left extra room
// for flexShrink to hand to that row's track alone, making it wider than
// every row below it.
const FUNNEL_BAR_COLOR = '#c2410c';
const FUNNEL_TRACK_COLOR = '#eef1f5';

// Stage 9, component 3 — funnel plot. One tapering bar per funnel stage
// (Stage-3 output through Effective demand), driven by the Base Case column.
// Reused as the live "Results so far" preview under each of Stages 4-7
// (see buildPartialFunnelRows) with a shorter `rows` list and its own title.
const FunnelPlot = ({ rows, title = 'Funnel Plot (Base Case column)' }) => {
    const maxN = Number(rows?.[0]?.n) || 1;

    return (
        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
            <Typography variant="h5" sx={{ mb: 2 }}>{title}</Typography>
            <Box>
                {rows.map((row) => (
                    <Box key={row.key} sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1.5 }}>
                        <Typography variant="body2" sx={{ width: 190, flexShrink: 0 }}>{row.stage}</Typography>
                        <Box sx={{ flex: '0 1 72%', minWidth: 0, display: 'flex', justifyContent: 'center', height: 20, backgroundColor: FUNNEL_TRACK_COLOR, borderRadius: '3px' }}>
                            <Box sx={{ width: `${Math.min(100, (Number(row.n) / maxN) * 100)}%`, height: '100%', backgroundColor: FUNNEL_BAR_COLOR, borderRadius: '3px' }} />
                        </Box>
                        <Typography variant="body2" fontWeight="bold" sx={{ width: 200, flexShrink: 0, whiteSpace: 'nowrap' }}>
                            {Number(row.n).toLocaleString()}{row.pctOfPrior !== null ? ` (${row.pctOfPrior}% of prior)` : ''}
                        </Typography>
                    </Box>
                ))}
            </Box>
        </Paper>
    );
};

export default memo(FunnelPlot);
