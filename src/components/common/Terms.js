import { Box, Tooltip } from '@mui/material';

// Acronyms that get a dotted underline and a hover/tap definition wherever
// funnel text passes through withTerms (W4, beta testing). MDD and TRD are
// spelled out at the top of the page, so they're deliberately left out.
export const TERM_DEFINITIONS = {
    FTE: 'Full-time equivalent',
    MH: 'Mental health',
    OOP: 'Out of pocket',
    BCSP: 'UC Berkeley Center for the Science of Psychedelics',
    PRRI: 'Public Religion Research Institute',
    NHIS: 'National Health Interview Survey (CDC)',
    NIMH: 'National Institute of Mental Health',
    RHIhub: 'Rural Health Information Hub',
    OPS: 'Oregon Psilocybin Services (Oregon Health Authority)',
    CEP: 'Collaborative for the Economics of Psychedelics (UC Berkeley)',
    NORC: 'NORC at the University of Chicago (research organization)',
    FDA: 'U.S. Food and Drug Administration',
    OHSU: 'Oregon Health & Science University',
    KAP: 'Ketamine-assisted psychotherapy',
    FPL: 'Federal poverty level',
    VA: 'U.S. Department of Veterans Affairs',
    SES: 'Socioeconomic status',
    PTSD: 'Post-traumatic stress disorder',
    MDMA: '3,4-methylenedioxymethamphetamine',
};

const TERM_PATTERN = new RegExp(`\\b(${Object.keys(TERM_DEFINITIONS).join('|')})\\b`, 'g');

export const Term = ({ abbr }) => (
    <Tooltip title={TERM_DEFINITIONS[abbr]} arrow enterTouchDelay={0} leaveTouchDelay={4000}>
        <Box
            component="abbr"
            tabIndex={0}
            sx={{ textDecoration: 'underline dotted', textUnderlineOffset: '3px', cursor: 'help' }}
        >
            {abbr}
        </Box>
    </Tooltip>
);

// Wraps known acronyms in a string with <Term>. Anything that isn't a
// string (already-built JSX, numbers, null) is returned unchanged, so it's
// safe to call on any child.
export const withTerms = (text) => {
    if (typeof text !== 'string') return text;
    const parts = text.split(TERM_PATTERN);
    if (parts.length === 1) return text;
    return parts.map((part, i) => (i % 2 === 1 ? <Term key={i} abbr={part} /> : part));
};
