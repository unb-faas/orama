import { useEffect, useState, useCallback, useRef } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Icon } from '@iconify/react';
import plusFill from '@iconify/icons-eva/plus-fill';
import settings2Outline from '@iconify/icons-eva/settings-2-outline';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import editOutline from '@iconify/icons-eva/edit-outline';
import barChart2Outline from '@iconify/icons-eva/bar-chart-2-outline';
import refreshOutline from '@iconify/icons-eva/refresh-outline';
import cloudUploadOutline from '@iconify/icons-eva/cloud-upload-outline';
import playCircleOutline from '@iconify/icons-eva/play-circle-outline';
import outlineTerminal from '@iconify/icons-ic/outline-terminal';
import downloadOutline from '@iconify/icons-eva/download-outline';
import codeOutline from '@iconify/icons-eva/code-outline';
import moreVerticalFill from '@iconify/icons-eva/more-vertical-fill';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  LinearProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import { LoadingButton } from '@mui/lab';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import JsonParametersEditor from '../../components/JsonParametersEditor';
import PredictorModelDialog from '../../components/PredictorModelDialog';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';
import { downloadTrainingRunSeed } from '../../utils/seedGenerator';

const ARCHITECTURES = ['Dense', 'LSTM', 'BLSTM', 'Random Forest', 'GBDT', 'SVR'];
const GBDT_REGRESSORS = ['HistGradientBoosting', 'GradientBoosting', 'XGBoost', 'LightGBM'];
const GBDT_LOSSES = ['squared_error', 'absolute_error', 'huber'];
const SVR_KERNELS = ['rbf', 'linear', 'poly', 'sigmoid'];

const DEFAULT_HYPERPARAMETERS_BY_ARCH = {
  Dense: '{\n  "learning_rate": 0.0113,\n  "loss_function": "mean_squared_error",\n  "start_neurons": 16,\n  "max_neurons": 32,\n  "dropout": false\n}',
  LSTM: '{\n  "learning_rate": 0.0118,\n  "loss_function": "mean_squared_error",\n  "start_neurons": 32,\n  "max_neurons": 32,\n  "dropout": false\n}',
  BLSTM: '{\n  "learning_rate": 0.0124,\n  "loss_function": "mean_squared_error",\n  "start_neurons": 32,\n  "max_neurons": 32,\n  "dropout": false\n}',
  'Random Forest': '{\n  "n_estimators": 100,\n  "max_depth": null,\n  "min_samples_split": 2\n}',
  GBDT: '{\n  "regressor": "HistGradientBoosting",\n  "n_estimators": 200,\n  "learning_rate": 0.05,\n  "max_depth": 6,\n  "min_samples_leaf": 10,\n  "subsample": 0.8,\n  "l2_regularization": 0.1,\n  "loss": "squared_error"\n}',
  SVR: '{\n  "kernel": "rbf",\n  "C": 10.0,\n  "epsilon": 0.1,\n  "gamma": "scale",\n  "degree": 3\n}'
};
const PROVIDERS_LIST = ['aws', 'gcp', 'azure', 'alibaba', 'ibm'];

const DEFAULT_PREPROCESSING = {
  remove_unused_columns: true,
  remove_outliers: false,
  apply_pca: false,
  pca_components: 3,
  split_strategy: 'kfold',
  n_splits: 5,
  test_size: 0.2,
  train_epochs: 20,
  batch_size: 32,
  optimize_hyperparams: false,
  opt_epochs: 5
};

