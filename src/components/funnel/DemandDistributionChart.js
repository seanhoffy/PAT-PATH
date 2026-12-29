import { memo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from 'recharts';
import { Paper, Typography, Box } from '@mui/material';
import { COLORS } from '../../constants/colors';
import { buildHistogramBuckets } from '../../utils/funnelCalculations';
import useClearRechartsMeasurementSpan from './useClearRechartsMeasurementSpan';

const bucketLabel = (bucket) => `${Math.round(bucket.rangeStart).toLocaleString()}–${Math.round(bucket.rangeEnd).toLocaleString()}`;

// Finds which histogram bucket a given value falls into, so a ReferenceLine
// can be positioned against the category axis at the right bar. A value
// outside the simulated range (e.g. a base case below every run) pins to
// the nearer edge, never the far one.
const bucketLabelForValue = (buckets, value) => {
    if (value < buckets[0].rangeStart) return bucketLabel(buckets[0]);
    const match = buckets.find((b, i) => value >= b.rangeStart && (value < b.rangeEnd || i === buckets.length - 1));
    return bucketLabel(match || buckets[buckets.length - 1]);
};

// One legend entry: a short line swatch (dashed or solid) and its value.
const LineKey = ({ color, dashed, label, value }) => (
    <Box display="flex" alignItems="center" gap={1}>
        <Box sx={{ width: 28, borderTop: `2px ${dashed ? 'dashed' : 'solid'} ${color}` }} />
        <Typography variant="body2">
            {label}: <strong>{Math.round(value).toLocaleString()}</strong>
        </Typography>
    </Box>
);

// Scenario Explorer distribution chart — histogram of all 100,000 simulated
// Effective Demand outcomes, with the Lower Bound/Base Case/Upper Bound
// figures marked. Shows the shape the Monte Carlo simulation actually
// produced, in contrast to the two old columns which sat far outside
// anything a realistic simulation would produce. The bar heights are shown
// as a percent of all simulation runs rather than a raw count, so the chart
// reads the same regardless of how many runs were simulated.
const DemandDistributionChart = ({ simulationRuns, conservative, moderate, optimistic, cap = null }) => {
    useClearRechartsMeasurementSpan();
    const buckets = buildHistogramBuckets(simulationRuns, 25, cap);
    const totalRuns = simulationRuns.length || 1;
    const data = buckets.map((b) => ({ label: bucketLabel(b), pct: Math.round((b.count / totalRuns) * 1000) / 10 }));

    return (
        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
            <Typography variant="h5" sx={{ mb: 1 }}>Demand Distribution (100,000 Simulations)</Typography>
            <Box display="flex" justifyContent="center" flexWrap="wrap" gap={3} sx={{ mb: 1 }}>
                <LineKey color={COLORS.neutralGray} dashed label="10th percentile" value={conservative.effectiveDemand} />
                <LineKey color={COLORS.black} label="Base case" value={moderate.effectiveDemand} />
                <LineKey color={COLORS.neutralGray} dashed label="90th percentile" value={optimistic.effectiveDemand} />
            </Box>
            <Box sx={{ width: '100%', height: 460 }}>
                <ResponsiveContainer>
                    <BarChart data={data} margin={{ top: 24, bottom: 80, left: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis
                            dataKey="label"
                            angle={-45}
                            textAnchor="end"
                            interval={2}
                            height={60}
                            tick={{ fontSize: 16 }}
                            label={{ value: 'Effective Demand', position: 'bottom', offset: 35, fontSize: 16 }}
                        />
                        <YAxis
                            allowDecimals={false}
                            tickFormatter={(value) => `${value}%`}
                            tick={{ fontSize: 16 }}
                            label={{ value: 'Percent of Simulations', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle' }, fontSize: 16 }}
                        />
                        <Tooltip formatter={(value) => [`${value}%`, 'Share of runs']} />
                        <Bar dataKey="pct" fill={COLORS.primary} />
                        <ReferenceLine
                            x={bucketLabelForValue(buckets, conservative.effectiveDemand)}
                            stroke={COLORS.neutralGray}
                            strokeDasharray="4 4"
                            label={{ value: '10th', position: 'top', fill: COLORS.neutralGray, fontSize: 13 }}
                        />
                        <ReferenceLine
                            x={bucketLabelForValue(buckets, moderate.effectiveDemand)}
                            stroke={COLORS.black}
                            label={{ value: 'Base case', position: 'top', fontSize: 13 }}
                        />
                        <ReferenceLine
                            x={bucketLabelForValue(buckets, optimistic.effectiveDemand)}
                            stroke={COLORS.neutralGray}
                            strokeDasharray="4 4"
                            label={{ value: '90th', position: 'top', fill: COLORS.neutralGray, fontSize: 13 }}
                        />
                    </BarChart>
                </ResponsiveContainer>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Dashed lines: the 10th and 90th percentiles of all simulations. Solid line: the base case, the result using your base values at every step (not the average). Lines mark the bar their value falls in.
                {cap !== null && ` Capacity cap on: every simulated run is limited to capacity (${Number(cap).toLocaleString()}/yr).`}
            </Typography>
        </Paper>
    );
};

export default memo(DemandDistributionChart);
