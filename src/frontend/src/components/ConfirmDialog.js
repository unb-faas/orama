import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import alertTriangleOutline from '@iconify/icons-eva/alert-triangle-outline';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import closeOutline from '@iconify/icons-eva/close-outline';
import checkmarkCircle2Outline from '@iconify/icons-eva/checkmark-circle-2-outline';
import { alpha } from '@mui/material/styles';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography
} from '@mui/material';

ConfirmDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.node,
  warningText: PropTypes.string,
  confirmLabel: PropTypes.string,
  cancelLabel: PropTypes.string,
  color: PropTypes.oneOf(['error', 'warning', 'primary', 'info', 'success']),
  icon: PropTypes.object,
  confirmIcon: PropTypes.object,
  loading: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired
};

export default function ConfirmDialog({
  open,
  title,
  description,
  warningText,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  color = 'error',
  icon,
  confirmIcon,
  loading = false,
  onClose,
  onConfirm
}) {
  const headerIcon =
    icon || (color === 'error' ? trash2Outline : alertTriangleOutline);
  const actionIcon =
    confirmIcon || (color === 'error' ? trash2Outline : checkmarkCircle2Outline);

  return (
    <Dialog
      open={open}
      onClose={() => !loading && onClose()}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 2,
          overflow: 'hidden'
        }
      }}
    >
      <DialogTitle sx={{ pt: 3, pb: 1.5 }}>
        <Stack direction="row" alignItems="center" spacing={1.75}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              bgcolor: (theme) => alpha(theme.palette[color].main, 0.12),
              color: `${color}.main`
            }}
          >
            <Icon icon={headerIcon} width={24} height={24} />
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
        </Stack>
      </DialogTitle>

      <DialogContent sx={{ pb: 2 }}>
        <Stack spacing={2}>
          {description && (
            <Typography variant="body2" color="text.secondary" sx={{ pl: 0.5 }}>
              {description}
            </Typography>
          )}
          {warningText && (
            <Alert severity={color === 'error' ? 'warning' : color} variant="outlined">
              {warningText}
            </Alert>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, gap: 1 }}>
        <Button
          variant="outlined"
          color="inherit"
          disabled={loading}
          onClick={onClose}
          startIcon={<Icon icon={closeOutline} />}
        >
          {cancelLabel}
        </Button>
        <Button
          variant="contained"
          color={color}
          disabled={loading}
          onClick={onConfirm}
          startIcon={<Icon icon={actionIcon} />}
        >
          {loading ? 'Processing...' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
