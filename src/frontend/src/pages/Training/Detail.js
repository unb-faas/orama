import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, Link as RouterLink } from 'react-router-dom';
import ReactApexChart from 'react-apexcharts';
import { Icon } from '@iconify/react';
import arrowBackOutline from '@iconify/icons-eva/arrow-back-outline';
import checkmarkCircle2Outline from '@iconify/icons-eva/checkmark-circle-2-outline';
import outlineTerminal from '@iconify/icons-ic/outline-terminal';
import infoOutline from '@iconify/icons-eva/info-outline';
import downloadOutline from '@iconify/icons-eva/download-outline';
import codeOutline from '@iconify/icons-eva/code-outline';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  LinearProgress,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography
} from '@mui/material';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import ConfirmDialog from '../../components/ConfirmDialog';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';
import { downloadTrainingRunSeed } from '../../utils/seedGenerator';

const METRIC_INFO = {
  mae: {
    title: 'MAE — Mean Absolute Error',
    formula: 'MAE = (1 / n) × Σ |y_observed − y_predicted|',
    description:
      'Measures the average absolute difference (in milliseconds) between predicted and actual execution durations, treating all errors linearly.',
    interpretation:
      'Lower is better (0 = perfect prediction). Easy to interpret directly in ms because it is in the same unit as the target.'
  },
  mse: {
    title: 'MSE — Mean Squared Error',
    formula: 'MSE = (1 / n) × Σ (y_observed − y_predicted)²',
    description:
      'Averages the squared differences between predicted and actual durations, penalizing large prediction errors much more heavily than small ones.',
    interpretation:
      'Lower is better (0 = perfect prediction). Useful for spotting models that occasionally make large mistakes.'
  },
  rmse: {
    title: 'RMSE — Root Mean Squared Error',
    formula: 'RMSE = √[ (1 / n) × Σ (y_observed − y_predicted)² ]',
    description:
      'Square root of MSE, bringing the error back to milliseconds while still giving higher weight to large outliers.',
    interpretation:
      'Lower is better. Compare RMSE against MAE: if RMSE is much larger than MAE, the model has high-error outliers.'
  },
  mape: {
    title: 'MAPE — Mean Absolute Percentage Error',
    formula: 'MAPE = (100% / n) × Σ | (y_observed − y_predicted) / y_observed |',
    description:
      'Measures average prediction error as a percentage of the actual observed duration.',
    interpretation:
      'Lower is better (0% = perfect). Under 10% is generally very accurate; beware that very small actual durations (< 5 ms) can inflate MAPE.'
  },
  r2: {
    title: 'R² — Coefficient of Determination',
    formula: 'R² = 1 − [ Σ(y_obs − y_pred)² / Σ(y_obs − mean(y_obs))² ]',
    description:
      'Represents the proportion of variance in execution duration explained by the model.',
    interpretation:
      'Higher is better (1.0 = perfect fit, 0.0 = no better than predicting the mean, negative = worse than predicting the mean).'
  },
  evaluation: {
    title: 'Evaluation — Overall Quality & Round Winner',
    formula: 'Rank by highest R², then lowest RMSE and MAE; Quality Tier from R²',
    description:
      'Classifies each model into Excellent (R² ≥ 0.90), Good (R² ≥ 0.75), Fair (R² ≥ 0.50), or Poor (R² < 0.50), and highlights the top-performing model of the round with a ★ Best badge.',
    interpretation:
      'Use the ★ Best badge together with the Critical Difference diagram to see whether the top model is significantly better than the runner-up.'
  }
};