const TrainingIndex = (props) => {
  const [models, setModels] = useState([]);
  const [runs, setRuns] = useState([]);
  const [usecaseTypes, setUsecaseTypes] = useState([]);
  const [predictorConfig, setPredictorConfig] = useState(null);
  const [datasetPreview, setDatasetPreview] = useState(null);
  const [viewMode, handleViewModeChange] = useViewMode('orama_training_view_v2', 'table');
  const [actionMenu, setActionMenu] = useState({ anchorEl: null, run: null });
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Dialogs
  const [openPredictorDialog, setOpenPredictorDialog] = useState(false);
  const [openModelModal, setOpenModelModal] = useState(false);
  const [editingModel, setEditingModel] = useState(null);
  const [modelForm, setModelForm] = useState({
    name: '',
    architecture: 'Dense',
    description: '',
    hyperparameters: '{\n  "units": 64,\n  "dropout": 0.2,\n  "learning_rate": 0.001\n}'
  });

  const [openRunModal, setOpenRunModal] = useState(false);
  const [startingRun, setStartingRun] = useState(false);
  const [runForm, setRunForm] = useState({
    name: '',
    source_type: 'system',
    file: null,
    selectedModelIds: [],
    filterProviders: [],
    filterTypes: [],
    preprocessing: { ...DEFAULT_PREPROCESSING }
  });
  const [modalDatasetPreview, setModalDatasetPreview] = useState(null);
  const [confirmDeleteRun, setConfirmDeleteRun] = useState(null);
  const [logRunId, setLogRunId] = useState(null);
  const logContainerRef = useRef(null);

  const activeLogRun = runs.find((r) => r.id === logRunId) || null;
  useEffect(() => {
    if (logRunId && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logRunId, activeLogRun?.logs]);

  const loadAll = useCallback(async () => {
    try {
      const [modelsRes, runsRes, cfgRes, previewRes, typesRes] = await Promise.all([
        api.list('mlModel', 'backend', { size: 100 }),
        api.list('training/run', 'backend', { size: 100 }),
        api.get('predictorConfig', 'backend'),
        api.get('training/dataset-preview', 'backend'),
        api.list('usecaseType', 'backend', { size: 100, active: 1 })
      ]);
      setModels(modelsRes.data?.data || []);
      setRuns(runsRes.data?.data || []);
      setPredictorConfig(cfgRes.data || null);
      setDatasetPreview(previewRes.data || null);
      setUsecaseTypes(typesRes.data?.data || []);
    } catch (err) {
      props.showMessageError(`Failed to load training data: ${err.message}`);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Poll while any run is pending or training
  useEffect(() => {
    const hasRunning = runs.some((r) => ['pending', 'training'].includes(r.status));
    if (!hasRunning) return undefined;
    const timer = setInterval(() => {
      api.list('training/run', 'backend', { size: 100 }).then((res) => {
        setRuns(res.data?.data || []);
      }).catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [runs]);

  // Update modal dataset preview when system filters change
  useEffect(() => {
    if (!openRunModal || runForm.source_type !== 'system') return;
    const params = {};
    if (runForm.filterProviders.length > 0) params.providers = runForm.filterProviders.join(',');
    if (runForm.filterTypes.length > 0) params.usecase_types = runForm.filterTypes.join(',');
    api.list('training/dataset-preview', 'backend', params)
      .then((res) => setModalDatasetPreview(res.data))
      .catch(() => {});
  }, [openRunModal, runForm.source_type, runForm.filterProviders, runForm.filterTypes]);

  const handleOpenNewModel = () => {
    setEditingModel(null);
    setModelForm({
      name: '',
      architecture: 'Dense',
      description: '',
      hyperparameters: '{\n  "units": 64,\n  "dropout": 0.2,\n  "learning_rate": 0.001\n}'
    });
    setOpenModelModal(true);
  };

  const handleOpenEditModel = (m) => {
    setEditingModel(m);
    setModelForm({
      name: m.name || '',
      architecture: m.architecture || 'Dense',
      description: m.description || '',
      hyperparameters: JSON.stringify(m.hyperparameters || {}, null, 2)
    });
    setOpenModelModal(true);
  };

  const handleSaveModel = async () => {
    let parsedHyper = {};
    try {
      parsedHyper = modelForm.hyperparameters.trim() ? JSON.parse(modelForm.hyperparameters) : {};
    } catch {
      props.showMessageError('Hyperparameters must be valid JSON.');
      return;
    }
    try {
      const payload = {
        name: modelForm.name,
        architecture: modelForm.architecture,
        description: modelForm.description,
        hyperparameters: parsedHyper
      };
      if (editingModel) {
        await api.backendClient.put(`mlModel/${editingModel.id}`, payload);
        props.showMessageSuccess('ML Model updated!');
      } else {
        await api.backendClient.post('mlModel', payload);
        props.showMessageSuccess('ML Model created!');
      }
      setOpenModelModal(false);
      loadAll();
    } catch (err) {
      props.showMessageError(err?.response?.data?.error || err.message || 'Failed to save model');
    }
  };

  const handleDeleteModel = async (id) => {
    try {
      await api.backendClient.delete(`mlModel/${id}`);
      props.showMessageSuccess('ML Model removed!');
      loadAll();
    } catch (err) {
      props.showMessageError(err?.response?.data?.error || err.message || 'Failed to delete model');
    }
  };

  const handleOpenNewRun = () => {
    setRunForm({
      name: `Training Round ${runs.length + 1}`,
      source_type: 'system',
      file: null,
      selectedModelIds: models.map((m) => m.id),
      filterProviders: [],
      filterTypes: [],
      preprocessing: { ...DEFAULT_PREPROCESSING }
    });
    setModalDatasetPreview(datasetPreview);
    setOpenRunModal(true);
  };

  const handleStartRun = async () => {
    if (!runForm.selectedModelIds.length) {
      props.showMessageError('Select at least one ML model to train.');
      return;
    }
    setStartingRun(true);
    try {
      if (runForm.source_type === 'csv') {
        if (!runForm.file) {
          props.showMessageError('Please select a CSV file.');
          setStartingRun(false);
          return;
        }
        const formData = new FormData();
        formData.append('name', runForm.name);
        formData.append('source_type', 'csv');
        formData.append('file', runForm.file);
        formData.append('model_ids', JSON.stringify(runForm.selectedModelIds));
        formData.append('preprocessing_config', JSON.stringify(runForm.preprocessing));
        await api.backendClient.post('training/run', formData);
      } else {
        await api.backendClient.post('training/run', {
          name: runForm.name,
          source_type: 'system',
          model_ids: runForm.selectedModelIds,
          filters: {
            providers: runForm.filterProviders,
            usecase_types: runForm.filterTypes
          },
          preprocessing_config: runForm.preprocessing
        });
      }
      props.showMessageSuccess('Training round started!');
      setOpenRunModal(false);
      loadAll();
    } catch (err) {
      props.showMessageError(err?.response?.data?.error || err.message || 'Failed to start training');
    } finally {
      setStartingRun(false);
    }
  };

  const handleDeleteRun = async () => {
    if (!confirmDeleteRun) return;
    try {
      await api.backendClient.delete(`training/run/${confirmDeleteRun.id}`);
      props.showMessageSuccess('Training round deleted!');
      setConfirmDeleteRun(null);
      loadAll();
    } catch (err) {
      props.showMessageError(err?.response?.data?.error || err.message);
    }
  };

  const handleDownloadRunJson = async (run) => {
    try {
      const res = await api.get(`training/run/${run.id}`);
      const fullRun = res?.data || run;
      const modelIds = Array.isArray(fullRun.model_ids) ? fullRun.model_ids.map(Number) : [];
      const fallbackModelsConfig = models
        .filter((m) => modelIds.includes(Number(m.id)))
        .map((m) => ({
          id: m.id,
          name: m.name,
          architecture: m.architecture,
          description: m.description,
          hyperparameters: m.hyperparameters || {}
        }));
      const exportPayload = {
        ...fullRun,
        execution_configuration: {
          dataset_source: fullRun.dataset_source,
          dataset_filename: fullRun.dataset_filename || null,
          preprocessing_config: fullRun.preprocessing_config || {},
          status: fullRun.status,
          started_at: fullRun.started_at || null,
          finished_at: fullRun.finished_at || null
        },
        dataset_metrics: fullRun.dataset_summary || fullRun.dataset_stats || {},
        models_configuration:
          Array.isArray(fullRun.models_config) && fullRun.models_config.length > 0
            ? fullRun.models_config
            : fallbackModelsConfig
      };
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeName = String(fullRun.name || `run_${fullRun.id}`)
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_');
      link.download = `training-${safeName}-${fullRun.id}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      props.showMessageError(`Failed to download JSON: ${err.message}`);
    }
  };

  const handleGenerateRunSeed = async (run) => {
    try {
      const res = await api.get(`training/run/${run.id}/export`);
      const fullRun = res?.data || run;
      downloadTrainingRunSeed(fullRun, models);
      const fileCount = Object.keys(fullRun.artifacts || {}).length;
      props.showMessageSuccess(
        `Training run seed generated (${fileCount} artifact file(s) embedded).`
      );
    } catch (err) {
      props.showMessageError(`Failed to generate seed: ${err.message}`);
    }
  };

  const filteredRuns = runs.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (searchFilter && !String(r.name || '').toLowerCase().includes(searchFilter.toLowerCase())) {
      return false;
    }
    return true;
  });

  const renderStatusChip = (status) => {
    const color =
      status === 'finished' ? 'success' : status === 'training' ? 'info' : status === 'error' ? 'error' : 'default';
    return <Chip size="small" color={color} label={status.toUpperCase()} />;
  };

  const getBestMetric = (run) => {
    const modelsMap = run?.results?.models;
    if (!modelsMap) return null;
    const entries = Object.values(modelsMap);
    if (!entries.length) return null;
    entries.sort((a, b) => (b.metrics?.r2 ?? -Infinity) - (a.metrics?.r2 ?? -Infinity));
    return entries[0];
  };

  return (
    <Page title="Training | Orama Framework">
      <Container maxWidth="xl">
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3} flexWrap="wrap" gap={2}>
          <PageTitle
            section="training"
            info={{
              title: 'AI Model Training & Evolution',
              purpose:
                'Register neural architectures (Dense, LSTM, BLSTM), train them using system benchmark executions enriched with Halstead code metrics or custom CSV datasets, compare MAE/MSE/RMSE/MAPE/R² and Critical Difference, and activate any trained model for Code Prediction.',
              operations: [
                {
                  name: 'Register ML Models',
                  description: 'Define Dense, LSTM, or BLSTM models with custom hyperparameters.'
                },
                {
                  name: 'Start Training Round',
                  description:
                    'Compose datasets from system benchmark executions or CSV upload, configure preprocessing (outliers, PCA, K-Fold, Hyperopt), and train multiple models together.'
                },
                {
                  name: 'Compare & Activate',
                  description:
                    'Inspect Observations vs Predictions, Critical Difference (Nemenyi), and Loss curves, then promote a model to live Code Prediction.'
                }
              ],
              tip: 'As you run more benchmarks, the Dataset Readiness banner tracks new executions so you know when to retrain and evolve your models.'
            }}
          >
            Training
          </PageTitle>

          <Stack direction="row" spacing={1.5}>
            <Button
              variant="outlined"
              startIcon={<Icon icon={settings2Outline} />}
              onClick={() => setOpenPredictorDialog(true)}
            >
              Active Predictor Model
            </Button>
            <Button
              variant="contained"
              startIcon={<Icon icon={playCircleOutline} />}
              onClick={handleOpenNewRun}
            >
              New Training Round
            </Button>
          </Stack>
        </Stack>

        {/* Active Model + Dataset Readiness Evolution Banners */}
        <Grid container spacing={2.5} mb={3}>
          <Grid item xs={12} md={5}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography variant="subtitle1">Active Code Prediction Model</Typography>
                  <Button size="small" onClick={() => setOpenPredictorDialog(true)}>
                    Change
                  </Button>
                </Stack>
                <Typography variant="h6" color="primary.main">
                  {predictorConfig?.model_label || 'Default Pre-trained BLSTM'}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  Artifact: {predictorConfig?.live?.model_file || predictorConfig?.model_file || 'model_BLSTM.keras'}
                </Typography>
                {predictorConfig?.live?.supported_providers?.length > 0 && (
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" gap={0.5} mt={1.5}>
                    {predictorConfig.live.supported_providers.map((p) => (
                      <Chip key={p} size="small" variant="outlined" label={p.toUpperCase()} />
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>


        {/* Actions Submenu (...) */}
        <Menu
          anchorEl={actionMenu.anchorEl}
          open={Boolean(actionMenu.anchorEl)}
          onClose={() => setActionMenu({ anchorEl: null, run: null })}
        >
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleDownloadRunJson(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={downloadOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Download JSON</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleGenerateRunSeed(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={codeOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Generate Seed (.js)</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setLogRunId(target.id);
            }}
          >
            <ListItemIcon>
              <Icon icon={outlineTerminal} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>View Log</ListItemText>
          </MenuItem>
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setConfirmDeleteRun(target);
            }}
          >
            <ListItemIcon sx={{ color: 'error.main' }}>
              <Icon icon={trash2Outline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        </Menu>
          </Grid>

          <Grid item xs={12} md={7}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography variant="subtitle1">System Dataset Readiness & Evolution</Typography>
                  <Tooltip title="Refresh Dataset Summary">
                    <IconButton size="small" onClick={loadAll}>
                      <Icon icon={refreshOutline} />
                    </IconButton>
                  </Tooltip>
                </Stack>
                {datasetPreview ? (
                  <>
                    <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" mb={1.5}>
                      <Chip
                        color="primary"
                        label={`${datasetPreview.total_records || 0} Total Records`}
                      />
                      <Chip
                        variant="outlined"
                        label={`${datasetPreview.total_executions || 0} Completed Executions`}
                      />
                      {datasetPreview.new_executions_since_last_run > 0 && (
                        <Chip
                          color="warning"
                          label={`+${datasetPreview.new_executions_since_last_run} New Executions (${datasetPreview.new_records_since_last_run} records) since last run`}
                        />
                      )}
                    </Stack>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                      By Provider:
                    </Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" gap={0.5} mb={1}>
                      {(datasetPreview.by_provider || []).length === 0 ? (
                        <Typography variant="caption" color="text.disabled">No executions yet</Typography>
                      ) : (
                        datasetPreview.by_provider.map((p) => (
                          <Chip
                            key={p.provider}
                            size="small"
                            variant="outlined"
                            label={`${p.provider.toUpperCase()}: ${p.records}`}
                          />
                        ))
                      )}
                    </Stack>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                      By Use Case Type:
                    </Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" gap={0.5}>
                      {(datasetPreview.by_usecase_type || []).length === 0 ? (
                        <Typography variant="caption" color="text.disabled">No executions yet</Typography>
                      ) : (
                        datasetPreview.by_usecase_type.map((t) => (
                          <Chip
                            key={t.type}
                            size="small"
                            color="secondary"
                            variant="outlined"
                            label={`${t.type.replace('_', ' ')}: ${t.records}`}
                          />
                        ))
                      )}
                    </Stack>
                  </>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Loading dataset summary...
                  </Typography>
                )}
              </CardContent>
            </Card>


        {/* Actions Submenu (...) */}
        <Menu
          anchorEl={actionMenu.anchorEl}
          open={Boolean(actionMenu.anchorEl)}
          onClose={() => setActionMenu({ anchorEl: null, run: null })}
        >
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleDownloadRunJson(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={downloadOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Download JSON</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleGenerateRunSeed(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={codeOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Generate Seed (.js)</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setLogRunId(target.id);
            }}
          >
            <ListItemIcon>
              <Icon icon={outlineTerminal} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>View Log</ListItemText>
          </MenuItem>
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setConfirmDeleteRun(target);
            }}
          >
            <ListItemIcon sx={{ color: 'error.main' }}>
              <Icon icon={trash2Outline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        </Menu>
          </Grid>
        </Grid>

        {/* Registered ML Models */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">Registered Model Architectures ({models.length})</Typography>
              <Button size="small" variant="outlined" startIcon={<Icon icon={plusFill} />} onClick={handleOpenNewModel}>
                Register Model
              </Button>
            </Stack>
            <Grid container spacing={2}>
              {models.map((m) => (
                <Grid item xs={12} sm={6} md={4} key={m.id}>
                  <Card variant="outlined" sx={{ height: '100%' }}>
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                        <Box>
                          <Typography variant="subtitle1">{m.name}</Typography>
                          <Chip size="small" color="info" label={m.architecture} sx={{ mt: 0.5 }} />
                        </Box>
                        <Stack direction="row" spacing={0.5}>
                          <IconButton size="small" onClick={() => handleOpenEditModel(m)}>
                            <Icon icon={editOutline} />
                          </IconButton>
                          <IconButton size="small" color="error" onClick={() => handleDeleteModel(m.id)}>
                            <Icon icon={trash2Outline} />
                          </IconButton>
                        </Stack>
                      </Stack>
                      {m.description && (
                        <Typography variant="body2" color="text.secondary" mt={1}>
                          {m.description}
                        </Typography>
                      )}
                      <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 1 }}>
                        Hyperparameters: {JSON.stringify(m.hyperparameters || {})}
                      </Typography>
                    </CardContent>
                  </Card>


        {/* Actions Submenu (...) */}
        <Menu
          anchorEl={actionMenu.anchorEl}
          open={Boolean(actionMenu.anchorEl)}
          onClose={() => setActionMenu({ anchorEl: null, run: null })}
        >
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleDownloadRunJson(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={downloadOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Download JSON</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleGenerateRunSeed(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={codeOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Generate Seed (.js)</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setLogRunId(target.id);
            }}
          >
            <ListItemIcon>
              <Icon icon={outlineTerminal} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>View Log</ListItemText>
          </MenuItem>
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setConfirmDeleteRun(target);
            }}
          >
            <ListItemIcon sx={{ color: 'error.main' }}>
              <Icon icon={trash2Outline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        </Menu>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>


        {/* Actions Submenu (...) */}
        <Menu
          anchorEl={actionMenu.anchorEl}
          open={Boolean(actionMenu.anchorEl)}
          onClose={() => setActionMenu({ anchorEl: null, run: null })}
        >
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleDownloadRunJson(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={downloadOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Download JSON</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleGenerateRunSeed(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={codeOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Generate Seed (.js)</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setLogRunId(target.id);
            }}
          >
            <ListItemIcon>
              <Icon icon={outlineTerminal} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>View Log</ListItemText>
          </MenuItem>
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setConfirmDeleteRun(target);
            }}
          >
            <ListItemIcon sx={{ color: 'error.main' }}>
              <Icon icon={trash2Outline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        </Menu>

        {/* Training Rounds */}
        <Card>
          <CardContent>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ sm: 'center' }}
              spacing={2}
              mb={2.5}
            >
              <Typography variant="h6">Training Rounds ({filteredRuns.length})</Typography>
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                <TextField
                  size="small"
                  placeholder="Search training round..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                />
                <TextField
                  select
                  size="small"
                  label="Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  sx={{ minWidth: 130 }}
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="training">Training</MenuItem>
                  <MenuItem value="finished">Finished</MenuItem>
                  <MenuItem value="error">Error</MenuItem>
                </TextField>
                {(searchFilter || statusFilter !== 'all') && (
                  <Button
                    size="small"
                    onClick={() => {
                      setSearchFilter('');
                      setStatusFilter('all');
                    }}
                  >
                    Clear Filters
                  </Button>
                )}
                <ViewModeToggle
                  value={viewMode}
                  onChange={handleViewModeChange}
                />
              </Stack>
            </Stack>

            {filteredRuns.length === 0 ? (
              <Box py={5} textAlign="center">
                <Typography variant="subtitle1" gutterBottom>
                  No training rounds found
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {runs.length === 0
                    ? 'Click "New Training Round" to train models on your benchmark executions or a CSV dataset.'
                    : 'Try adjusting or clearing your search/status filters.'}
                </Typography>
              </Box>
            ) : viewMode === 'cards' ? (
              <Grid container spacing={2.5}>
                {filteredRuns.map((run) => {
                  const best = getBestMetric(run);
                  const summary = run.dataset_summary || {};
                  return (
                    <Grid item xs={12} md={6} key={run.id}>
                      <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" mb={1}>
                            <Box>
                              <Typography variant="subtitle1">{run.name}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                Source: {run.source_type === 'csv' ? `CSV (${run.dataset_filename})` : 'System Executions + Halstead'}
                              </Typography>
                            </Box>
                            {renderStatusChip(run.status)}
                          </Stack>

                          {run.status === 'training' && (
                            <Box my={1.5}>
                              <LinearProgress />
                              <Typography variant="caption" color="info.main">
                                {run.current_step || 'Training...'}
                              </Typography>
                            </Box>
                          )}

                          {run.status === 'error' && run.error_message && (
                            <Alert severity="error" sx={{ my: 1 }}>
                              {run.error_message}
                            </Alert>
                          )}

                          <Stack direction="row" spacing={1} flexWrap="wrap" gap={0.5} my={1.5}>
                            <Chip
                              size="small"
                              color="primary"
                              variant="outlined"
                              label={`${summary.total_records || 0} Records`}
                            />
                            {(summary.by_provider || []).map((p) => {
                              const total = Number(summary.total_records || 0);
                              const pct = total > 0 ? ((Number(p.records || 0) / total) * 100).toFixed(1) : '0.0';
                              return (
                                <Chip
                                  key={p.provider}
                                  size="small"
                                  variant="outlined"
                                  label={`${String(p.provider).toUpperCase()}: ${pct}%`}
                                />
                              );
                            })}
                            {(summary.by_usecase_type || []).map((t) => {
                              const total = Number(summary.total_records || 0);
                              const pct = total > 0 ? ((Number(t.records || 0) / total) * 100).toFixed(1) : '0.0';
                              return (
                                <Chip
                                  key={t.type}
                                  size="small"
                                  color="secondary"
                                  variant="outlined"
                                  label={`${String(t.type).replace('_', ' ')}: ${pct}%`}
                                />
                              );
                            })}
                          </Stack>

                          {best && (
                            <Typography variant="body2" color="text.secondary" mb={1.5}>
                              Best: <strong>{best.name}</strong> ({best.architecture}) — R²:{' '}
                              <strong>{Number(best.metrics?.r2 ?? 0).toFixed(4)}</strong> | RMSE:{' '}
                              <strong>{Number(best.metrics?.rmse ?? 0).toFixed(2)}</strong>
                            </Typography>
                          )}

                          <Divider sx={{ my: 1.5 }} />
                          <Stack direction="row" justifyContent="flex-end" alignItems="center" spacing={1}>
                            <Button
                              size="small"
                              variant="contained"
                              component={RouterLink}
                              to={`/dashboard/training/${run.id}`}
                              startIcon={<Icon icon={barChart2Outline} />}
                            >
                              View Results & Charts
                            </Button>
                            <IconButton
                              size="small"
                              onClick={(e) => setActionMenu({ anchorEl: e.currentTarget, run })}
                            >
                              <Icon icon={moreVerticalFill} />
                            </IconButton>
                          </Stack>
                        </CardContent>
                      </Card>


        {/* Actions Submenu (...) */}
        <Menu
          anchorEl={actionMenu.anchorEl}
          open={Boolean(actionMenu.anchorEl)}
          onClose={() => setActionMenu({ anchorEl: null, run: null })}
        >
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleDownloadRunJson(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={downloadOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Download JSON</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleGenerateRunSeed(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={codeOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Generate Seed (.js)</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setLogRunId(target.id);
            }}
          >
            <ListItemIcon>
              <Icon icon={outlineTerminal} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>View Log</ListItemText>
          </MenuItem>
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setConfirmDeleteRun(target);
            }}
          >
            <ListItemIcon sx={{ color: 'error.main' }}>
              <Icon icon={trash2Outline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        </Menu>
                    </Grid>
                  );
                })}
              </Grid>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>ID</TableCell>
                      <TableCell>Name</TableCell>
                      <TableCell>Source</TableCell>
                      <TableCell>Dataset Size</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Best Model (R²)</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredRuns.map((run) => {
                      const best = getBestMetric(run);
                      return (
                        <TableRow key={run.id} hover>
                          <TableCell>{run.id}</TableCell>
                          <TableCell>{run.name}</TableCell>
                          <TableCell>{run.source_type === 'csv' ? run.dataset_filename : 'System'}</TableCell>
                          <TableCell>{run.dataset_summary?.total_records || 0} rows</TableCell>
                          <TableCell>{renderStatusChip(run.status)}</TableCell>
                          <TableCell>
                            {best ? `${best.name} (${Number(best.metrics?.r2 ?? 0).toFixed(4)})` : '-'}
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
                              <Button
                                size="small"
                                variant="outlined"
                                component={RouterLink}
                                to={`/dashboard/training/${run.id}`}
                                startIcon={<Icon icon={barChart2Outline} />}
                              >
                                Details
                              </Button>
                              <IconButton
                                size="small"
                                onClick={(e) => setActionMenu({ anchorEl: e.currentTarget, run })}
                              >
                                <Icon icon={moreVerticalFill} />
                              </IconButton>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>

        {/* Actions Submenu (...) */}
        <Menu
          anchorEl={actionMenu.anchorEl}
          open={Boolean(actionMenu.anchorEl)}
          onClose={() => setActionMenu({ anchorEl: null, run: null })}
        >
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleDownloadRunJson(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={downloadOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Download JSON</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) handleGenerateRunSeed(target);
            }}
          >
            <ListItemIcon>
              <Icon icon={codeOutline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Generate Seed (.js)</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setLogRunId(target.id);
            }}
          >
            <ListItemIcon>
              <Icon icon={outlineTerminal} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>View Log</ListItemText>
          </MenuItem>
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              const target = actionMenu.run;
              setActionMenu({ anchorEl: null, run: null });
              if (target) setConfirmDeleteRun(target);
            }}
          >
            <ListItemIcon sx={{ color: 'error.main' }}>
              <Icon icon={trash2Outline} width={18} height={18} />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        </Menu>

        {/* Register / Edit Model Modal */}
        <Dialog open={openModelModal} onClose={() => setOpenModelModal(false)} maxWidth="sm" fullWidth>
          <DialogTitle>{editingModel ? 'Edit ML Model' : 'Register ML Model'}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2.5} mt={0.5}>
              <TextField
                label="Model Name"
                fullWidth
                value={modelForm.name}
                onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })}
              />
              <TextField
                select
                label="Architecture"
                fullWidth
                value={modelForm.architecture}
                onChange={(e) => {
                  const nextArch = e.target.value;
                  const nextHyper =
                    !editingModel && DEFAULT_HYPERPARAMETERS_BY_ARCH[nextArch]
                      ? DEFAULT_HYPERPARAMETERS_BY_ARCH[nextArch]
                      : modelForm.hyperparameters;
                  setModelForm({ ...modelForm, architecture: nextArch, hyperparameters: nextHyper });
                }}
              >
                {ARCHITECTURES.map((a) => (
                  <MenuItem key={a} value={a}>
                    {a}
                  </MenuItem>
                ))}
              </TextField>
              {modelForm.architecture === 'GBDT' && (() => {
                let parsed = {};
                try {
                  parsed = JSON.parse(modelForm.hyperparameters || '{}');
                } catch (_) {
                  parsed = {};
                }
                const currentReg = GBDT_REGRESSORS.includes(parsed.regressor) ? parsed.regressor : 'HistGradientBoosting';
                const currentLoss = GBDT_LOSSES.includes(parsed.loss) ? parsed.loss : 'squared_error';
                const updateGbdtField = (field, val) => {
                  let base = {};
                  try {
                    base = JSON.parse(modelForm.hyperparameters || '{}');
                  } catch (_) {
                    base = JSON.parse(DEFAULT_HYPERPARAMETERS_BY_ARCH.GBDT);
                  }
                  setModelForm({
                    ...modelForm,
                    hyperparameters: JSON.stringify({ ...base, [field]: val }, null, 2)
                  });
                };
                return (
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        label="GBDT Regressor"
                        fullWidth
                        value={currentReg}
                        onChange={(e) => updateGbdtField('regressor', e.target.value)}
                      >
                        {GBDT_REGRESSORS.map((r) => (
                          <MenuItem key={r} value={r}>
                            {r}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        label="Loss Function"
                        fullWidth
                        value={currentLoss}
                        onChange={(e) => updateGbdtField('loss', e.target.value)}
                      >
                        {GBDT_LOSSES.map((l) => (
                          <MenuItem key={l} value={l}>
                            {l}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                  </Grid>
                );
              })()}
              {modelForm.architecture === 'SVR' && (() => {
                let parsed = {};
                try {
                  parsed = JSON.parse(modelForm.hyperparameters || '{}');
                } catch (_) {
                  parsed = {};
                }
                const currentKernel = SVR_KERNELS.includes(parsed.kernel) ? parsed.kernel : 'rbf';
                const updateSvrKernel = (val) => {
                  let base = {};
                  try {
                    base = JSON.parse(modelForm.hyperparameters || '{}');
                  } catch (_) {
                    base = JSON.parse(DEFAULT_HYPERPARAMETERS_BY_ARCH.SVR);
                  }
                  setModelForm({
                    ...modelForm,
                    hyperparameters: JSON.stringify({ ...base, kernel: val }, null, 2)
                  });
                };
                return (
                  <TextField
                    select
                    label="SVR Kernel"
                    fullWidth
                    value={currentKernel}
                    onChange={(e) => updateSvrKernel(e.target.value)}
                  >
                    {SVR_KERNELS.map((k) => (
                      <MenuItem key={k} value={k}>
                        {k}
                      </MenuItem>
                    ))}
                  </TextField>
                );
              })()}
              <TextField
                label="Description"
                fullWidth
                multiline
                rows={2}
                value={modelForm.description}
                onChange={(e) => setModelForm({ ...modelForm, description: e.target.value })}
              />
              <JsonParametersEditor
                name="ml-model-hyperparameters-editor"
                label="Hyperparameters (JSON)"
                height="220px"
                value={modelForm.hyperparameters}
                onChange={(val) => setModelForm({ ...modelForm, hyperparameters: val })}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenModelModal(false)}>Cancel</Button>
            <Button variant="contained" onClick={handleSaveModel}>
              Save Model
            </Button>
          </DialogActions>
        </Dialog>

        {/* New Training Round Modal */}
        <Dialog open={openRunModal} onClose={() => setOpenRunModal(false)} maxWidth="md" fullWidth>
          <DialogTitle>Start New Training Round</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={3} mt={0.5}>
              <TextField
                label="Training Round Name"
                fullWidth
                value={runForm.name}
                onChange={(e) => setRunForm({ ...runForm, name: e.target.value })}
              />

              <TextField
                select
                label="Dataset Source"
                fullWidth
                value={runForm.source_type}
                onChange={(e) => setRunForm({ ...runForm, source_type: e.target.value })}
              >
                <MenuItem value="system">System Benchmark Executions + Halstead Metrics</MenuItem>
                <MenuItem value="csv">Upload CSV Dataset File</MenuItem>
              </TextField>

              {runForm.source_type === 'system' ? (
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle2" gutterBottom>
                      System Dataset Filters (optional — leave empty to include all)
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" gap={0.5} mb={1.5}>
                      {PROVIDERS_LIST.map((p) => {
                        const active = runForm.filterProviders.includes(p);
                        return (
                          <Chip
                            key={p}
                            label={p.toUpperCase()}
                            color={active ? 'primary' : 'default'}
                            variant={active ? 'filled' : 'outlined'}
                            onClick={() =>
                              setRunForm({
                                ...runForm,
                                filterProviders: active
                                  ? runForm.filterProviders.filter((x) => x !== p)
                                  : [...runForm.filterProviders, p]
                              })
                            }
                          />
                        );
                      })}
                    </Stack>
                    <Stack direction="row" spacing={1} flexWrap="wrap" gap={0.5} mb={2}>
                      {usecaseTypes.map((t) => {
                        const active = runForm.filterTypes.includes(t.slug);
                        return (
                          <Chip
                            key={t.slug}
                            label={t.name}
                            color={active ? 'secondary' : 'default'}
                            variant={active ? 'filled' : 'outlined'}
                            onClick={() =>
                              setRunForm({
                                ...runForm,
                                filterTypes: active
                                  ? runForm.filterTypes.filter((x) => x !== t.slug)
                                  : [...runForm.filterTypes, t.slug]
                              })
                            }
                          />
                        );
                      })}
                    </Stack>
                    {modalDatasetPreview && (
                      <Alert severity={modalDatasetPreview.total_records >= 10 ? 'info' : 'warning'}>
                        Selected Dataset: <strong>{modalDatasetPreview.total_records} records</strong> across{' '}
                        <strong>{modalDatasetPreview.total_executions} executions</strong>.
                        {modalDatasetPreview.total_records < 10 &&
                          ' At least 10 system benchmark records are required to train from system executions — run benchmarks first or switch Dataset Source to Upload CSV.'}
                      </Alert>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <Box>
                  <Button variant="outlined" component="label" startIcon={<Icon icon={cloudUploadOutline} />}>
                    {runForm.file ? runForm.file.name : 'Choose CSV File'}
                    <input
                      type="file"
                      accept=".csv"
                      hidden
                      onChange={(e) => setRunForm({ ...runForm, file: e.target.files?.[0] || null })}
                    />
                  </Button>
                </Box>
              )}

              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Models to Train & Compare
                </Typography>
                <Stack direction="row" spacing={2} flexWrap="wrap">
                  {models.map((m) => (
                    <FormControlLabel
                      key={m.id}
                      control={
                        <Checkbox
                          checked={runForm.selectedModelIds.includes(m.id)}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...runForm.selectedModelIds, m.id]
                              : runForm.selectedModelIds.filter((id) => id !== m.id);
                            setRunForm({ ...runForm, selectedModelIds: next });
                          }}
                        />
                      }
                      label={`${m.name} (${m.architecture})`}
                    />
                  ))}
                </Stack>
              </Box>

              <Divider />
              <Typography variant="subtitle2">Preprocessing & Training Configuration</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={runForm.preprocessing.remove_unused_columns}
                        onChange={(e) =>
                          setRunForm({
                            ...runForm,
                            preprocessing: { ...runForm.preprocessing, remove_unused_columns: e.target.checked }
                          })
                        }
                      />
                    }
                    label="Remove Unused Columns"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={runForm.preprocessing.remove_outliers}
                        onChange={(e) =>
                          setRunForm({
                            ...runForm,
                            preprocessing: { ...runForm.preprocessing, remove_outliers: e.target.checked }
                          })
                        }
                      />
                    }
                    label="Remove Outliers (IQR)"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={runForm.preprocessing.apply_pca}
                        onChange={(e) =>
                          setRunForm({
                            ...runForm,
                            preprocessing: { ...runForm.preprocessing, apply_pca: e.target.checked }
                          })
                        }
                      />
                    }
                    label="Apply PCA"
                  />
                </Grid>

                <Grid item xs={12} sm={4}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Validation Strategy"
                    value={runForm.preprocessing.split_strategy}
                    onChange={(e) =>
                      setRunForm({
                        ...runForm,
                        preprocessing: { ...runForm.preprocessing, split_strategy: e.target.value }
                      })
                    }
                  >
                    <MenuItem value="kfold">K-Fold Cross Validation</MenuItem>
                    <MenuItem value="holdout">Train / Test Split</MenuItem>
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    type="number"
                    fullWidth
                    size="small"
                    label={runForm.preprocessing.split_strategy === 'kfold' ? 'K-Folds' : 'Test Size (0.1 - 0.5)'}
                    value={
                      runForm.preprocessing.split_strategy === 'kfold'
                        ? runForm.preprocessing.n_splits
                        : runForm.preprocessing.test_size
                    }
                    onChange={(e) =>
                      setRunForm({
                        ...runForm,
                        preprocessing: {
                          ...runForm.preprocessing,
                          [runForm.preprocessing.split_strategy === 'kfold' ? 'n_splits' : 'test_size']: Number(
                            e.target.value
                          )
                        }
                      })
                    }
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    type="number"
                    fullWidth
                    size="small"
                    label="Training Epochs"
                    value={runForm.preprocessing.train_epochs}
                    onChange={(e) =>
                      setRunForm({
                        ...runForm,
                        preprocessing: { ...runForm.preprocessing, train_epochs: Number(e.target.value) }
                      })
                    }
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    type="number"
                    fullWidth
                    size="small"
                    label="Batch Size"
                    value={runForm.preprocessing.batch_size}
                    onChange={(e) =>
                      setRunForm({
                        ...runForm,
                        preprocessing: { ...runForm.preprocessing, batch_size: Number(e.target.value) }
                      })
                    }
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={runForm.preprocessing.optimize_hyperparams}
                        onChange={(e) =>
                          setRunForm({
                            ...runForm,
                            preprocessing: { ...runForm.preprocessing, optimize_hyperparams: e.target.checked }
                          })
                        }
                      />
                    }
                    label="Hyperopt Optimization"
                  />
                </Grid>
                {runForm.preprocessing.optimize_hyperparams && (
                  <Grid item xs={12} sm={4}>
                    <TextField
                      type="number"
                      fullWidth
                      size="small"
                      label="Optimization Epochs"
                      value={runForm.preprocessing.opt_epochs}
                      onChange={(e) =>
                        setRunForm({
                          ...runForm,
                          preprocessing: { ...runForm.preprocessing, opt_epochs: Number(e.target.value) }
                        })
                      }
                    />
                  </Grid>
                )}
              </Grid>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenRunModal(false)}>Cancel</Button>
            <LoadingButton
              variant="contained"
              loading={startingRun}
              disabled={
                runForm.source_type === 'system' &&
                (modalDatasetPreview?.total_records ?? 0) < 10
              }
              onClick={handleStartRun}
            >
              Start Training
            </LoadingButton>
          </DialogActions>
        </Dialog>

        {/* Confirm Delete Run */}
        <Dialog open={Boolean(confirmDeleteRun)} onClose={() => setConfirmDeleteRun(null)}>
          <DialogTitle>Delete Training Round</DialogTitle>
          <DialogContent>
            <Typography>
              Are you sure you want to delete <strong>{confirmDeleteRun?.name}</strong>?
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setConfirmDeleteRun(null)}>Cancel</Button>
            <Button color="error" variant="contained" onClick={handleDeleteRun}>
              Delete
            </Button>
          </DialogActions>
        </Dialog>

        <PredictorModelDialog
          open={openPredictorDialog}
          onClose={() => setOpenPredictorDialog(false)}
          onUpdated={() => {
            props.showMessageSuccess('Active Code Prediction model updated!');
            loadAll();
          }}
        />

        {/* Execution Log Modal */}
        {(() => {
          const activeLogRun = runs.find((r) => r.id === logRunId) || null;
          return (
            <Dialog open={Boolean(logRunId)} onClose={() => setLogRunId(null)} maxWidth="md" fullWidth>
              <DialogTitle>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Icon icon={outlineTerminal} width={22} height={22} />
                    <Typography variant="h6">
                      Training Execution Log {activeLogRun ? `— ${activeLogRun.name}` : ''}
                    </Typography>
                  </Stack>
                  {activeLogRun && renderStatusChip(activeLogRun.status)}
                </Stack>
              </DialogTitle>
              <DialogContent dividers>
                <Box
                  component="pre"
                  ref={logContainerRef}
                  sx={{
                    m: 0,
                    p: 2,
                    bgcolor: '#111827',
                    color: '#e5e7eb',
                    borderRadius: 1,
                    fontFamily: 'monospace',
                    fontSize: '0.82rem',
                    lineHeight: 1.5,
                    maxHeight: 440,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word'
                  }}
                >
                  {activeLogRun?.logs ||
                    (activeLogRun?.status === 'training'
                      ? 'Waiting for training logs...'
                      : 'No execution logs recorded for this round.')}
                </Box>
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setLogRunId(null)}>Close</Button>
              </DialogActions>
            </Dialog>
          );
        })()}
      </Container>
    </Page>
  );
};

export default withSnackbar(TrainingIndex);
