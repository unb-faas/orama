import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import settings2Outline from '@iconify/icons-eva/settings-2-outline';
import checkmarkCircle2Outline from '@iconify/icons-eva/checkmark-circle-2-outline';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  Radio,
  Stack,
  Typography
} from '@mui/material';
import { LoadingButton } from '@mui/lab';
import { api } from '../services';

const DEFAULT_PRETRAINED = {
  key: 'default-blstm',
  id_training_run: null,
  id_ml_model: null,
  model_label: 'Default Pre-trained BLSTM',
  artifact_dir: '/model/best_results/Halstead_20251117_232305-opt_False-opt_ep_5-train_ep_100/',
  model_file: 'model_BLSTM.keras',
  subtitle: 'Built-in baseline model shipped with Orama Predictor'
};

export default function PredictorModelDialog({ open, onClose, onUpdated }) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [config, setConfig] = useState(null);
  const [options, setOptions] = useState([DEFAULT_PRETRAINED]);
  const [selectedKey, setSelectedKey] = useState(DEFAULT_PRETRAINED.key);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [cfgRes, runsRes] = await Promise.all([
        api.get('predictorConfig', 'backend'),
        api.list('training/run', 'backend', { size: 50 })
      ]);
      const cfg = cfgRes.data || {};
      setConfig(cfg);

      const list = [DEFAULT_PRETRAINED];
      const runs = runsRes.data?.data || [];
      runs
        .filter((r) => r.status === 'finished' && r.results?.models)
        .forEach((run) => {
          Object.values(run.results.models).forEach((m) => {
            if (!m.model_file) return;
            const totalRows = run.dataset_summary?.total_records || '?';
            const r2 = m.metrics?.r2 !== undefined ? Number(m.metrics.r2).toFixed(4) : '-';
            const rmse = m.metrics?.rmse !== undefined ? Number(m.metrics.rmse).toFixed(2) : '-';
            list.push({
              key: `run-${run.id}-model-${m.id || m.name}`,
              id_training_run: run.id,
              id_ml_model: m.id || null,
              model_label: `${m.name} (${run.name})`,
              artifact_dir: run.artifact_dir || `/trained_runs/run_${run.id}`,
              model_file: m.model_file,
              subtitle: `Arch: ${m.architecture} | Dataset: ${totalRows} rows | R²: ${r2} | RMSE: ${rmse}`
            });
          });
        });

      setOptions(list);

      const activeMatch = list.find(
        (opt) =>
          opt.artifact_dir === (cfg.live?.artifact_dir || cfg.artifact_dir) &&
          opt.model_file === (cfg.live?.model_file || cfg.model_file)
      );
      if (activeMatch) setSelectedKey(activeMatch.key);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to load predictor models');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open]);

  const handleSave = async () => {
    const chosen = options.find((o) => o.key === selectedKey);
    if (!chosen) return;
    setSaving(true);
    setError('');
    try {
      await api.backendClient.put('predictorConfig', {
        id_training_run: chosen.id_training_run,
        id_ml_model: chosen.id_ml_model,
        model_label: chosen.model_label,
        artifact_dir: chosen.artifact_dir,
        model_file: chosen.model_file
      });
      if (onUpdated) onUpdated(chosen);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to activate model');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Icon icon={settings2Outline} width={22} height={22} />
          <Typography variant="h6">Code Prediction Active Model</Typography>
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        {config && (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography variant="subtitle2">
              Currently active: {config.model_label || config.live?.model_file || 'Default BLSTM'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {config.live?.artifact_dir || config.artifact_dir} ({config.live?.model_file || config.model_file})
            </Typography>
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Select a trained model to serve Code Prediction requests:
        </Typography>

        <List dense sx={{ maxHeight: 340, overflowY: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
          {options.map((opt) => {
            const isSelected = selectedKey === opt.key;
            const isCurrent =
              opt.artifact_dir === (config?.live?.artifact_dir || config?.artifact_dir) &&
              opt.model_file === (config?.live?.model_file || config?.model_file);

            return (
              <ListItemButton
                key={opt.key}
                selected={isSelected}
                onClick={() => setSelectedKey(opt.key)}
                disabled={loading}
              >
                <Radio checked={isSelected} size="small" />
                <ListItemText
                  primary={
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography variant="subtitle2">{opt.model_label}</Typography>
                      {isCurrent && (
                        <Chip
                          size="small"
                          color="success"
                          icon={<Icon icon={checkmarkCircle2Outline} />}
                          label="Active"
                        />
                      )}
                    </Stack>
                  }
                  secondary={opt.subtitle}
                />
              </ListItemButton>
            );
          })}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>
        <LoadingButton
          variant="contained"
          loading={saving}
          disabled={loading}
          onClick={handleSave}
          startIcon={<Icon icon={checkmarkCircle2Outline} />}
        >
          Activate Model
        </LoadingButton>
      </DialogActions>
    </Dialog>
  );
}

PredictorModelDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onUpdated: PropTypes.func
};
