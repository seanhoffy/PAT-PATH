import { memo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, LabelList, CartesianGrid } from 'recharts';
import { Paper, Typography, Box } from '@mui/material';
import { COLORS } from '../../constants/colors';
import useClearRechartsMeasurementSpan from './useClearRechartsMeasurementSpan';

// Sensitivity ("tornado") chart — restored per Task list item 31. One
// horizontal bar per funnel stage, spanning the Effective Demand reached when
// that stage alone moves across its Lower–Upper Bound range while the other
// three stay at their base case. Rows arrive sorted by share of uncertainty,
// so the biggest driver renders at the top.
const SensitivityTornadoChart = ({ tornado, pointEstimate, capApplied }) => {
    useClearRechartsMeasurementSpan();
    const data = tornado.map((row) => ({ ...row, range: row.high - row.low }));

    return (
        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
            <Typography variant="h5" sx={{ mb: 2 }}>Sensitivity (What Drives the Range)</Typography>
            <Box sx={{ width: '100%', height: 340 }}>
                <ResponsiveContainer>
                    <BarChart data={data} layout="vertical" margin={{ left: 24, right: 56 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" domain={['auto', 'auto']} tickFormatter={(v) => Math.round(v).toLocaleString()} />
                        <YAxis type="category" dataKey="label" width={170} />
                        <Tooltip
                            formatter={(value, name, props) => [
                                `${Math.round(props.payload.low).toLocaleString()} – ${Math.round(props.payload.high).toLocaleString()} (${props.payload.pctOfSwing}% of uncertainty)`,
                                props.payload.label,
                            ]}
                        />
                        <ReferenceLine x={pointEstimate} stroke={COLORS.neutralGray} strokeDasharray="4 4" label={{ value: 'Base case', position: 'top', fill: COLORS.neutralGray }} />
                        <Bar dataKey="low" stackId="range" fill="transparent" />
                        <Bar dataKey="range" stackId="range" fill={COLORS.primary}>
                            <LabelList dataKey="pctOfSwing" position="right" formatter={(v) => `${v}%`} />
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </Box>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
                Each bar shows how far Effective Demand moves when that stage alone varies across its Lower–Upper Bound range,
                with the other three held at their base case. Percentages show each stage&apos;s share of the uncertainty across
                all 100,000 simulations. A stage with no range has no bar.
                {capApplied && ' Shown before the capacity cap, so it reflects what drives demand itself.'}
            </Typography>
        </Paper>
    );
};

export default memo(SensitivityTornadoChart);
