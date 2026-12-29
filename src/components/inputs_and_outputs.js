import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { NumericFormat } from 'react-number-format';
import {
    Container,
    Paper,
    Typography,
    Grid,
    TextField,
    Button,
    Box,
    InputAdornment,
    Tooltip,
} from '@mui/material';
import { auth } from "../firebase";
import { useAuthState } from 'react-firebase-hooks/auth';
// import SourceInputList from './sources';
import Spacer from './common/Spacer';
import InfoButton from './common/InfoButton';
import DisclaimerDialog from './dialogs/DisclaimerDialog';
import DoubleCountingDialog from './dialogs/DoubleCountingDialog';
import ResultsDisplay from './results/ResultsDisplay';
import MyDocument from './pdf/pdf.js';
import { pdf } from '@react-pdf/renderer';
import EditIcon from "@mui/icons-material/Edit";
import { FORM_DEFAULTS } from '../constants/formDefaults';
import { EXCLUSION_CRITERIA_FIELDS } from '../constants/formFields';
import { INFO_DIALOGS } from '../constants/infoDialogs';
import { COLORS, requiredFieldSx } from '../constants/colors';
import { CALCULATION_CONSTANTS } from '../constants/calculations';
import { calculateAllResults, formatResultsForModel, scrollToBottom } from '../utils/calculations';
import { isStringField, validateFormData, isLegacyMDDCount } from '../utils/formValidation';
import { validateFunnelRequiredStages } from '../utils/funnelCalculations';
import { fetchUserModel, updateUserModel, addSavedModel, updateSavedModel, fetchSavedModels, fetchUserFormState, saveUserFormState, clearUserFormState } from '../utils/firebaseHelpers';
import { modelSnapshotKey } from '../utils/modelSnapshot';
import { getPSTDateTime } from '../utils/dateTimeHelpers';
import BetaNotice from './BetaNotice';

const buildInitialFormData = () => ({
    adultPopulation: null,
    MDD_P: null,
    MDD: null,
    TRD_P: null,
    TRD: 0,
    manic_P: FORM_DEFAULTS.manic_P,
    suicide_P: FORM_DEFAULTS.suicide_P,
    diabetes_P: FORM_DEFAULTS.diabetes_P,
    stroke_P: FORM_DEFAULTS.stroke_P,
    heart_attack_P: FORM_DEFAULTS.heart_attack_P,
    blood_pressure_P: FORM_DEFAULTS.blood_pressure_P,
    epilepsy_P: FORM_DEFAULTS.epilepsy_P,
    personality_P: FORM_DEFAULTS.personality_P,
    hepatic_P: FORM_DEFAULTS.hepatic_P,
    psycological_P: FORM_DEFAULTS.psycological_P,
    health_P: FORM_DEFAULTS.health_P,
    comorbid_hepatic_P: FORM_DEFAULTS.comorbid_hepatic_P,
    modelTitle: "",
    geographicArea: "",
    motivation: "",
    additionalComments: "",
});

