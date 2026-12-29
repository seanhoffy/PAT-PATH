import { useEffect } from 'react';

// Recharts measures axis-label widths in a hidden <span> it appends to
// <body> and never removes, so the last label it measured (e.g.
// "1,010–1,045") stays in the page text on every route — copy/select-all,
// text extraction and crawlers all pick it up (Task list item 30).
// Recharts reads the span's size synchronously right after setting its
// text, so emptying it in a MutationObserver callback (a later microtask)
// never interferes with a measurement. The span is removed on unmount.
const RECHARTS_MEASUREMENT_SPAN_ID = 'recharts_measurement_span';
const useClearRechartsMeasurementSpan = () => {
    useEffect(() => {
        let spanObserver = null;
        const watchSpan = () => {
            const span = document.getElementById(RECHARTS_MEASUREMENT_SPAN_ID);
            if (!span || spanObserver) return;
            span.textContent = '';
            spanObserver = new MutationObserver(() => {
                if (span.textContent !== '') span.textContent = '';
            });
            spanObserver.observe(span, { childList: true, characterData: true, subtree: true });
        };
        // The span may not exist yet: catch it when Recharts appends it.
        const bodyObserver = new MutationObserver(watchSpan);
        bodyObserver.observe(document.body, { childList: true });
        watchSpan();
        return () => {
            bodyObserver.disconnect();
            spanObserver?.disconnect();
            document.getElementById(RECHARTS_MEASUREMENT_SPAN_ID)?.remove();
        };
    }, []);
};

export default useClearRechartsMeasurementSpan;
