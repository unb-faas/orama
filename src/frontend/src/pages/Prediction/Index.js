import { useState, useEffect, useMemo, useRef } from 'react';
import { merge } from 'lodash';
import ReactApexChart from 'react-apexcharts';
import { useTheme } from '@mui/material/styles';
import { Icon } from '@iconify/react';
import plusFill from '@iconify/icons-eva/plus-fill';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import flashFill from '@iconify/icons-eva/flash-fill';
import downloadOutline from '@iconify/icons-eva/download-outline';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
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
import AceEditor from 'react-ace';
import 'ace-builds/src-noconflict/mode-javascript';
import 'ace-builds/src-noconflict/theme-monokai';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import PredictorModelDialog from '../../components/PredictorModelDialog';
import { BaseOptionChart } from '../../components/charts';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';

const PROVIDER_PREDICTION_KEY = {
  aws: 'lambda',
  gcp: 'gcf',
  azure: 'azf',
  alibaba: 'afc'
};

const getPredictionKey = (provider) => {
  const acronym = (provider?.acronym || '').trim().toLowerCase();
  return PROVIDER_PREDICTION_KEY[acronym] || acronym;
};

const DEFAULT_CODE = `// Type or paste your serverless function code here
function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

exports.handler = async (event) => {
  const result = fibonacci(20);
  return { statusCode: 200, body: JSON.stringify({ result }) };
};`;

const WORKLOAD_PRESETS = [
  { label: '10K / 128 MB', invocations: 10000, cpu: 1, memory: 128 },
  { label: '100K / 128 MB', invocations: 100000, cpu: 1, memory: 128 },
  { label: '1M / 256 MB', invocations: 1000000, cpu: 1, memory: 256 },
  { label: '10M / 512 MB', invocations: 10000000, cpu: 2, memory: 512 }
];