const CARD_INFO = {
  datasetOverview: {
    title: 'Dataset Overview',
    description:
      'Shows the total number of execution samples used to train and evaluate the models in this round, along with the data source (System Benchmark Executions + Halstead metrics or uploaded CSV).',
    interpretation:
      'Larger, more diverse datasets generally produce more stable models and higher R² generalization across unseen workloads.'
  },
  byProvider: {
    title: 'Distribution by Provider',
    description:
      'Breaks down how many training samples belong to each cloud provider (e.g., AWS Lambda, GCP Cloud Functions, Azure Functions, Alibaba FC).',
    interpretation:
      'Check for severe class imbalance: if one provider dominates 90%+ of records, predictions for underrepresented providers may be less accurate.'
  },
  byUsecaseType: {
    title: 'Distribution by Use Case Type',
    description:
      'Breaks down samples across workload categories (Calculator, API to Object Storage, API to DBaaS, Genetic Sequences Aligner).',
    interpretation:
      'Broad coverage across workload types helps the model learn how Halstead code complexity interacts with I/O vs CPU-bound functions.'
  },
  evaluationMetrics: {
    title: 'Model Evaluation Metrics',
    description:
      'Summarizes test-set accuracy for every architecture trained in this round and lets you promote any model to live Code Prediction.',
    interpretation:
      'Look for the lowest MAE/MSE/RMSE/MAPE and highest R² (closest to 1.0). Click "(i)" next to any metric column for its formula and details.'
  },
  boxplot: {
    title: 'Metrics Boxplot Comparison (K-Fold Distribution)',
    description:
      'Visualizes the spread of a metric across K-Fold cross-validation splits for the selected model composition. Each box shows Minimum, Q1 (25%), Median (50%), Q3 (75%), and Maximum.',
    interpretation:
      'A compact box positioned lower (for MAE/MSE/RMSE/MAPE) or higher (for R²) indicates both strong performance and consistent stability across folds.'
  },
  obsVsPred: {
    title: 'Observations vs Predictions',
    description:
      'Plots actual measured execution durations (Observed) alongside each model’s predicted durations across sampled test points.',
    interpretation:
      'The closer a model’s curve tracks the Observed (Actual) curve—especially at peaks and valleys—the better it captures latency variations.'
  },
  criticalDifference: {
    title: 'Critical Difference (Nemenyi Post-Hoc Test)',
    description:
      'Compares multiple models across K-Folds by ranking them on each fold (Rank 1 = best) and computing the Nemenyi Critical Difference (CD) threshold at α = 0.05.',
    interpretation:
      'Lower Mean Rank is better. Any two models connected by a blue horizontal bar have a rank difference ≤ CD, meaning their performance difference is NOT statistically significant (a tie).'
  },
  lossCurves: {
    title: 'Training & Validation Loss Curves',
    description:
      'Tracks MSE loss at the end of each training epoch on both the Training split and the Validation split.',
    interpretation:
      'Both curves should decrease and stabilize together. If Training loss keeps dropping while Validation loss rises, the model is overfitting. Use the switches to toggle Training/Validation curves.'
  }
};

const METRIC_OPTIONS = [
  { key: 'rmse', label: 'RMSE', higherIsBetter: false },
  { key: 'mae', label: 'MAE', higherIsBetter: false },
  { key: 'mse', label: 'MSE', higherIsBetter: false },
  { key: 'mape', label: 'MAPE', higherIsBetter: false },
  { key: 'r2', label: 'R²', higherIsBetter: true }
];

const Q_ALPHA_005 = { 2: 1.96, 3: 2.343, 4: 2.569, 5: 2.728, 6: 2.85, 7: 2.949, 8: 3.031, 9: 3.102, 10: 3.164 };

