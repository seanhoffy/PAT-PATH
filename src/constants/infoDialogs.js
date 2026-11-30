export const INFO_DIALOGS = {
    generalInfo: {
        title: 'More Information',
        content: [
            'Model Title: Name that is consistent with its purpose.',
            'Geography: Location this model applies to.',
            "Name for this run: A label to help you find this run later. It doesn't affect the results.",
            'Comments: Timeframe, data sources, questions, concerns, follow up issues, etc.',
        ],
    },
    prevalence: {
        title: 'More Information',
        content: [
            'For example values on the US population as a whole, see our \'motivation\' page.',
            'Adult population (18+): Input the number of adults in the population you serve.',
            'MDD prevalence: Input the % of those adults with MDD.',
            'Adults with MDD: This value is calculated automatically from the population and prevalence.',
            'Percentage with TRD: Input your estimate of the percentage in your region of those adults with MDD that are also treatment-resistant (2+ treatment failures).',
            'Patients with TRD: This value is calculated automatically using the percentage previously inputted.',
        ],
    },
    exclusionCriteria: {
        title: 'More Information',
        content: [
            'This section asks for data on patients with MDD that are not eligible for psilocybin use.',
            'For additional information on what each exclusion criterion means, see our \'motivation\' page.',
            'Make sure all inputs are based on reliable trial data from your geographic location.'
        ],
    },
};

