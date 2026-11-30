import { STRING_FIELD_NAMES, EXCLUSION_CRITERIA_FIELDS } from '../constants/formFields';

/**
 * Check if a field name is a string field
 */
export const isStringField = (fieldName) => {
    return STRING_FIELD_NAMES.includes(fieldName);
};

const isBlankValue = (v) => v === null || v === undefined;

/**
 * True for a model saved before adult population / MDD prevalence existed:
 * it has an MDD count and neither new field, so the count is used as-is.
 */
export const isLegacyMDDCount = (formData) =>
    !isBlankValue(formData?.MDD) && isBlankValue(formData?.adultPopulation) && isBlankValue(formData?.MDD_P);

/**
 * Validate form data before submission
 */
export const validateFormData = (formData) => {
    // Validate required text fields
    if (!formData.modelTitle || formData.modelTitle.trim() === '') {
        return { isValid: false, message: 'Please fill out the required field: Organization.' };
    }
    if (!formData.geographicArea || formData.geographicArea.trim() === '') {
        return { isValid: false, message: 'Please fill out the required field: Geographic Area.' };
    }
    if (!formData.motivation || formData.motivation.trim() === '') {
        return { isValid: false, message: 'Please fill out the required field: Name for this run.' };
    }

    // Validate required numerical fields (allow 0 as valid, but not null/undefined)
    if (!isLegacyMDDCount(formData)) {
        if (isBlankValue(formData.adultPopulation)) {
            return { isValid: false, message: 'Please fill out the required field: Adult population (18+).' };
        }
        if (isBlankValue(formData.MDD_P)) {
            return { isValid: false, message: 'Please fill out the required field: MDD prevalence.' };
        }
    }
    if (formData.TRD_P === null || formData.TRD_P === undefined) {
        return { isValid: false, message: 'Please fill out the required field: Percentage With TRD.' };
    }

    // Validate all exclusion criteria fields
    for (const [key, label] of EXCLUSION_CRITERIA_FIELDS) {
        if (formData[key] === null || formData[key] === undefined) {
            return { isValid: false, message: `Please fill out the required field: ${label}.` };
        }
    }

    return { isValid: true };
};