function computeBoxStats(values = []) {
  const nums = values.map(Number).filter((v) => !Number.isNaN(v)).sort((a, b) => a - b);
  if (!nums.length) return [0, 0, 0, 0, 0];
  const quantile = (q) => {
    if (nums.length === 1) return nums[0];
    const pos = (nums.length - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    return nums[base + 1] !== undefined
      ? nums[base] + rest * (nums[base + 1] - nums[base])
      : nums[base];
  };
  return [
    Number(nums[0].toFixed(4)),
    Number(quantile(0.25).toFixed(4)),
    Number(quantile(0.5).toFixed(4)),
    Number(quantile(0.75).toFixed(4)),
    Number(nums[nums.length - 1].toFixed(4))
  ];
}

function computeCriticalDifferenceForComposition(models, metricKey, higherIsBetter) {
  const valid = models.filter((m) => Array.isArray(m.folds?.[metricKey]) && m.folds[metricKey].length > 0);
  if (valid.length < 2) return null;
  const n = Math.min(...valid.map((m) => m.folds[metricKey].length));
  if (n < 2) return null;

  const k = valid.length;
  const rankSums = Object.fromEntries(valid.map((m) => [m.name, 0]));
  for (let foldIdx = 0; foldIdx < n; foldIdx += 1) {
    const foldItems = valid
      .map((m) => ({ name: m.name, val: Number(m.folds[metricKey][foldIdx]) }))
      .sort((a, b) => (higherIsBetter ? b.val - a.val : a.val - b.val));
    foldItems.forEach((item, idx) => {
      rankSums[item.name] += idx + 1;
    });
  }

  const ranks = {};
  valid.forEach((m) => {
    ranks[m.name] = Number((rankSums[m.name] / n).toFixed(4));
  });

  const qAlpha = Q_ALPHA_005[k] || 3.164;
  const cd = Number((qAlpha * Math.sqrt((k * (k + 1)) / (6 * n))).toFixed(4));

  const pairs = [];
  for (let i = 0; i < k; i += 1) {
    for (let j = i + 1; j < k; j += 1) {
      const a = valid[i].name;
      const b = valid[j].name;
      const diff = Number(Math.abs(ranks[a] - ranks[b]).toFixed(4));
      pairs.push({
        model_a: a,
        model_b: b,
        rank_a: ranks[a],
        rank_b: ranks[b],
        rank_diff: diff,
        significant: diff > cd
      });
    }
  }
  return { k, n, cd, ranks, pairs };
}

function evaluateModelQuality(metrics = {}) {
  const r2 = Number(metrics.r2 ?? -Infinity);
  if (r2 >= 0.9) return { label: 'Excellent', color: 'success' };
  if (r2 >= 0.75) return { label: 'Good', color: 'info' };
  if (r2 >= 0.5) return { label: 'Fair', color: 'warning' };
  return { label: 'Poor', color: 'error' };
}

const TrainingDetail = (props) => {
  const { id } = useParams();
  const [run, setRun] = useState(null);
  const [activeConfig, setActiveConfig] = useState(null);
  const [activatingModel, setActivatingModel] = useState(null);
  const [confirmActivateModel, setConfirmActivateModel] = useState(null);
  const [openLogModal, setOpenLogModal] = useState(false);
  const [selectedModelNames, setSelectedModelNames] = useState(null);
  const [selectedMetric, setSelectedMetric] = useState('r2');
  const [cdMetric, setCdMetric] = useState('rmse');
  const [showTrainLoss, setShowTrainLoss] = useState(true);
  const [showValLoss, setShowValLoss] = useState(true);
  const [infoDialog, setInfoDialog] = useState(null);
  const logContainerRef = useRef(null);
  const cdSvgRef = useRef(null);

  useEffect(() => {
    if (openLogModal && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [openLogModal, run?.logs]);

  const loadRun = useCallback(async () => {
    try {
      const [runRes, cfgRes] = await Promise.all([
        api.get(`training/run/${id}`),
        api.get('predictorConfig', 'backend')
      ]);
      setRun(runRes.data);
      setActiveConfig(cfgRes.data);
    } catch (err) {
      props.showMessageError(`Failed to load training round: ${err.message}`);
    }
  }, [id]);

  useEffect(() => {
    loadRun();
  }, [loadRun]);

  useEffect(() => {
    if (!run || !['pending', 'training'].includes(run.status)) return undefined;
    const timer = setInterval(loadRun, 4000);
    return () => clearInterval(timer);
  }, [run, loadRun]);

  const handleActivateModel = async (m) => {
    setActivatingModel(m.name);
    try {
      await api.backendClient.put('predictorConfig', {
        id_training_run: run.id,
        id_ml_model: m.id || null,
        model_label: `${m.name} (${run.name})`,
        artifact_dir: run.artifact_dir || `/trained_runs/run_${run.id}`,
        model_file: m.model_file
      });
      props.showMessageSuccess(`Activated ${m.name} for Code Prediction!`);
      loadRun();
    } catch (err) {
      props.showMessageError(err?.response?.data?.error || err.message || 'Failed to activate model');
    } finally {
      setActivatingModel(null);
    }
  };

  const handleDownloadCdSvg = () => {
    if (!cdSvgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(cdSvgRef.current);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `critical-difference-${cdMetric}-run-${run.id}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCdPng = () => {
    if (!cdSvgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(cdSvgRef.current);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = 500 * scale;
      canvas.height = 150 * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `critical-difference-${cdMetric}-run-${run.id}.png`;
      link.click();
    };
    img.src = url;
  };

  const handleDownloadRunJson = () => {
    if (!run) return;
    const exportPayload = {
      ...run,
      execution_configuration: {
        dataset_source: run.dataset_source,
        dataset_filename: run.dataset_filename || null,
        preprocessing_config: run.preprocessing_config || {},
        status: run.status,
        started_at: run.started_at || null,
        finished_at: run.finished_at || null
      },
      dataset_metrics: run.dataset_summary || run.dataset_stats || {},
      models_configuration: run.models_config || []
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = String(run.name || `run_${run.id}`)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_');
    link.download = `training-${safeName}-${run.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderInfoBtn = (infoObj) => (
    <Tooltip title="Learn how this is calculated and interpreted">
      <IconButton size="small" color="info" onClick={() => setInfoDialog(infoObj)} sx={{ p: 0.4 }}>
        <Icon icon={infoOutline} width={17} height={17} />
      </IconButton>
    </Tooltip>
  );

  if (!run) {
    return (
      <Page title="Training Detail | Orama Framework">
        <Container>
          <LinearProgress />
        </Container>
      </Page>
    );
  }

  const summary = run.dataset_summary || {};
  const byProvider = summary.by_provider || [];
  const byType = summary.by_usecase_type || [];
  const modelsMap = run.results?.models || {};
  const modelList = Object.values(modelsMap);
  const bestModel = modelList.length > 0
    ? [...modelList].sort((a, b) => {
        const r2Diff = Number(b.metrics?.r2 ?? -Infinity) - Number(a.metrics?.r2 ?? -Infinity);
        if (Math.abs(r2Diff) > 1e-6) return r2Diff;
        const rmseDiff = Number(a.metrics?.rmse ?? Infinity) - Number(b.metrics?.rmse ?? Infinity);
        if (Math.abs(rmseDiff) > 1e-6) return rmseDiff;
        return Number(a.metrics?.mae ?? Infinity) - Number(b.metrics?.mae ?? Infinity);
      })[0]
    : null;
  const activeModelNames = selectedModelNames !== null
    ? selectedModelNames
    : modelList.map((m) => m.name);
  const composedModels = modelList.filter((m) => activeModelNames.includes(m.name));
  const metricMeta = METRIC_OPTIONS.find((m) => m.key === selectedMetric) || METRIC_OPTIONS[0];
  const cdMetricMeta = METRIC_OPTIONS.find((m) => m.key === cdMetric) || METRIC_OPTIONS[0];

  // Boxplot data across selected models for selectedMetric
  const boxplotData = composedModels
    .filter((m) => Array.isArray(m.folds?.[selectedMetric]) && m.folds[selectedMetric].length > 0)
    .map((m) => ({
      x: m.name,
      y: computeBoxStats(m.folds[selectedMetric])
    }));

  // Critical Difference for selected composition & cdMetric (falls back to backend CD)
  const cd =
    computeCriticalDifferenceForComposition(composedModels, cdMetric, cdMetricMeta.higherIsBetter) ||
    run.results?.critical_difference ||
    null;

  // Observations vs Predictions series (multi-model composition)
  const firstWithObs = composedModels.find(
    (m) => Array.isArray(m.observations_vs_predictions) && m.observations_vs_predictions.length > 0
  );
  const obsCount = firstWithObs ? firstWithObs.observations_vs_predictions.length : 0;
  const obsCategories = Array.from({ length: obsCount }, (_, idx) => `#${idx + 1}`);
  const obsPredSeries = firstWithObs
    ? [
        {
          name: 'Observed (Actual)',
          data: firstWithObs.observations_vs_predictions.map((pt) => Number(Number(pt.obs).toFixed(2)))
        },
        ...composedModels
          .filter((m) => Array.isArray(m.observations_vs_predictions) && m.observations_vs_predictions.length > 0)
          .map((m) => ({
            name: `${m.name} (Predicted)`,
            data: m.observations_vs_predictions.map((pt) => Number(Number(pt.pred).toFixed(2)))
          }))
      ]
    : [];

  // Loss curves series (multi-model with Train/Val switches)
  const maxEpochs = composedModels.reduce(
    (acc, m) => Math.max(acc, m.loss_curve?.loss?.length || 0, m.loss_curve?.val_loss?.length || 0),
    0
  );
  const lossSeries = composedModels.flatMap((m) => {
    const out = [];
    if (showTrainLoss && m.loss_curve?.loss?.length) {
      out.push({ name: `${m.name} Train Loss`, data: m.loss_curve.loss.map((v) => Number(v.toFixed(5))) });
    }
    if (showValLoss && m.loss_curve?.val_loss?.length) {
      out.push({ name: `${m.name} Val Loss`, data: m.loss_curve.val_loss.map((v) => Number(v.toFixed(5))) });
    }
    return out;
  });

  // Critical Difference horizontal bar chart (backend returns cd.ranks)
  const cdRanks = cd?.ranks || cd?.mean_ranks || null;
  const cdEntries = cdRanks
    ? Object.entries(cdRanks).sort((a, b) => a[1] - b[1])
    : [];

  return (
    <Page title={`${run.name} | Training | Orama Framework`}>
      <Container maxWidth="xl">
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
          <PageTitle section="training">{run.name}</PageTitle>
          <Stack direction="row" spacing={1} alignItems="center">
            <Tooltip title="Generate Knex Seed (.js)" arrow>
              <IconButton
                color="secondary"
                onClick={async () => {
                  if (!run) return;
                  try {
                    const res = await api.get(`training/run/${run.id}/export`);
                    const fullRun = res?.data || run;
                    downloadTrainingRunSeed(fullRun);
                    const fileCount = Object.keys(fullRun.artifacts || {}).length;
                    props.showMessageSuccess(
                      `Training run seed generated (${fileCount} artifact file(s) embedded).`
                    );
                  } catch (err) {
                    props.showMessageError(`Failed to generate seed: ${err.message}`);
                  }
                }}
                sx={{ border: '1px solid', borderColor: 'secondary.main', borderRadius: 1 }}
              >
                <Icon icon={codeOutline} width={20} height={20} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Download JSON" arrow>
              <IconButton
                color="primary"
                onClick={handleDownloadRunJson}
                sx={{ border: '1px solid', borderColor: 'primary.main', borderRadius: 1 }}
              >
                <Icon icon={downloadOutline} width={20} height={20} />
              </IconButton>
            </Tooltip>
            <Tooltip title="View Execution Log" arrow>
              <IconButton
                color="info"
                onClick={() => setOpenLogModal(true)}
                sx={{ border: '1px solid', borderColor: 'info.main', borderRadius: 1 }}
              >
                <Icon icon={outlineTerminal} width={20} height={20} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Back to Training" arrow>
              <IconButton
                component={RouterLink}
                to="/dashboard/training"
                color="primary"
                sx={{ border: '1px solid', borderColor: 'primary.main', borderRadius: 1 }}
              >
                <Icon icon={arrowBackOutline} width={20} height={20} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        {['pending', 'training'].includes(run.status) && (
          <Alert severity="info" sx={{ mb: 3 }}>
            <Typography variant="subtitle2">Training in progress: {run.current_step}</Typography>
            <LinearProgress sx={{ mt: 1 }} />
          </Alert>
        )}

        {run.status === 'error' && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {run.error_message || 'Training failed.'}
          </Alert>
        )}

        {/* Dataset Composition Summary */}
        <Grid container spacing={2.5} mb={3}>
          <Grid item xs={12} md={4}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <Typography variant="subtitle2" color="text.secondary">
                    Dataset Overview
                  </Typography>
                  {renderInfoBtn(CARD_INFO.datasetOverview)}
                </Stack>
                <Typography variant="h3" color="primary.main" my={1}>
                  {summary.total_records || 0}
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={1.5}>
                  Total records used in this training round ({run.source_type === 'csv' ? run.dataset_filename : 'System Executions + Halstead'})
                </Typography>
                <Chip
                  size="small"
                  color={run.status === 'finished' ? 'success' : 'info'}
                  label={`Status: ${run.status.toUpperCase()}`}
                />
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={0.5} mb={1}>
                  <Typography variant="subtitle2">
                    Distribution by Provider
                  </Typography>
                  {renderInfoBtn(CARD_INFO.byProvider)}
                </Stack>
                {byProvider.length > 0 ? (
                  <ReactApexChart
                    type="donut"
                    height={220}
                    series={byProvider.map((p) => p.records)}
                    options={{
                      labels: byProvider.map((p) => String(p.provider).toUpperCase()),
                      colors: ['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#06B6D4'],
                      legend: { position: 'bottom' }
                    }}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No provider distribution available.
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={0.5} mb={1}>
                  <Typography variant="subtitle2">
                    Distribution by Use Case Type
                  </Typography>
                  {renderInfoBtn(CARD_INFO.byUsecaseType)}
                </Stack>
                {byType.length > 0 ? (
                  <ReactApexChart
                    type="donut"
                    height={220}
                    series={byType.map((t) => t.records)}
                    options={{
                      labels: byType.map((t) => String(t.type).replace('_', ' ')),
                      colors: ['#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#6366F1', '#84CC16'],
                      legend: { position: 'bottom' }
                    }}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No use case type distribution available.
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Metrics Table */}
        {modelList.length > 0 && (
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Stack direction="row" alignItems="center" spacing={0.75} mb={1.5}>
                <Typography variant="h6">
                  Model Evaluation Metrics
                </Typography>
                {renderInfoBtn(CARD_INFO.evaluationMetrics)}
              </Stack>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Model</TableCell>
                      <TableCell>Architecture</TableCell>
                      <TableCell align="right">
                        <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={0.25}>
                          <span>MAE</span>
                          {renderInfoBtn(METRIC_INFO.mae)}
                        </Stack>
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={0.25}>
                          <span>MSE</span>
                          {renderInfoBtn(METRIC_INFO.mse)}
                        </Stack>
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={0.25}>
                          <span>RMSE</span>
                          {renderInfoBtn(METRIC_INFO.rmse)}
                        </Stack>
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={0.25}>
                          <span>MAPE</span>
                          {renderInfoBtn(METRIC_INFO.mape)}
                        </Stack>
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={0.25}>
                          <span>R²</span>
                          {renderInfoBtn(METRIC_INFO.r2)}
                        </Stack>
                      </TableCell>
                      <TableCell align="center">
                        <Stack direction="row" alignItems="center" justifyContent="center" spacing={0.25}>
                          <span>Evaluation</span>
                          {renderInfoBtn(METRIC_INFO.evaluation)}
                        </Stack>
                      </TableCell>
                      <TableCell align="right">Code Prediction</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {modelList.map((m) => {
                      const isActive =
                        activeConfig?.live?.artifact_dir === run.artifact_dir &&
                        activeConfig?.live?.model_file === m.model_file;
                      const isBest = bestModel && bestModel.name === m.name;
                      const quality = evaluateModelQuality(m.metrics);
                      return (
                        <TableRow
                          key={m.name}
                          hover
                          sx={isBest ? { bgcolor: 'action.hover' } : undefined}
                        >
                          <TableCell>
                            <strong>{m.name}</strong>
                          </TableCell>
                          <TableCell>
                            <Chip size="small" label={m.architecture} />
                          </TableCell>
                          <TableCell align="right">{Number(m.metrics?.mae ?? 0).toFixed(4)}</TableCell>
                          <TableCell align="right">{Number(m.metrics?.mse ?? 0).toFixed(4)}</TableCell>
                          <TableCell align="right">{Number(m.metrics?.rmse ?? 0).toFixed(4)}</TableCell>
                          <TableCell align="right">{Number(m.metrics?.mape ?? 0).toFixed(4)}</TableCell>
                          <TableCell align="right">
                            <strong>{Number(m.metrics?.r2 ?? 0).toFixed(4)}</strong>
                          </TableCell>
                          <TableCell align="center">
                            <Stack direction="row" spacing={0.75} justifyContent="center" alignItems="center">
                              <Chip size="small" color={quality.color} variant="outlined" label={quality.label} />
                              {isBest && (
                                <Chip size="small" color="warning" label="★ Best" />
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell align="right">
                            {isActive ? (
                              <Chip
                                size="small"
                                color="success"
                                icon={<Icon icon={checkmarkCircle2Outline} />}
                                label="Active in Predictor"
                              />
                            ) : (
                              <Tooltip
                                title="Set this trained model as the active model used by Code Prediction"
                                arrow
                              >
                                <span>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    disabled={!m.model_file || activatingModel === m.name}
                                    onClick={() => setConfirmActivateModel(m)}
                                  >
                                    Activate
                                  </Button>
                                </span>
                              </Tooltip>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>

              {/* Composition Controls + Boxplot Comparison */}
              <Box mt={3} pt={2.5} borderTop="1px solid" borderColor="divider">
                <Stack
                  direction={{ xs: 'column', md: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ md: 'center' }}
                  spacing={2}
                  mb={2}
                >
                  <Box>
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <Typography variant="subtitle1">
                        Metrics Boxplot Comparison (K-Fold Distribution)
                      </Typography>
                      {renderInfoBtn(CARD_INFO.boxplot)}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      Select models and metric to compare distributions and Critical Difference across compositions.
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} flexWrap="wrap" gap={0.5}>
                    {METRIC_OPTIONS.map((opt) => (
                      <Chip
                        key={opt.key}
                        size="small"
                        label={opt.label}
                        color={selectedMetric === opt.key ? 'primary' : 'default'}
                        variant={selectedMetric === opt.key ? 'filled' : 'outlined'}
                        onClick={() => setSelectedMetric(opt.key)}
                      />
                    ))}
                  </Stack>
                </Stack>

                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" gap={0.5} mb={2}>
                  <Typography variant="caption" color="text.secondary" mr={0.5}>
                    Model Composition:
                  </Typography>
                  {modelList.map((m) => {
                    const isIncluded = activeModelNames.includes(m.name);
                    return (
                      <Chip
                        key={m.name}
                        size="small"
                        label={`${m.name} (${m.architecture})`}
                        color={isIncluded ? 'secondary' : 'default'}
                        variant={isIncluded ? 'filled' : 'outlined'}
                        onClick={() => {
                          const next = isIncluded
                            ? activeModelNames.filter((n) => n !== m.name)
                            : [...activeModelNames, m.name];
                          setSelectedModelNames(next);
                        }}
                      />
                    );
                  })}
                </Stack>

                {boxplotData.length > 0 ? (
                  <ReactApexChart
                    type="boxPlot"
                    height={300}
                    series={[{ name: metricMeta.label, data: boxplotData }]}
                    options={{
                      chart: { toolbar: { show: true } },
                      plotOptions: {
                        boxPlot: {
                          colors: {
                            upper: '#3b82f6',
                            lower: '#60a5fa'
                          }
                        }
                      },
                      yaxis: { title: { text: metricMeta.label } },
                      tooltip: { shared: false }
                    }}
                  />
                ) : (
                  <Alert severity="info">
                    No K-Fold distribution available for the selected composition and metric.
                  </Alert>
                )}
              </Box>
            </CardContent>
          </Card>
        )}

        {/* Charts */}
        <Grid container spacing={2.5}>
          {obsPredSeries.length > 0 && (
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Stack direction="row" alignItems="center" spacing={0.75} mb={1}>
                    <Typography variant="h6">
                      Observations vs Predictions (Multi-Model Composition)
                    </Typography>
                    {renderInfoBtn(CARD_INFO.obsVsPred)}
                  </Stack>
                  <ReactApexChart
                    type="line"
                    height={360}
                    series={obsPredSeries}
                    options={{
                      chart: { toolbar: { show: true } },
                      stroke: { width: 2, curve: 'smooth' },
                      xaxis: { categories: obsCategories, title: { text: 'Sample Index' } },
                      yaxis: { title: { text: 'Duration (ms)' } },
                      legend: { position: 'top' }
                    }}
                  />
                </CardContent>
              </Card>
            </Grid>
          )}

          {cdEntries.length > 0 && (
            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ sm: 'center' }}
                    spacing={1}
                    mb={1}
                  >
                    <Stack direction="row" alignItems="center" spacing={0.75}>
                      <Typography variant="h6">
                        Critical Difference — {cdMetricMeta.label} 
                      </Typography>
                      {renderInfoBtn(CARD_INFO.criticalDifference)}
                    </Stack>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" gap={0.5} alignItems="center">
                      {METRIC_OPTIONS.map((opt) => (
                        <Chip
                          key={opt.key}
                          size="small"
                          label={opt.label}
                          color={cdMetric === opt.key ? 'primary' : 'default'}
                          variant={cdMetric === opt.key ? 'filled' : 'outlined'}
                          onClick={() => setCdMetric(opt.key)}
                        />
                      ))}
                      
                    </Stack>
                  </Stack>
                  
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                    CD Threshold (α=0.05): <strong>{cd.cd !== null && cd.cd !== undefined ? Number(cd.cd).toFixed(4) : 'N/A'}</strong> |{' '}
                    Folds (n): <strong>{cd.n || '-'}</strong> | Lower rank is better
                  </Typography>

                  {/* Nemenyi Rank Axis + CD Clique Bar */}
                  {cdEntries.length >= 2 && cd.cd && (
                    <Box sx={{ mb: 2, p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: '#fff' }}>
                      <svg ref={cdSvgRef} xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 500 135" style={{ overflow: 'visible' }}>
                        {(() => {
                          const kMax = Math.max(cd.k || cdEntries.length, 2);
                          const padL = 40;
                          const padR = 40;
                          const width = 500 - padL - padR;
                          const xForRank = (r) => padL + ((r - 1) / Math.max(kMax - 1, 1)) * width;
                          const cdWidth = (cd.cd / Math.max(kMax - 1, 1)) * width;

                          return (
                            <>
                              {/* CD Scale Bar */}
                              <line x1={padL} y1={16} x2={padL + cdWidth} y2={16} stroke="#ef4444" strokeWidth={3} />
                              <line x1={padL} y1={11} x2={padL} y2={21} stroke="#ef4444" strokeWidth={2} />
                              <line x1={padL + cdWidth} y1={11} x2={padL + cdWidth} y2={21} stroke="#ef4444" strokeWidth={2} />
                              <text x={padL + cdWidth / 2} y={10} textAnchor="middle" fontSize="10" fill="#ef4444" fontWeight="bold">
                                CD = {cd.cd}
                              </text>

                              {/* Rank Axis */}
                              <line x1={padL} y1={45} x2={500 - padR} y2={45} stroke="#64748b" strokeWidth={2} />
                              {Array.from({ length: kMax }, (_, i) => i + 1).map((tick) => {
                                const tx = xForRank(tick);
                                return (
                                  <g key={tick}>
                                    <line x1={tx} y1={40} x2={tx} y2={50} stroke="#64748b" strokeWidth={1.5} />
                                    <text x={tx} y={36} textAnchor="middle" fontSize="10" fill="#475569">
                                      {tick}
                                    </text>
                                  </g>
                                );
                              })}

                              {/* Non-significant clique bars */}
                              {(cd.pairs || [])
                                .filter((p) => !p.significant)
                                .map((p, idx) => (
                                  <line
                                    key={`${p.model_a}-${p.model_b}`}
                                    x1={xForRank(Math.min(p.rank_a, p.rank_b))}
                                    y1={60 + idx * 8}
                                    x2={xForRank(Math.max(p.rank_a, p.rank_b))}
                                    y2={60 + idx * 8}
                                    stroke="#0ea5e9"
                                    strokeWidth={4}
                                    strokeLinecap="round"
                                  />
                                ))}

                              {/* Model Markers */}
                              {cdEntries.map(([name, rank], idx) => {
                                const mx = xForRank(rank);
                                const labelY = 92 + (idx % 2) * 18;
                                return (
                                  <g key={name}>
                                    <line x1={mx} y1={45} x2={mx} y2={labelY - 11} stroke="#94a3b8" strokeDasharray="2,2" />
                                    <circle cx={mx} cy={45} r={4.5} fill="#2563eb" />
                                    <text x={mx} y={labelY} textAnchor="middle" fontSize="11" fontWeight="600" fill="#1e293b">
                                      {name} ({Number(rank).toFixed(2)})
                                    </text>
                                  </g>
                                );
                              })}
                            </>
                          );
                        })()}
                      </svg>
                    </Box>
                  )}

                  {cdEntries.length >= 2 && cd.cd && (
                        <>
                          <Tooltip title="Download Critical Difference Diagram (PNG)">
                            <Button size="small" variant="outlined" startIcon={<Icon icon={downloadOutline} />} onClick={handleDownloadCdPng}>
                              PNG
                            </Button>
                          </Tooltip>
                          <Tooltip title="Download Critical Difference Diagram (SVG)">
                            <Button size="small" variant="outlined" startIcon={<Icon icon={downloadOutline} />} onClick={handleDownloadCdSvg}>
                              SVG
                            </Button>
                          </Tooltip>
                        </>
                      )}

                  <ReactApexChart
                    type="bar"
                    height={220}
                    series={[{ name: 'Mean Rank', data: cdEntries.map(([, r]) => Number(Number(r).toFixed(3))) }]}
                    options={{
                      chart: { toolbar: { show: true } },
                      plotOptions: { bar: { horizontal: true, borderRadius: 4 } },
                      xaxis: { categories: cdEntries.map(([name]) => name), title: { text: 'Mean Rank' } }
                    }}
                  />

                  {cd.pairs?.length > 0 && (
                    <Stack direction="row" spacing={1} flexWrap="wrap" gap={0.5} mt={1.5}>
                      {cd.pairs.map((p) => (
                        <Chip
                          key={`${p.model_a}-${p.model_b}`}
                          size="small"
                          color={p.significant ? 'warning' : 'default'}
                          variant="outlined"
                          label={`${p.model_a} vs ${p.model_b}: Δ=${p.rank_diff} (${p.significant ? 'Significant' : 'Tie'})`}
                        />
                      ))}
                    </Stack>
                  )}
                </CardContent>
              </Card>
            </Grid>
          )}

          {(maxEpochs > 0) && (
            <Grid item xs={12} md={cdEntries.length > 0 ? 6 : 12}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ sm: 'center' }}
                    spacing={1}
                    mb={1.5}
                  >
                    <Stack direction="row" alignItems="center" spacing={0.75}>
                      <Typography variant="h6">
                        Training & Validation Loss Curves
                      </Typography>
                      {renderInfoBtn(CARD_INFO.lossCurves)}
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <FormControlLabel
                        control={
                          <Switch
                            size="small"
                            checked={showTrainLoss}
                            onChange={(e) => setShowTrainLoss(e.target.checked)}
                          />
                        }
                        label="Training"
                      />
                      <FormControlLabel
                        control={
                          <Switch
                            size="small"
                            checked={showValLoss}
                            onChange={(e) => setShowValLoss(e.target.checked)}
                          />
                        }
                        label="Validation"
                      />
                    </Stack>
                  </Stack>
                  {lossSeries.length > 0 ? (
                    <ReactApexChart
                      type="line"
                      height={300}
                      series={lossSeries}
                      options={{
                        stroke: { width: 2 },
                        xaxis: {
                          categories: Array.from({ length: maxEpochs }, (_, i) => `Ep ${i + 1}`)
                        },
                        yaxis: { title: { text: 'MSE Loss' } },
                        legend: { position: 'top' }
                      }}
                    />
                  ) : (
                    <Alert severity="info">
                      Enable at least one switch (Training or Validation) to display loss curves.
                    </Alert>
                  )}
                </CardContent>
              </Card>
            </Grid>
          )}
        </Grid>

        <Dialog open={openLogModal} onClose={() => setOpenLogModal(false)} maxWidth="md" fullWidth>
          <DialogTitle>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Icon icon={outlineTerminal} width={22} height={22} />
              <Typography variant="h6">Training Execution Log — {run.name}</Typography>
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
              {run.logs ||
                (run.status === 'training'
                  ? 'Waiting for training logs...'
                  : 'No execution logs recorded for this round.')}
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenLogModal(false)}>Close</Button>
          </DialogActions>
        </Dialog>

        <Dialog open={Boolean(infoDialog)} onClose={() => setInfoDialog(null)} maxWidth="sm" fullWidth>
          <DialogTitle>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Icon icon={infoOutline} width={22} height={22} />
              <Typography variant="h6">{infoDialog?.title}</Typography>
            </Stack>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              {infoDialog?.formula && (
                <Alert severity="info" icon={false}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    Calculation
                  </Typography>
                  <Typography variant="subtitle2" sx={{ fontFamily: 'monospace' }}>
                    {infoDialog.formula}
                  </Typography>
                </Alert>
              )}
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  What it measures
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {infoDialog?.description}
                </Typography>
              </Box>
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  How to interpret
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {infoDialog?.interpretation}
                </Typography>
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setInfoDialog(null)}>Close</Button>
          </DialogActions>
        </Dialog>

        <ConfirmDialog
          open={Boolean(confirmActivateModel)}
          title="Activate Model for Code Prediction"
          description={
            <>
              Do you want to activate{' '}
              <strong>
                {confirmActivateModel?.name} ({run.name})
              </strong>{' '}
              as the live model used by Code Prediction?
            </>
          }
          confirmLabel="Activate"
          color="primary"
          confirmIcon={checkmarkCircle2Outline}
          loading={Boolean(activatingModel)}
          onClose={() => setConfirmActivateModel(null)}
          onConfirm={async () => {
            const target = confirmActivateModel;
            setConfirmActivateModel(null);
            if (target) await handleActivateModel(target);
          }}
        />
      </Container>
    </Page>
  );
};

export default withSnackbar(TrainingDetail);
