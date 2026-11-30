import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Typography,
} from '@mui/material';

// Asks before a context bucket's values overwrite numbers the user already
// entered (W1). Closing the dialog leaves both the dropdown and the values
// unchanged.
const ContextFillDialog = ({ open, bucketLabel, stageNames, onUseBucket, onKeepMine, onClose }) => {
    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
        >
            <DialogTitle>Replace your values?</DialogTitle>
            <DialogContent>
                <Typography variant="body1" sx={{ mb: 2 }}>
                    You've already entered values for {stageNames}. Do you want to replace them with the{' '}
                    <strong>{bucketLabel}</strong> values, or keep your own?
                </Typography>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} color="primary">
                    Cancel
                </Button>
                <Button onClick={onKeepMine} color="primary">
                    Keep my values
                </Button>
                <Button onClick={onUseBucket} color="primary" variant="contained">
                    Use {bucketLabel} values
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ContextFillDialog;