const InputsForm = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [model, setModel] = useState([]);
    const [user] = useAuthState(auth);
    const [doubleCountingOpen, setDoubleCountingOpen] = useState(false);
    const [disclaimerOpen, setDisclaimerOpen] = useState(false);
    const [disclaimerChecked, setDisclaimerChecked] = useState(false);
    const [formDataTemp, setFormDataTemp] = useState(null);
    const [formData, setFormData] = useState(buildInitialFormData);

    const [results, setResults] = useState(null);
    const [modelCreatedOn, setModelCreatedOn] = useState(null);
    const [savingModel, setSavingModel] = useState(false);
    const [funnelState, setFunnelState] = useState(null);
    const [funnelDerived, setFunnelDerived] = useState(null);
    const [restoredFunnelState, setRestoredFunnelState] = useState(null);
    const [editingModelId, setEditingModelId] = useState(null);
    // Fingerprint of the run as last saved to History (Task list item 27);
    // null when the current work has never been saved.
    const [savedSnapshot, setSavedSnapshot] = useState(null);

    const handleFunnelStateChange = useCallback((nextFunnelState, derived) => {
        setFunnelState(nextFunnelState);
        setFunnelDerived(derived);
    }, []);

    // Fetch user model on mount
    useEffect(() => {
        if (user?.uid) {
            const loadModel = async () => {
                const userModel = await fetchUserModel(user.uid);
                if (userModel) {
                    setModel(userModel);
                }
            };
            const loadFormState = async () => {
                // Skip: an "Edit" navigation from History is hydrating the form
                // from a specific saved model instead (see the effect below).
                if (location.state?.editModel) return;

                const { currentForm, currentResults, currentModelCreatedOn, currentFunnelState, currentEditingModelId } = await fetchUserFormState(user.uid);
                // Only set formData if currentForm exists (saved state), otherwise use initial state with defaults
                if (currentForm) {
                    setFormData(currentForm);
                }
                if (currentResults) {
                    setResults(currentResults);
                }
                if (currentModelCreatedOn) {
                    setModelCreatedOn(currentModelCreatedOn);
                }
                if (currentFunnelState) {
                    setRestoredFunnelState(currentFunnelState);
                }
                if (currentEditingModelId) {
                    setEditingModelId(currentEditingModelId);
                }
                // Compare the restored draft against History, so leftover
                // edits from an earlier session are flagged as unsaved rather
                // than passing silently. Baseline: the saved run being edited,
                // else any saved run the draft exactly matches.
                if (currentForm && currentResults) {
                    const savedModels = await fetchSavedModels(user.uid);
                    const draftKey = modelSnapshotKey(currentForm, currentFunnelState);
                    const editedModel = currentEditingModelId && savedModels.find((m) => m.id === currentEditingModelId);
                    const baselineModel = editedModel
                        || savedModels.find((m) => modelSnapshotKey(m.inputs, m.funnel) === draftKey);
                    if (baselineModel) setSavedSnapshot(modelSnapshotKey(baselineModel.inputs, baselineModel.funnel));
                }
            };
            loadModel();
            loadFormState();
        }
        // location.state is intentionally excluded: this effect must only run
        // once per mount/user-change, not each time navigate('.', {state:{}})
        // below clears the edit-navigation state (which would otherwise
        // re-trigger loadFormState and clobber the just-hydrated edit values).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user]);

    // Hydrate the form from a saved model when arriving via History's "Edit" button
    useEffect(() => {
        const editModel = location.state?.editModel;
        if (!editModel) return;

        setFormData(editModel.inputs || buildInitialFormData());
        setResults(editModel.outputs || null);
        setModelCreatedOn(editModel.modelCreatedOn || editModel.calculatedAt || null);
        setRestoredFunnelState(editModel.funnel || null);
        setEditingModelId(editModel.id);
        setSavedSnapshot(modelSnapshotKey(editModel.inputs, editModel.funnel));

        // Clear the navigation state so refreshing this page doesn't re-trigger it
        navigate('.', { replace: true, state: {} });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.state]);

    // Persist form and results on edits (debounced)
    const saveTimerRef = useRef(null);
    useEffect(() => {
        if (!user?.uid) return;
        if (!formData) return;

        if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = setTimeout(() => {
            saveUserFormState(user.uid, formData, results ?? null, modelCreatedOn ?? null, funnelState ?? null, editingModelId ?? null);
        }, 800);

        return () => {
            if (saveTimerRef.current) {
                clearTimeout(saveTimerRef.current);
            }
        };
    }, [user?.uid, formData, results, modelCreatedOn, funnelState, editingModelId]);

    // Once results exist (after the first Calculate, or a restored session),
    // keep them in step with the inputs above instead of letting them go
    // silently stale. While a required field is blank the last results stay
    // on screen and ResultsDisplay says they're paused.
    const formValid = validateFormData(formData).isValid;
    useEffect(() => {
        if (!results || !formValid) return;
        const recalculated = calculateAllResults(formData);
        if (JSON.stringify(recalculated) === JSON.stringify(results)) return;
        setResults(recalculated);
        setModel(formatResultsForModel(recalculated));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData]);

    // Update model in Firestore when it changes
    const updateModelInFirestore = useCallback(async () => {
        if (user?.uid && model.length > 0) {
            await updateUserModel(user.uid, model);
        }
    }, [user, model]);

    useEffect(() => {
        updateModelInFirestore();
    }, [updateModelInFirestore]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => {
            let newValue;

            // Check if the input is a number or string
            if (isStringField(name)) {
                newValue = value;
            } else {
                // For required numerical fields, empty string becomes null
                // Allow 0 as a valid value
                if (value === '' || value === null || value === undefined) {
                    newValue = null;
                } else {
                    newValue = parseFloat(value);
                }
            }

            const newData = { ...prev, [name]: newValue };

            // Adults with MDD = adult population × MDD prevalence (P1). A model
            // saved before these two fields existed has only an MDD count; it
            // stays in use while both fields are still blank.
            if (name === 'adultPopulation' || name === 'MDD_P') {
                const hasPopulation = newData.adultPopulation !== null && newData.adultPopulation !== undefined;
                const hasPrevalence = newData.MDD_P !== null && newData.MDD_P !== undefined;
                if (hasPopulation && hasPrevalence) {
                    newData.MDD = newData.adultPopulation * (newData.MDD_P / CALCULATION_CONSTANTS.PERCENTAGE_DIVISOR);
                } else if (hasPopulation || hasPrevalence) {
                    newData.MDD = null;
                }
            }

            // Auto-calculate TRD whenever MDD or TRD_P changes
            if (name === 'adultPopulation' || name === 'MDD_P' || name === 'TRD_P') {
                // Only calculate if both MDD and TRD_P are not null
                if (newData.MDD !== null && newData.MDD !== undefined && newData.TRD_P !== null) {
                    newData.TRD = newData.MDD * (newData.TRD_P / CALCULATION_CONSTANTS.PERCENTAGE_DIVISOR);
                } else {
                    newData.TRD = 0;
                }
            }

            return newData;
        });
    };

    // A model saved before P1 has an MDD count but no population/prevalence.
    const legacyMDDCount = isLegacyMDDCount(formData);

    // Adapts a NumericFormat field to handleInputChange, which expects an
    // input change event.
    const numericChange = (name) => (values) => handleInputChange({ target: { name, value: values.value } });

    const handleSubmit = async (e) => {
        e.preventDefault();

        const validation = validateFormData(formData);
        if (!validation.isValid) {
            alert(validation.message);
            return;
        }

        // Store form data temporarily and open disclaimer
        setFormDataTemp(formData);
        setDisclaimerOpen(true);
    };

    const handleDisclaimerClose = () => {
        setDisclaimerOpen(false);
        setDisclaimerChecked(false);
    };

    const handleFinalSubmit = () => {
        if (!disclaimerChecked) {
            return;
        }

        const calculatedResults = calculateAllResults(formDataTemp);
        const calculationDateTime = getPSTDateTime();
        setResults(calculatedResults);
        setModelCreatedOn(calculationDateTime);
        setModel(formatResultsForModel(calculatedResults));
        if (user?.uid) {
            saveUserFormState(user.uid, formDataTemp, calculatedResults, calculationDateTime, funnelState ?? null, editingModelId ?? null);
        }
        handleDisclaimerClose();
        scrollToBottom();
    };

    const handleDownload = async () => {
        const funnelValidation = validateFunnelRequiredStages(funnelState);
        if (!funnelValidation.isValid) {
            alert(funnelValidation.message);
            return;
        }

        const blob = await pdf(
            <MyDocument
                formData={formData}
                results={results}
                modelCreatedOn={modelCreatedOn}
                funnelState={funnelState}
            />
        ).toBlob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        // Create filename from model title and area, replace spaces with underscores
        const filename = `${formData.modelTitle.replace(/\s+/g, '_')}.${formData.geographicArea.replace(/\s+/g, '_')}.pdf`;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const buildSavePayload = () => ({
        title: formData.modelTitle || 'Untitled model',
        geographicArea: formData.geographicArea || '',
        motivation: formData.motivation || '',
        inputs: formData,
        outputs: { ...results },
        modelCreatedOn: modelCreatedOn || null,
        funnel: funnelState ? { ...funnelState, effectiveDemand: funnelDerived?.displayedEffectiveDemand ?? null } : null,
    });

    const handleSaveModel = async () => {
        if (!user?.uid) {
            alert('Please log in to save models.');
            return;
        }
        if (!results) {
            alert('Please run the model before saving.');
            return;
        }
        const funnelValidation = validateFunnelRequiredStages(funnelState);
        if (!funnelValidation.isValid) {
            alert(funnelValidation.message);
            return;
        }

        setSavingModel(true);
        const response = await addSavedModel(user.uid, buildSavePayload());
        setSavingModel(false);

        if (!response.success) {
            alert(response.message || 'Could not save model.');
            return;
        }

        // This is now a distinct new saved entry, not the one (if any) we were editing.
        setEditingModelId(null);
        setSavedSnapshot(modelSnapshotKey(formData, funnelState));
        alert('Model saved to your history.');
    };

    const handleUpdateModel = async () => {
        if (!user?.uid || !editingModelId) return;
        if (!results) {
            alert('Please run the model before saving.');
            return;
        }
        const funnelValidation = validateFunnelRequiredStages(funnelState);
        if (!funnelValidation.isValid) {
            alert(funnelValidation.message);
            return;
        }
        if (!window.confirm(`This will overwrite the saved model "${formData.modelTitle || 'Untitled model'}" with the current values. Continue?`)) {
            return;
        }

        setSavingModel(true);
        const response = await updateSavedModel(user.uid, editingModelId, buildSavePayload());
        setSavingModel(false);

        if (!response.success) {
            alert(response.message || 'Could not update model.');
            return;
        }

        setSavedSnapshot(modelSnapshotKey(formData, funnelState));
        alert('Model updated.');
    };

    const handleReset = () => {
        if (!window.confirm('Reset the form? This clears your current working draft and cannot be undone.')) {
            return;
        }

        setFormData(buildInitialFormData());
        setResults(null);
        setModelCreatedOn(null);
        setEditingModelId(null);
        setSavedSnapshot(null);
        setRestoredFunnelState(null);
        setFunnelState(null);
        setFunnelDerived(null);
        setModel([]);

        if (user?.uid) {
            clearUserFormState(user.uid);
        }
    };

    // 'saved' | 'changed' | 'unsaved' (never saved) — null until the
    // results and funnel have loaded, so nothing flashes during hydration.
    let saveStatus = null;
    if (results && funnelState) {
        if (savedSnapshot === null) saveStatus = 'unsaved';
        else saveStatus = savedSnapshot === modelSnapshotKey(formData, funnelState) ? 'saved' : 'changed';
    }

    return (
        <Container maxWidth="lg" sx={{ py: 4 }}>
            <BetaNotice />
            <Paper elevation={0} sx={{ mb: 3, mt: 2, p: 2.5, backgroundColor: 'white', borderRadius: 2 }}>
                <Typography variant="body1" sx={{ color: '#023e74', lineHeight: 1.7, fontSize: '1.15rem', fontWeight: 'bold' }}>
                    This model generates a demand estimate for psilocybin-assisted therapy for Major Depressive Disorder (MDD) and Treatment-Resistant Depression (TRD) in your geographic area. You will need to provide your adult population, depression prevalence and exclusion criteria, then estimates for each stage of the demand funnel (awareness, interest, affordability, geographic access and provider capacity) and context about your treatment delivery approach.
                    Most values are required and if necessary you can modify those inputs later based on further research.
                </Typography>
                <Typography variant="body1" sx={{ color: '#023e74', lineHeight: 1.7, fontSize: '1.15rem', fontWeight: 'bold', mt: 2 }}>
                    Running the model will take as little as five minutes if you are comfortable with default values for population characteristics,
                    or if you have prepared input values previously.
                </Typography>
                <Typography variant="body1" sx={{ color: '#023e74', lineHeight: 1.7, fontSize: '1.15rem', mt: 2 }}>
                    As with any model, the accuracy of the results depends on the quality of your inputs.
                </Typography>
                <Typography variant="body1" sx={{ color: '#023e74', lineHeight: 1.7, fontSize: '1.15rem', mt: 2 }}>
                    Required fields are shaded light blue until you fill them in.
                </Typography>
            </Paper>
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', mt: -2.5, mb: 0.5, gap: 2 }}>
                <Button
                    onClick={() => navigate('/history')}
                    sx={{
                        color: 'white',
                        textDecoration: 'underline',
                        textTransform: 'none',
                        fontSize: '1.35rem',
                        '&:hover': {
                            textDecoration: 'underline',
                            backgroundColor: 'transparent',
                        },
                    }}
                >
                    See Your Model History
                </Button>
                <Button
                    onClick={handleReset}
                    sx={{
                        color: 'white',
                        textDecoration: 'underline',
                        textTransform: 'none',
                        fontSize: '1.35rem',
                        '&:hover': {
                            textDecoration: 'underline',
                            backgroundColor: 'transparent',
                        },
                    }}
                >
                    Reset
                </Button>
            </Box>
            {editingModelId && (
                <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
                    <Typography variant="body2" sx={{ color: 'white', fontStyle: 'italic' }}>
                        Editing a saved model — updates will overwrite it, or use "Save as New" to create a copy.
                    </Typography>
                </Box>
            )}
            <form onSubmit={handleSubmit}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Paper elevation={2} sx={{ p: 3 }}>
                        <Box display="flex" alignItems="center" justifyContent="center" gap={0}>
                            <Typography variant="h5">General Info</Typography>
                            <InfoButton
                                dialogTitle={INFO_DIALOGS.generalInfo.title}
                                dialogContent={INFO_DIALOGS.generalInfo.content}
                            />
                        </Box>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                            Tell us about this model scenario
                        </Typography>
                        <Grid container spacing={3} alignItems="center" sx={{ mb: -2.2 }}>
                            <Grid item xs={3}>
                                <TextField
                                    fullWidth
                                    label="Organization"
                                    variant="outlined"
                                    name="modelTitle"
                                    value={formData.modelTitle}
                                    required
                                    sx={requiredFieldSx(!formData.modelTitle || formData.modelTitle.trim() === '')}
                                    onChange={handleInputChange}></TextField>
                            </Grid>
                            <Grid item xs={3}>
                                <TextField
                                    fullWidth
                                    label="Geographic Area"
                                    variant="outlined"
                                    name="geographicArea"
                                    value={formData.geographicArea}
                                    required
                                    sx={requiredFieldSx(!formData.geographicArea || formData.geographicArea.trim() === '')}
                                    onChange={handleInputChange}></TextField>
                            </Grid>
                            <Grid item xs={3}>
                                <Tooltip title="A label to help you find this run later, e.g. 'County base case' or 'Year 5, high uptake'. It doesn't affect the results." arrow>
                                    <TextField
                                        fullWidth
                                        label="Name for this run"
                                        variant="outlined"
                                        name="motivation"
                                        value={formData.motivation}
                                        required
                                        sx={requiredFieldSx(!formData.motivation || formData.motivation.trim() === '')}
                                        onChange={handleInputChange}></TextField>
                                </Tooltip>
                            </Grid>
                            <Grid item xs={3}>
                                <TextField
                                    fullWidth
                                    label="Additional Comments"
                                    variant="outlined"
                                    name="additionalComments"
                                    value={formData.additionalComments}
                                    onChange={handleInputChange}></TextField>
                            </Grid>
                        </Grid>
                        <Spacer height={20} />
                        {/* <SourceInputList /> */}
                    </Paper>

                    {/* Prevalence Section */}
                    <Paper elevation={2} sx={{ p: 3 }}>
                        <Box display="flex" alignItems="center" justifyContent="center" gap={0}>
                            <Typography variant="h5">Prevalence of Depression in Your Population</Typography>
                            <InfoButton
                                dialogTitle={INFO_DIALOGS.prevalence.title}
                                dialogContent={INFO_DIALOGS.prevalence.content}
                            />
                        </Box>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            Enter the adult (18+) population of interest, the % of those adults with MDD, and the % of adults with MDD who have TRD
                        </Typography>
                        <Grid container spacing={3} alignItems="center">
                            <Grid item xs={4}>
                                <NumericFormat
                                    customInput={TextField}
                                    fullWidth
                                    label="Adult population (18+)"
                                    name="adultPopulation"
                                    thousandSeparator=","
                                    allowNegative={false}
                                    decimalScale={0}
                                    value={formData.adultPopulation ?? ''}
                                    onValueChange={numericChange('adultPopulation')}
                                    required={!legacyMDDCount}
                                    sx={requiredFieldSx(!legacyMDDCount && (formData.adultPopulation === null || formData.adultPopulation === undefined))}
                                    placeholder="Enter number"
                                    variant="outlined"
                                />
                            </Grid>
                            <Grid item xs={4}>
                                <NumericFormat
                                    customInput={TextField}
                                    fullWidth
                                    label="MDD prevalence"
                                    name="MDD_P"
                                    allowNegative={false}
                                    isAllowed={({ floatValue }) => floatValue === undefined || floatValue <= 100}
                                    value={formData.MDD_P ?? ''}
                                    onValueChange={numericChange('MDD_P')}
                                    required={!legacyMDDCount}
                                    sx={requiredFieldSx(!legacyMDDCount && (formData.MDD_P === null || formData.MDD_P === undefined))}
                                    placeholder="Enter percentage"
                                    variant="outlined"
                                    InputProps={{
                                        endAdornment: <InputAdornment position="end">%</InputAdornment>,
                                    }}
                                />
                            </Grid>
                            <Grid item xs={4}>
                                <NumericFormat
                                    customInput={TextField}
                                    fullWidth
                                    label="Adults with MDD (calculated)"
                                    name="MDD"
                                    thousandSeparator=","
                                    decimalScale={0}
                                    value={formData.MDD ?? ''}
                                    disabled
                                    variant="outlined"
                                />
                            </Grid>
                            <Grid item xs={4}>
                                <NumericFormat
                                    customInput={TextField}
                                    fullWidth
                                    label="Percentage With TRD"
                                    name="TRD_P"
                                    allowNegative={false}
                                    value={formData.TRD_P ?? ''}
                                    onValueChange={numericChange('TRD_P')}
                                    required
                                    sx={requiredFieldSx(formData.TRD_P === null || formData.TRD_P === undefined)}
                                    placeholder="Enter percentage"
                                    variant="outlined"
                                    InputProps={{
                                        endAdornment: <InputAdornment position="end">%</InputAdornment>,
                                    }}
                                />
                            </Grid>
                            <Grid item xs={4}>
                                <NumericFormat
                                    customInput={TextField}
                                    fullWidth
                                    label="Patients with TRD (calculated)"
                                    name="TRD"
                                    thousandSeparator=","
                                    decimalScale={0}
                                    value={formData.TRD}
                                    disabled
                                    variant="outlined"
                                />
                            </Grid>
                        </Grid>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                            The estimated prevalence of MDD among U.S. adults is 7.4% (SAMHSA, 2026), and among adults with medication-treated MDD, an estimated 30.9% meet criteria for TRD (2+ treatment failures) - approximately 1.1% of the U.S. adult population (Zhdanava et al., 2021).
                        </Typography>
                    </Paper>

                    {/* Real World Exclusion Criteria */}
                    <Paper elevation={2} sx={{ p: 3 }}>
                        <Box display="flex" alignItems="center" justifyContent="center" gap={0}>
                            <Typography variant="h5">Exclusion Criteria in Your Population</Typography>
                            <InfoButton
                                dialogTitle={INFO_DIALOGS.exclusionCriteria.title}
                                dialogContent={INFO_DIALOGS.exclusionCriteria.content}
                            />
                        </Box>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: .5 }}>
                            Enter the % of adults with MDD in the population you are analyzing who have the listed conditions.
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            The default values provided below are for the US as a whole. If you have better estimates for your population you can override them.
                        </Typography>
                        <Grid container spacing={3}>
                            {EXCLUSION_CRITERIA_FIELDS.map(([key, label]) => (
                                <Grid item xs={12} sm={6} md={4} key={key}>
                                    <NumericFormat
                                        customInput={TextField}
                                        fullWidth
                                        label={label}
                                        name={key}
                                        allowNegative={false}
                                        required
                                        sx={requiredFieldSx(formData[key] === null || formData[key] === undefined)}
                                        placeholder="Enter percentage"
                                        InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                                        value={formData[key] ?? ''}
                                        onValueChange={numericChange(key)}
                                        variant="outlined"
                                    />
                                </Grid>
                            ))}
                        </Grid>
                    </Paper>

                    <Button
                        sx={{
                            backgroundColor: COLORS.primary,
                            color: "white",
                            padding: "10px 20px",
                            borderRadius: "8px",
                            boxShadow: 2,
                            "&:hover": {
                                backgroundColor: COLORS.primaryHover,
                                transform: "translateY(-2px)",
                                boxShadow: 3
                            },
                            transition: "all 0.2s ease",
                            display: "flex",
                            alignItems: "center",
                            gap: 1
                        }}
                        variant="contained"
                        onClick={() => setDoubleCountingOpen(true)}
                        startIcon={<EditIcon />}
                        size="medium">
                        Refine the adjustment for double counting (Optional)
                    </Button>

                    <DoubleCountingDialog
                        open={doubleCountingOpen}
                        onClose={() => setDoubleCountingOpen(false)}
                        formData={formData}
                        onNumericChange={numericChange}
                    />

                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        sx={{
                            mt: 3,
                            backgroundColor: COLORS.white,
                            color: COLORS.primary,
                            border: `2px solid ${COLORS.primary}`,
                            '&:hover': {
                                backgroundColor: '#f0f4fa',
                                color: COLORS.primary,
                                border: `2px solid ${COLORS.primary}`
                            }
                        }}
                    >
                        Calculate Results
                    </Button>
                </Box>
            </form>

            <DisclaimerDialog
                open={disclaimerOpen}
                onClose={handleDisclaimerClose}
                onProceed={handleFinalSubmit}
                disclaimerChecked={disclaimerChecked}
                onDisclaimerChange={(e) => setDisclaimerChecked(e.target.checked)}
            />

            <ResultsDisplay
                results={results}
                formData={formData}
                onDownload={handleDownload}
                onSave={handleSaveModel}
                saving={savingModel}
                modelCreatedOn={modelCreatedOn}
                onFunnelStateChange={handleFunnelStateChange}
                initialFunnelState={restoredFunnelState}
                editingModelId={editingModelId}
                onUpdate={handleUpdateModel}
                funnelValidation={validateFunnelRequiredStages(funnelState)}
                resultsPaused={!formValid}
                saveStatus={saveStatus}
            />
        </Container >
    );
};

export default InputsForm;