const CodePrediction = (props) => {
  const theme = useTheme();
  const baseOptions = BaseOptionChart();
  const [code, setCode] = useState(DEFAULT_CODE);
  const [concurrency, setConcurrency] = useState(1);
  const [inputLevel, setInputLevel] = useState('low');

  const [providers, setProviders] = useState([]);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [providersError, setProvidersError] = useState(null);

  const [halsteadMetrics, setHalsteadMetrics] = useState(null);
  const [predictions, setPredictions] = useState({});
  const [predicting, setPredicting] = useState(false);

  const [invocationsNumber, setInvocationsNumber] = useState(100000);
  const [cpuUsage, setCpuUsage] = useState(1);
  const [memory, setMemory] = useState(128);
  const [selectedRegions, setSelectedRegions] = useState([]);

  // Multi-model prediction comparison
  const [availableModels, setAvailableModels] = useState([
    {
      key: 'default-blstm',
      label: 'Default Pre-trained BLSTM',
      artifact_dir: '/model/best_results/Halstead_20251117_232305-opt_False-opt_ep_5-train_ep_100/',
      model_file: 'model_BLSTM.keras'
    }
  ]);
  const [selectedCompareKeys, setSelectedCompareKeys] = useState([]);
  const [comparingModels, setComparingModels] = useState(false);
  const [compareResults, setCompareResults] = useState(null);
  const [activeModelConfig, setActiveModelConfig] = useState(null);
  const [openModelDialog, setOpenModelDialog] = useState(false);

  const debounceRef = useRef(null);

  const loadActiveModelConfig = () => {
    api.get('predictorConfig', 'backend')
      .then((res) => setActiveModelConfig(res?.data || null))
      .catch(() => {});
  };

  useEffect(() => {
    loadActiveModelConfig();
    api.list('training/run', 'backend', { size: 50 }).then((res) => {
      const runs = res?.data?.data || [];
      const list = [
        {
          key: 'default-blstm',
          label: 'Default Pre-trained BLSTM',
          artifact_dir: '/model/best_results/Halstead_20251117_232305-opt_False-opt_ep_5-train_ep_100/',
          model_file: 'model_BLSTM.keras'
        }
      ];
      runs
        .filter((r) => r.status === 'finished' && r.results?.models)
        .forEach((run) => {
          Object.values(run.results.models).forEach((m) => {
            if (!m.model_file) return;
            list.push({
              key: `run-${run.id}-${m.name}`,
              label: `${m.name} (${run.name})`,
              artifact_dir: run.artifact_dir || `/trained_runs/run_${run.id}`,
              model_file: m.model_file
            });
          });
        });
      setAvailableModels(list);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setProvidersLoading(true);
    api
      .list('provider', 'backend', { size: 200, active: 1 })
      .then((res) => {
        const list = res?.data?.data || [];
        if (!list.length) {
          setProvidersError('No active providers found. Please register providers or run the seed.');
        } else {
          setProviders(list);
          setProvidersError(null);
          const withCosts = list.filter((p) => p.costs && Object.keys(p.costs).length > 0);
          setSelectedRegions(
            withCosts.map((p, idx) => {
              const [region, costs] = Object.entries(p.costs)[0];
              return {
                id: `${p.id}-${idx}`,
                providerId: p.id,
                acronym: p.acronym,
                region,
                costs
              };
            })
          );
        }
      })
      .catch((err) => {
        setProvidersError(`Failed to load providers: ${err}`);
      })
      .finally(() => setProvidersLoading(false));
  }, []);

  const runPrediction = async (currentCode = code, currentConc = concurrency, currentLevel = inputLevel) => {
    if (!currentCode.trim() || providers.length === 0) {
      setPredictions({});
      setHalsteadMetrics(null);
      return;
    }

    setPredicting(true);
    try {
      const res = await api.post('analyze', { code: currentCode }, 'halsteader');
      if (!res || !res.data) {
        setPredictions({});
        setHalsteadMetrics(null);
        return;
      }

      const analyzedData = res.data;
      setHalsteadMetrics(analyzedData);

      const results = await Promise.all(
        providers.map(async (provider) => {
          const predKey = getPredictionKey(provider);
          const payload = {
            success: 1,
            concurrency: Number(currentConc) || 1,
            provider: predKey,
            input_level: currentLevel,
            total_operands: analyzedData.total_operands,
            distinct_operands: analyzedData.distinct_operands,
            total_operators: analyzedData.total_operators,
            distinct_operators: analyzedData.distinct_operators,
            time: analyzedData.time,
            bugs: analyzedData.bugs,
            effort: analyzedData.effort,
            volume: analyzedData.volume,
            difficulty: analyzedData.difficulty,
            vocabulary: analyzedData.vocabulary,
            length: analyzedData.length
          };

          try {
            const predictedData = await api.post('predict_duration', payload, 'predictor');
            const val = predictedData?.data?.predicted_duration;
            return [provider.id, typeof val === 'number' ? val : null];
          } catch {
            return [provider.id, null];
          }
        })
      );

      const nextPredictions = {};
      results.forEach(([providerId, duration]) => {
        nextPredictions[providerId] = duration;
      });
      setPredictions(nextPredictions);
    } catch (err) {
      props.showMessageError(`Prediction failed: ${err}`);
    } finally {
      setPredicting(false);
    }
  };

  const handleDownloadComparisonJson = () => {
    if (!compareResults || !compareResults.length) return;
    const exportPayload = {
      exported_at: new Date().toISOString(),
      parameters: {
        concurrency: Number(concurrency) || 1,
        input_level: inputLevel
      },
      halstead_metrics: halsteadMetrics,
      providers: providers.map((p) => ({
        id: p.id,
        name: p.name,
        acronym: p.acronym,
        predictor_key: getPredictionKey(p)
      })),
      comparisons: compareResults
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `model-prediction-comparison-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRunModelComparison = async () => {
    if (!halsteadMetrics) {
      props.showMessageError('Type or analyze valid code first to run model comparison.');
      return;
    }
    const chosenModels = availableModels.filter((m) => selectedCompareKeys.includes(m.key));
    if (!chosenModels.length) {
      props.showMessageError('Select at least one model to compare.');
      return;
    }
    setComparingModels(true);
    try {
      const items = providers.map((p) => ({
        success: 1,
        concurrency: Number(concurrency) || 1,
        provider: getPredictionKey(p),
        input_level: inputLevel,
        total_operands: halsteadMetrics.total_operands,
        distinct_operands: halsteadMetrics.distinct_operands,
        total_operators: halsteadMetrics.total_operators,
        distinct_operators: halsteadMetrics.distinct_operators,
        time: halsteadMetrics.time,
        bugs: halsteadMetrics.bugs,
        effort: halsteadMetrics.effort,
        volume: halsteadMetrics.volume,
        difficulty: halsteadMetrics.difficulty,
        vocabulary: halsteadMetrics.vocabulary,
        length: halsteadMetrics.length
      }));
      const resp = await api.post(
        'predict_compare',
        { models: chosenModels, items },
        'predictor'
      );
      setCompareResults(resp?.data?.comparisons || []);
    } catch (err) {
      props.showMessageError(`Comparison failed: ${err?.message || err}`);
    } finally {
      setComparingModels(false);
    }
  };

  useEffect(() => {
    if (providers.length === 0) return undefined;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runPrediction(code, concurrency, inputLevel);
    }, 450);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [code, concurrency, inputLevel, providers]);

  const providersWithCosts = useMemo(
    () => providers.filter((p) => p.costs && Object.keys(p.costs).length > 0),
    [providers]
  );

  const fastestProviderId = useMemo(() => {
    let bestId = null;
    let bestVal = Infinity;
    Object.entries(predictions).forEach(([pid, val]) => {
      if (typeof val === 'number' && val > 0 && val < bestVal) {
        bestVal = val;
        bestId = pid;
      }
    });
    return bestId;
  }, [predictions]);

  const computeCostBreakdown = (item) => {
    const timeMs = predictions[item.providerId];
    if (typeof timeMs !== 'number' || !item.costs) return null;
    const inv = Number(invocationsNumber) || 0;
    const memMb = Number(memory) || 0;
    const cpu = Number(cpuUsage) || 0;
    const hitCost = inv * (Number(item.costs.hit) || 0);
    const memoryCost = inv * (Number(item.costs.gb_s) || 0) * (memMb / 1024) * (timeMs / 1000);
    const cpuCost = inv * (timeMs / 1000) * (Number(item.costs.vcpu_s) || 0) * cpu;
    return {
      hitCost,
      memoryCost,
      cpuCost,
      total: hitCost + memoryCost + cpuCost
    };
  };

  const cheapestRowId = useMemo(() => {
    let bestId = null;
    let bestVal = Infinity;
    selectedRegions.forEach((row) => {
      const bd = computeCostBreakdown(row);
      if (bd && bd.total < bestVal) {
        bestVal = bd.total;
        bestId = row.id;
      }
    });
    return bestId;
  }, [selectedRegions, predictions, invocationsNumber, memory, cpuUsage]);

  const costChartConfig = useMemo(() => {
    const categories = selectedRegions.map((r) => `${r.acronym} (${r.region})`);
    const hitData = [];
    const memData = [];
    const cpuData = [];
    selectedRegions.forEach((r) => {
      const bd = computeCostBreakdown(r);
      hitData.push(bd ? Number(bd.hitCost.toFixed(4)) : 0);
      memData.push(bd ? Number(bd.memoryCost.toFixed(4)) : 0);
      cpuData.push(bd ? Number(bd.cpuCost.toFixed(4)) : 0);
    });

    const options = merge({}, baseOptions, {
      chart: {
        stacked: true,
        toolbar: {
          show: true,
          export: {
            csv: { filename: 'code-prediction-costs' },
            svg: { filename: 'code-prediction-costs' },
            png: { filename: 'code-prediction-costs' }
          }
        }
      },
      colors: [theme.palette.info.main, theme.palette.primary.main, theme.palette.warning.main],
      plotOptions: { bar: { columnWidth: '45%', borderRadius: 4 } },
      xaxis: { categories },
      yaxis: {
        title: { text: 'Estimated Cost (US$)' },
        labels: { formatter: (v) => `$${Number(v).toFixed(4)}` }
      },
      tooltip: {
        shared: true,
        intersect: false,
        y: { formatter: (v) => `$${Number(v).toFixed(4)}` }
      }
    });

    const series = [
      { name: 'Request Cost', data: hitData },
      { name: 'Memory Cost', data: memData },
      { name: 'CPU Cost', data: cpuData }
    ];

    return { series, options };
  }, [selectedRegions, predictions, invocationsNumber, memory, cpuUsage, baseOptions, theme]);

  const handleAddAllProviders = () => {
    setSelectedRegions(
      providersWithCosts.map((p, idx) => {
        const [region, costs] = Object.entries(p.costs)[0];
        return {
          id: `${Date.now()}-${p.id}-${idx}`,
          providerId: p.id,
          acronym: p.acronym,
          region,
          costs
        };
      })
    );
  };

  const handleAddRegion = () => {
    if (!providersWithCosts.length) {
      props.showMessageWarning('No active providers have pricing models configured.');
      return;
    }
    const firstProvider = providersWithCosts[0];
    const [region, costs] = Object.entries(firstProvider.costs)[0];
    setSelectedRegions((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        providerId: firstProvider.id,
        acronym: firstProvider.acronym,
        region,
        costs
      }
    ]);
  };

  const handleProviderChange = (rowId, newProviderId) => {
    const provider = providersWithCosts.find((p) => String(p.id) === String(newProviderId));
    if (!provider) return;
    const [newRegion, newCosts] = Object.entries(provider.costs)[0];
    setSelectedRegions((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              providerId: provider.id,
              acronym: provider.acronym,
              region: newRegion,
              costs: newCosts
            }
          : row
      )
    );
  };

  const handleRegionChange = (rowId, newRegion) => {
    setSelectedRegions((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const provider = providersWithCosts.find((p) => String(p.id) === String(row.providerId));
        const newCosts = provider?.costs?.[newRegion] || {};
        return { ...row, region: newRegion, costs: newCosts };
      })
    );
  };

  const handleDeleteRegion = (rowId) => {
    setSelectedRegions((prev) => prev.filter((row) => row.id !== rowId));
  };

  return (
    <Page title="Code Prediction | Orama Framework">
      <Container maxWidth="xl">
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={4}>
          <PageTitle
            section="codeprediction"
            info={{
              title: 'Code Prediction',
              purpose:
                'Code Prediction analyzes your serverless function code using Halstead complexity metrics and machine learning models to estimate execution latency and cloud cost across active Providers before deploying.',
              operations: [
                { name: 'Function Source Code', description: 'Write or paste your function code in the editor (or use Clear to start fresh).' },
                { name: 'Concurrency & Input Level', description: 'Adjust the simulated concurrency and input size/level to see how performance and cost scale.' },
                { name: 'Run Prediction', description: 'Compute predicted execution time, confidence/comparison charts, and Halstead metrics for all active providers.' },
                { name: 'Cost Estimation & Regions', description: 'Configure request volume, memory, and provider/region combinations to estimate and compare monthly serverless costs.' }
              ],
              tip: 'Providers shown in Code Prediction are loaded dynamically from your active Providers and their configured pricing models.'
            }}
          >
            Code Prediction
          </PageTitle>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
            <Chip
              color="info"
              variant="outlined"
              onClick={() => setOpenModelDialog(true)}
              label={`Active Model: ${activeModelConfig?.model_label || activeModelConfig?.live?.model_file || 'Default BLSTM'}`}
              sx={{ cursor: 'pointer', fontWeight: 600 }}
            />
            <Button
              variant="contained"
              startIcon={predicting ? <CircularProgress size={16} color="inherit" /> : <Icon icon={flashFill} />}
              disabled={predicting || providers.length === 0 || !code.trim()}
              onClick={() => runPrediction(code, concurrency, inputLevel)}
            >
              {predicting ? 'Predicting...' : 'Run Prediction'}
            </Button>
          </Stack>
        </Stack>

        <Grid container spacing={3}>
          <Grid item xs={12} lg={7}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
                  <Typography variant="h6">Function Source Code</Typography>
                  <Button size="small" variant="outlined" onClick={() => setCode('')}>
                    Clear
                  </Button>
                </Stack>
                <Box sx={{ borderRadius: 1, overflow: 'hidden', border: 1, borderColor: 'divider' }}>
                  <AceEditor
                    mode="javascript"
                    theme="monokai"
                    value={code}
                    onChange={setCode}
                    name="code-editor"
                    editorProps={{ $blockScrolling: true }}
                    width="100%"
                    height="420px"
                    fontSize={14}
                    setOptions={{
                      useWorker: false,
                      showLineNumbers: true,
                      tabSize: 2,
                      showPrintMargin: false
                    }}
                  />
                </Box>

                {halsteadMetrics && (
                  <Box mt={2}>
                    <Typography variant="subtitle2" mb={1}>
                      Halstead Complexity Metrics
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                      <Chip size="small" variant="outlined" label={`Length: ${halsteadMetrics.length}`} />
                      <Chip size="small" variant="outlined" label={`Vocabulary: ${halsteadMetrics.vocabulary}`} />
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`Volume: ${Number(halsteadMetrics.volume || 0).toFixed(2)}`}
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`Difficulty: ${Number(halsteadMetrics.difficulty || 0).toFixed(2)}`}
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`Effort: ${Number(halsteadMetrics.effort || 0).toFixed(2)}`}
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`Est. Bugs: ${Number(halsteadMetrics.bugs || 0).toFixed(4)}`}
                      />
                    </Stack>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} lg={5}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
                  <Typography variant="h6">Execution Time Prediction (ms)</Typography>
                  {predicting && <CircularProgress size={20} />}
                </Stack>

                <Grid container spacing={2} mb={3}>
                  <Grid item xs={6}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Concurrency"
                      inputProps={{ min: 1 }}
                      value={concurrency}
                      onChange={(e) => setConcurrency(e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={6}>
                    <TextField
                      fullWidth
                      size="small"
                      select
                      label="Input Level"
                      value={inputLevel}
                      onChange={(e) => setInputLevel(e.target.value)}
                    >
                      <MenuItem value="none">None</MenuItem>
                      <MenuItem value="low">Low</MenuItem>
                      <MenuItem value="medium">Medium</MenuItem>
                      <MenuItem value="high">High</MenuItem>
                    </TextField>
                  </Grid>
                </Grid>

                {providersLoading ? (
                  <Box display="flex" justifyContent="center" py={4}>
                    <CircularProgress />
                  </Box>
                ) : providersError ? (
                  <Alert severity="error">{providersError}</Alert>
                ) : (
                  <Stack spacing={1.5}>
                    {providers.map((provider) => {
                      const val = predictions[provider.id];
                      const isFastest = String(provider.id) === String(fastestProviderId);
                      return (
                        <Paper
                          key={provider.id}
                          variant="outlined"
                          sx={{
                            p: 1.5,
                            borderColor: isFastest ? 'success.main' : 'divider',
                            bgcolor: isFastest ? 'action.hover' : 'background.paper'
                          }}
                        >
                          <Stack direction="row" alignItems="center" justifyContent="space-between">
                            <Box>
                              <Stack direction="row" alignItems="center" spacing={1}>
                                <Typography variant="subtitle2">{provider.name}</Typography>
                                <Chip size="small" variant="outlined" label={provider.acronym} />
                                {isFastest && <Chip size="small" color="success" label="Fastest" />}
                              </Stack>
                            </Box>
                            <Typography variant="h6" color={typeof val === 'number' ? 'primary.main' : 'text.secondary'}>
                              {typeof val === 'number' ? `${val.toFixed(2)} ms` : 'N/A'}
                            </Typography>
                          </Stack>
                        </Paper>
                      );
                    })}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Box mt={3}>
          <Card>
            <CardContent>
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                alignItems={{ xs: 'flex-start', md: 'center' }}
                justifyContent="space-between"
                spacing={2}
                mb={2}
              >
                <Typography variant="h6">Cost Estimates (US$)</Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={providersLoading || providersWithCosts.length === 0}
                    onClick={handleAddAllProviders}
                  >
                    Reset to All Providers
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<Icon icon={plusFill} />}
                    disabled={providersLoading || providersWithCosts.length === 0}
                    onClick={handleAddRegion}
                  >
                    Add Region
                  </Button>
                </Stack>
              </Stack>

              {providersLoading ? (
                <Box display="flex" justifyContent="center" py={3}>
                  <CircularProgress />
                </Box>
              ) : providersError ? (
                <Alert severity="error">{providersError}</Alert>
              ) : (
                <>
                  <Stack direction="row" alignItems="center" spacing={1} mb={2} flexWrap="wrap" gap={1}>
                    <Typography variant="caption" color="text.secondary">
                      Workload Presets:
                    </Typography>
                    {WORKLOAD_PRESETS.map((preset) => (
                      <Chip
                        key={preset.label}
                        size="small"
                        variant="outlined"
                        clickable
                        label={preset.label}
                        onClick={() => {
                          setInvocationsNumber(preset.invocations);
                          setCpuUsage(preset.cpu);
                          setMemory(preset.memory);
                        }}
                      />
                    ))}
                  </Stack>

                  <Grid container spacing={2} mb={3}>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label="Invocations"
                        inputProps={{ min: 0 }}
                        value={invocationsNumber}
                        onChange={(e) => setInvocationsNumber(e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label="CPU (vCPU)"
                        inputProps={{ min: 0, step: 0.1 }}
                        value={cpuUsage}
                        onChange={(e) => setCpuUsage(e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label="Memory (MB)"
                        inputProps={{ min: 0 }}
                        value={memory}
                        onChange={(e) => setMemory(e.target.value)}
                      />
                    </Grid>
                  </Grid>

                  {selectedRegions.length === 0 ? (
                    <Alert severity="info">
                      Click &ldquo;Add Region&rdquo; to estimate costs across registered providers and regions.
                    </Alert>
                  ) : (
                    <Stack spacing={3}>
                      <TableContainer component={Paper} variant="outlined">
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <TableCell>Provider</TableCell>
                              <TableCell>Region / Tier</TableCell>
                              <TableCell align="right">Predicted Time</TableCell>
                              <TableCell align="right">Requests</TableCell>
                              <TableCell align="right">Memory</TableCell>
                              <TableCell align="right">CPU</TableCell>
                              <TableCell align="right">Total (US$)</TableCell>
                              <TableCell align="right" />
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {selectedRegions.map((row) => {
                              const provider = providersWithCosts.find(
                                (p) => String(p.id) === String(row.providerId)
                              );
                              const regionKeys = provider?.costs ? Object.keys(provider.costs) : [];
                              const bd = computeCostBreakdown(row);
                              const predMs = predictions[row.providerId];
                              const isCheapest = row.id === cheapestRowId;

                              return (
                                <TableRow key={row.id} hover>
                                  <TableCell sx={{ minWidth: 160 }}>
                                    <FormControl fullWidth size="small">
                                      <Select
                                        value={row.providerId}
                                        onChange={(e) => handleProviderChange(row.id, e.target.value)}
                                      >
                                        {providersWithCosts.map((p) => (
                                          <MenuItem key={p.id} value={p.id}>
                                            {p.acronym} ({p.name})
                                          </MenuItem>
                                        ))}
                                      </Select>
                                    </FormControl>
                                  </TableCell>
                                  <TableCell sx={{ minWidth: 180 }}>
                                    <FormControl fullWidth size="small">
                                      <Select
                                        value={row.region}
                                        onChange={(e) => handleRegionChange(row.id, e.target.value)}
                                      >
                                        {regionKeys.map((reg) => (
                                          <MenuItem key={reg} value={reg}>
                                            {reg}
                                          </MenuItem>
                                        ))}
                                      </Select>
                                    </FormControl>
                                  </TableCell>
                                  <TableCell align="right">
                                    {typeof predMs === 'number' ? `${predMs.toFixed(2)} ms` : 'N/A'}
                                  </TableCell>
                                  <TableCell align="right">
                                    {bd ? `$${bd.hitCost.toFixed(4)}` : '-'}
                                  </TableCell>
                                  <TableCell align="right">
                                    {bd ? `$${bd.memoryCost.toFixed(4)}` : '-'}
                                  </TableCell>
                                  <TableCell align="right">
                                    {bd ? `$${bd.cpuCost.toFixed(4)}` : '-'}
                                  </TableCell>
                                  <TableCell align="right">
                                    <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1}>
                                      <Typography variant="subtitle2" color="primary.main">
                                        {bd ? `$${bd.total.toFixed(4)}` : 'N/A'}
                                      </Typography>
                                      {isCheapest && <Chip size="small" color="success" label="Cheapest" />}
                                    </Stack>
                                  </TableCell>
                                  <TableCell align="right">
                                    <Tooltip title="Remove">
                                      <IconButton size="small" color="error" onClick={() => handleDeleteRegion(row.id)}>
                                        <Icon icon={trash2Outline} width={18} height={18} />
                                      </IconButton>
                                    </Tooltip>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </TableContainer>

                      <Paper variant="outlined" sx={{ p: 2 }}>
                        <Typography variant="subtitle2" mb={1}>
                          Cost Breakdown Comparison (US$)
                        </Typography>
                        <ReactApexChart
                          key={selectedRegions.map((r) => `${r.id}-${r.region}`).join(',')}
                          type="bar"
                          series={costChartConfig.series}
                          options={costChartConfig.options}
                          height={280}
                        />
                      </Paper>
                    </Stack>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </Box>

        {/* Multi-Model Prediction Comparison */}
        <Box mt={3}>
          <Card>
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ sm: 'center' }}
                spacing={2}
                mb={2}
              >
                <Box>
                  <Typography variant="h6">
                    Multi-Model Prediction Comparison
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Select any composition of trained models to compare predicted execution durations (ms) side-by-side for the current code.
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={selectedCompareKeys.length === availableModels.length}
                    onClick={() => setSelectedCompareKeys(availableModels.map((m) => m.key))}
                  >
                    Select All
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    disabled={selectedCompareKeys.length === 0}
                    onClick={() => setSelectedCompareKeys([])}
                  >
                    Unselect All
                  </Button>
                  <LoadingButton
                    variant="contained"
                    loading={comparingModels}
                    disabled={!halsteadMetrics || selectedCompareKeys.length === 0}
                    onClick={handleRunModelComparison}
                    startIcon={<Icon icon={flashFill} />}
                  >
                    Compare Models ({selectedCompareKeys.length})
                  </LoadingButton>
                  {compareResults && compareResults.length > 0 && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Icon icon={downloadOutline} />}
                      onClick={handleDownloadComparisonJson}
                    >
                      Download JSON
                    </Button>
                  )}
                </Stack>
              </Stack>

              <Stack direction="row" spacing={1} flexWrap="wrap" gap={0.75} mb={2.5}>
                {availableModels.map((m) => {
                  const active = selectedCompareKeys.includes(m.key);
                  return (
                    <Chip
                      key={m.key}
                      size="small"
                      label={m.label}
                      color={active ? 'primary' : 'default'}
                      variant={active ? 'filled' : 'outlined'}
                      onClick={() =>
                        setSelectedCompareKeys((prev) =>
                          active ? prev.filter((k) => k !== m.key) : [...prev, m.key]
                        )
                      }
                    />
                  );
                })}
              </Stack>

              {compareResults && compareResults.length > 0 && (
                <Grid container spacing={2.5}>
                  <Grid item xs={12}>
                    <ReactApexChart
                      type="bar"
                      height={Math.max(320, providers.length * Math.max(compareResults.length * 24, 56))}
                      series={compareResults.map((c) => ({
                        name: c.label,
                        data: providers.map((p) => {
                          const val = c.predictions?.[getPredictionKey(p)];
                          return typeof val === 'number' ? Number(val.toFixed(2)) : 0;
                        })
                      }))}
                      options={{
                        chart: { toolbar: { show: true } },
                        plotOptions: {
                          bar: {
                            horizontal: true,
                            barHeight: '75%',
                            borderRadius: 3
                          }
                        },
                        dataLabels: { enabled: false },
                        stroke: { show: true, width: 1, colors: ['#fff'] },
                        xaxis: {
                          categories: providers.map((p) => (p.acronym || p.name || '').toUpperCase()),
                          title: { text: 'Predicted Duration (ms)' },
                          labels: { formatter: (v) => `${Math.round(Number(v) || 0)} ms` }
                        },
                        tooltip: {
                          shared: true,
                          intersect: false,
                          y: {
                            formatter: (v) => (typeof v === 'number' && v > 0 ? `${v.toFixed(2)} ms` : 'N/A')
                          }
                        },
                        legend: { position: 'top' }
                      }}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TableContainer component={Paper} variant="outlined">
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Provider</TableCell>
                            {compareResults.map((c) => (
                              <TableCell key={c.label} align="right">
                                {c.label}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {providers.map((p) => {
                            const key = getPredictionKey(p);
                            return (
                              <TableRow key={p.id} hover>
                                <TableCell>
                                  <strong>{(p.acronym || p.name || '').toUpperCase()}</strong>
                                </TableCell>
                                {compareResults.map((c) => {
                                  const val = c.predictions?.[key];
                                  return (
                                    <TableCell key={c.label} align="right">
                                      {typeof val === 'number' ? `${val.toFixed(2)} ms` : 'N/A'}
                                    </TableCell>
                                  );
                                })}
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Grid>
                </Grid>
              )}
            </CardContent>
          </Card>
        </Box>
      </Container>
      <PredictorModelDialog
        open={openModelDialog}
        onClose={() => setOpenModelDialog(false)}
        onUpdated={() => {
          loadActiveModelConfig();
          if (code.trim() && providers.length > 0) {
            runPrediction(code, concurrency, inputLevel);
          }
        }}
      />
    </Page>
  );
};

export default withSnackbar(CodePrediction);
