import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import moment from 'moment';
import { Icon } from '@iconify/react';
import arrowBackOutline from '@iconify/icons-eva/arrow-back-outline';
import playCircleFill from '@iconify/icons-eva/play-circle-fill';
import stopCircleFill from '@iconify/icons-eva/stop-circle-fill';
import editFill from '@iconify/icons-eva/edit-fill';
import barChartFill from '@iconify/icons-eva/bar-chart-fill';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import activityFill from '@iconify/icons-eva/activity-fill';
import codeOutline from '@iconify/icons-eva/code-outline';
import ConfirmDialog from '../../components/ConfirmDialog';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  IconButton,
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
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';
import { downloadExperimentSeed, downloadExperimentRoundSeed } from '../../utils/seedGenerator';
import {
  computeExperimentEstimate,
  computeItemEstimate,
  formatUsd
} from '../../utils/experimentEstimates';

const STATUS_COLOR = {
  pending: 'default',
  provisioning: 'info',
  reprovisioning: 'info',
  running: 'info',
  unprovisioning: 'warning',
  finished: 'success',
  error: 'error',
  stopped: 'warning'
};

const ExperimentDetail = (props) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [experiment, setExperiment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteRun, setConfirmDeleteRun] = useState({ open: false, runId: null });
  const [deletingRun, setDeletingRun] = useState(false);
  const [assumedDurationMs, setAssumedDurationMs] = useState(1000);

  const loadDetail = useCallback(async () => {
    try {
      const res = await api.get(`experiment/${id}`);
      setExperiment(res?.data || null);
    } catch (e) {
      props.showMessageError(`Failed to load experiment: ${e}`);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    const hasRunning = (experiment?.runs || []).some((r) => r.status === 'running');
    if (!hasRunning) return undefined;
    const timer = setInterval(loadDetail, 4000);
    return () => clearInterval(timer);
  }, [experiment, loadDetail]);

  const checkItemsCredentials = async (targetItems) => {
    const credRes = await api.get('credentials/status', 'orchestrator');
    const credStatus = credRes?.data;
    if (!credStatus) return null;

    const missingProviders = [];
    const seen = new Set();
    targetItems.forEach((it) => {
      if (it.usecase_provisionable !== undefined && Number(it.usecase_provisionable) !== 1) return;
      const rawKey = (it.provider_acronym || '').toLowerCase();
      const key = rawKey === 'alibaba' ? 'ali' : rawKey;
      if (seen.has(key)) return;
      seen.add(key);
      const info = credStatus[key];
      if (info && !info.configured) {
        missingProviders.push(`${info.label} (${(info.missing || []).join(', ')})`);
      }
    });
    return missingProviders.length > 0
      ? `Missing credentials for: ${missingProviders.join('; ')}. Configure them in src/.env before running.`
      : null;
  };

  const handlePlayAll = async () => {
    try {
      const credErr = await checkItemsCredentials(experiment?.items || []);
      if (credErr) {
        props.showMessageError(credErr);
        return;
      }
      const res = await api.post(`experiment/${id}/play`, {});
      if (!res) {
        props.showMessageError('Failed to start experiment. Check provider credentials.');
        return;
      }
      props.showMessageSuccess('New experiment round started.');
      loadDetail();
    } catch (e) {
      props.showMessageError(`Failed to start experiment: ${e}`);
    }
  };

  const handlePlayItem = async (item) => {
    try {
      const credErr = await checkItemsCredentials([item]);
      if (credErr) {
        props.showMessageError(credErr);
        return;
      }
      const res = await api.post(`experiment/${id}/item/${item.id}/play`, {});
      if (!res) {
        props.showMessageError('Failed to start benchmark. Check provider credentials.');
        return;
      }
      props.showMessageSuccess(`Started single benchmark "${item.benchmark_name}".`);
      loadDetail();
    } catch (e) {
      props.showMessageError(`Failed to start benchmark: ${e}`);
    }
  };

  const handleStopRun = async (runId) => {
    try {
      await api.post(`experiment/run/${runId}/stop`, {});
      props.showMessageWarning('Stop requested for experiment round.');
      loadDetail();
    } catch (e) {
      props.showMessageError(`Failed to stop round: ${e}`);
    }
  };

  const handleDeleteRun = (runId) => {
    setConfirmDeleteRun({ open: true, runId });
  };

  const handleGenerateRoundSeed = async (runId) => {
    try {
      const res = await api.get(`experiment/run/${runId}/export`);
      if (!res?.data) {
        props.showMessageError('Failed to export experiment round.');
        return;
      }
      downloadExperimentRoundSeed(res.data);
      props.showMessageSuccess('Experiment round seed generated successfully.');
    } catch (e) {
      props.showMessageError(`Failed to generate round seed: ${e}`);
    }
  };

  const confirmDeleteRound = async () => {
    if (!confirmDeleteRun.runId) return;
    setDeletingRun(true);
    try {
      await api.remove(`experiment/run/${confirmDeleteRun.runId}`);
      props.showMessageSuccess('Round deleted.');
      setConfirmDeleteRun({ open: false, runId: null });
      loadDetail();
    } catch (e) {
      props.showMessageError(`Failed to delete round: ${e}`);
    } finally {
      setDeletingRun(false);
    }
  };

  const openComparisonForRound = (run) => {
    const allBmIds = (experiment?.items || []).map((i) => i.id_benchmark);
    const runBmIds = (run?.items || []).map((i) => i.id_benchmark);
    const targetBmIds = Array.from(new Set(runBmIds.length >= 2 ? runBmIds : allBmIds));
    if (targetBmIds.length < 2) {
      props.showMessageWarning('At least 2 benchmarks are needed for comparison.');
      return;
    }
    const execIds = (run?.items || [])
      .map((i) => i.id_benchmark_execution)
      .filter(Boolean);
    const query = execIds.length > 0 ? `?executions=${execIds.join(',')}` : '';
    navigate(`/dashboard/benchmarks/compare/${targetBmIds.join(',')}${query}`);
  };

  if (loading) {
    return (
      <Page title="Experiment Details | Orama Framework">
        <Container maxWidth="xl">
          <Box display="flex" justifyContent="center" py={8}>
            <CircularProgress />
          </Box>
        </Container>
      </Page>
    );
  }

  if (!experiment || !experiment.id) {
    return (
      <Page title="Experiment Not Found | Orama Framework">
        <Container maxWidth="xl">
          <Alert severity="error">Experiment not found.</Alert>
        </Container>
      </Page>
    );
  }

  const items = experiment.items || [];
  const runs = experiment.runs || [];
  const expEstimate = computeExperimentEstimate(
    items,
    experiment.default_overrides || {},
    experiment.reprovision_between_repetitions,
    assumedDurationMs
  );

  return (
    <Page title={`${experiment.name} | Orama Framework`}>
      <Container maxWidth="xl">
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={2} mb={4}>
          <Box>
            <PageTitle section="experiments">{experiment.name}</PageTitle>
            {experiment.description && (
              <Typography variant="body2" color="text.secondary" mt={1}>
                {experiment.description}
              </Typography>
            )}
          </Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Tooltip title="Back to Experiments" arrow>
              <IconButton
                color="primary"
                component={RouterLink}
                to="/dashboard/experiments"
                sx={{ border: '1px solid', borderColor: 'primary.main', borderRadius: 1 }}
              >
                <Icon icon={arrowBackOutline} width={20} height={20} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Generate Knex Seed (.js)" arrow>
              <IconButton
                color="secondary"
                onClick={() => {
                  downloadExperimentSeed(experiment);
                  props.showMessageSuccess('Experiment seed generated successfully.');
                }}
                sx={{ border: '1px solid', borderColor: 'secondary.main', borderRadius: 1 }}
              >
                <Icon icon={codeOutline} width={20} height={20} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Edit Experiment" arrow>
              <IconButton
                color="primary"
                component={RouterLink}
                to={`/dashboard/experiments/${id}`}
                sx={{ border: '1px solid', borderColor: 'primary.main', borderRadius: 1 }}
              >
                <Icon icon={editFill} width={20} height={20} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Run Entire Experiment" arrow>
              <IconButton
                onClick={handlePlayAll}
                sx={{
                  bgcolor: 'success.main',
                  color: 'common.white',
                  borderRadius: 1,
                  '&:hover': { bgcolor: 'success.dark' }
                }}
              >
                <Icon icon={playCircleFill} width={20} height={20} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        <Stack spacing={3}>
          <Card>
            <CardContent>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2} flexWrap="wrap" gap={1.5}>
                <Typography variant="h6">Configured Benchmarks ({items.length})</Typography>
                <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                  <Tooltip
                    title={`Benchmark requests: ${expEstimate.benchmarkRequests.toLocaleString()} | Warmup requests: ${expEstimate.warmupRequests.toLocaleString()}`}
                  >
                    <Chip
                      size="small"
                      color="info"
                      variant="outlined"
                      label={`Total Requests: ${expEstimate.totalRequests.toLocaleString()}`}
                    />
                  </Tooltip>
                  <Tooltip title="Estimated cloud cost based on provider pricing tiers, use-case memory, and assumed avg duration">
                    <Chip
                      size="small"
                      color="success"
                      variant="outlined"
                      label={`Est. Cost: ${
                        expEstimate.hasCostEstimate ? formatUsd(expEstimate.totalCost) : 'N/A'
                      }`}
                    />
                  </Tooltip>
                  <TextField
                    size="small"
                    type="number"
                    label="Assumed Avg (ms)"
                    value={assumedDurationMs}
                    onChange={(e) => setAssumedDurationMs(Math.max(0, Number(e.target.value) || 0))}
                    sx={{ width: 145 }}
                    inputProps={{ min: 0, step: 100 }}
                  />
                  <Chip
                    size="small"
                    color={Number(experiment.reprovision_between_repetitions) === 1 ? 'warning' : 'default'}
                    label={`Reprovision between repetitions: ${
                      Number(experiment.reprovision_between_repetitions) === 1 ? 'Yes' : 'No'
                    }`}
                  />
                </Stack>
              </Stack>

              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>#</TableCell>
                      <TableCell>Provider</TableCell>
                      <TableCell>Benchmark</TableCell>
                      <TableCell>Use Case</TableCell>
                      <TableCell>Effective Config / Overrides</TableCell>
                      <TableCell align="right">Requests</TableCell>
                      <TableCell align="right">Est. Cost</TableCell>
                      <TableCell align="right">Run Individually</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map((item, idx) => {
                      const globalOv = experiment.default_overrides || {};
                      const itemOv = item.overrides || {};
                      const ov = { ...globalOv, ...itemOv };
                      const reps = ov.repetitions ?? item.benchmark_repetitions;
                      const conc =
                        ov.concurrences?.list || item.benchmark_concurrences?.list || [];
                      const warmup =
                        ov.warm_up !== undefined ? ov.warm_up : item.benchmark_warm_up;
                      const hasOverrides = Object.keys(ov).length > 0;
                      const itemEst = computeItemEstimate(
                        item,
                        globalOv,
                        experiment.reprovision_between_repetitions,
                        assumedDurationMs
                      );

                      return (
                        <TableRow key={item.id} hover>
                          <TableCell>{idx + 1}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              variant="outlined"
                              label={(item.provider_acronym || '').toUpperCase()}
                            />
                          </TableCell>
                          <TableCell>{item.benchmark_name}</TableCell>
                          <TableCell>{item.usecase_acronym}</TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" alignItems="center">
                              <Chip size="small" label={`Reps: ${reps}`} />
                              <Chip size="small" label={`Conc: [${conc.join(', ')}]`} />
                              <Chip
                                size="small"
                                label={`Warmup: ${Number(warmup) === 1 ? 'Yes' : 'No'}`}
                              />
                              {hasOverrides && (
                                <Chip size="small" color="warning" label="Overridden" />
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell align="right">
                            <Tooltip
                              title={`Benchmark: ${itemEst.benchmarkRequests.toLocaleString()} + Warmup: ${itemEst.warmupRequests.toLocaleString()}`}
                            >
                              <Typography variant="body2" fontWeight={600}>
                                {itemEst.totalRequests.toLocaleString()}
                              </Typography>
                            </Tooltip>
                          </TableCell>
                          <TableCell align="right">
                            {itemEst.costBreakdown ? (
                              <Tooltip
                                title={`Region: ${itemEst.costBreakdown.region} | Mem: ${itemEst.costBreakdown.memMb} MB | Hit: ${formatUsd(itemEst.costBreakdown.hitCost)} | Mem: ${formatUsd(itemEst.costBreakdown.memoryCost)} | CPU: ${formatUsd(itemEst.costBreakdown.cpuCost)}`}
                              >
                                <Typography variant="body2" color="success.main" fontWeight={600}>
                                  {formatUsd(itemEst.costBreakdown.totalCost)}
                                </Typography>
                              </Tooltip>
                            ) : (
                              <Typography variant="body2" color="text.secondary">
                                N/A
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right">
                            <Tooltip title="Provision -> Run -> Unprovision this benchmark">
                              <Button
                                size="small"
                                variant="outlined"
                                color="success"
                                onClick={() => handlePlayItem(item)}
                                startIcon={<Icon icon={playCircleFill} />}
                              >
                                Run
                              </Button>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>
                Experiment Rounds ({runs.length})
              </Typography>

              {runs.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No rounds executed yet. Click &ldquo;Run Entire Experiment&rdquo; or run an individual benchmark above.
                </Typography>
              ) : (
                <Stack spacing={2}>
                  {runs.map((run) => (
                    <Card key={run.id} variant="outlined">
                      <CardContent>
                        <Stack
                          direction={{ xs: 'column', sm: 'row' }}
                          alignItems={{ sm: 'center' }}
                          justifyContent="space-between"
                          spacing={1}
                          mb={2}
                        >
                          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                            <Typography variant="subtitle1">Round #{run.round_number}</Typography>
                            <Chip
                              size="small"
                              color={STATUS_COLOR[run.status] || 'default'}
                              label={run.status}
                            />
                            {run.started_at && (
                              <Typography variant="caption" color="text.secondary">
                                Started: {moment(run.started_at).format('YYYY-MM-DD HH:mm:ss')}
                              </Typography>
                            )}
                            {run.current_step && (
                              <Typography variant="caption" color="text.secondary">
                                — {run.current_step}
                              </Typography>
                            )}
                          </Stack>

                          <Stack direction="row" spacing={1}>
                            {run.status === 'running' && (
                              <Button
                                size="small"
                                color="warning"
                                variant="outlined"
                                onClick={() => handleStopRun(run.id)}
                                startIcon={<Icon icon={stopCircleFill} />}
                              >
                                Stop
                              </Button>
                            )}
                            <Button
                              size="small"
                              variant="contained"
                              color="secondary"
                              onClick={() => openComparisonForRound(run)}
                              startIcon={<Icon icon={barChartFill} />}
                            >
                              Compare Executions
                            </Button>
                            <Tooltip title="Generate Round Seed (.js)" arrow>
                              <IconButton
                                size="small"
                                color="secondary"
                                onClick={() => handleGenerateRoundSeed(run.id)}
                                sx={{ border: '1px solid', borderColor: 'secondary.main', borderRadius: 1 }}
                              >
                                <Icon icon={codeOutline} width={18} height={18} />
                              </IconButton>
                            </Tooltip>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleDeleteRun(run.id)}
                            >
                              <Icon icon={trash2Outline} />
                            </IconButton>
                          </Stack>
                        </Stack>

                        {run.error && (
                          <Alert severity="error" sx={{ mb: 2 }}>
                            {run.error}
                          </Alert>
                        )}

                        <TableContainer>
                          <Table size="small">
                            <TableHead>
                              <TableRow>
                                <TableCell>Provider</TableCell>
                                <TableCell>Benchmark</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Execution</TableCell>
                                <TableCell>Details</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {(run.items || []).map((ri) => (
                                <TableRow key={ri.id}>
                                  <TableCell>
                                    <Chip
                                      size="small"
                                      variant="outlined"
                                      label={(ri.provider_acronym || '').toUpperCase()}
                                    />
                                  </TableCell>
                                  <TableCell>{ri.benchmark_name}</TableCell>
                                  <TableCell>
                                    <Chip
                                      size="small"
                                      color={STATUS_COLOR[ri.status] || 'default'}
                                      label={ri.status}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    {ri.id_benchmark_execution ? (
                                      <Button
                                        size="small"
                                        color="info"
                                        component={RouterLink}
                                        to={`/dashboard/benchmarks/executions/${ri.id_benchmark}`}
                                        startIcon={<Icon icon={activityFill} />}
                                      >
                                        Exec #{ri.id_benchmark_execution}
                                      </Button>
                                    ) : (
                                      '-'
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <Typography variant="caption" color="text.secondary">
                                      {ri.message || '-'}
                                    </Typography>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Stack>
      </Container>
      <ConfirmDialog
        open={confirmDeleteRun.open}
        title="Delete Experiment Round"
        description={`Are you sure you want to delete Round record #${confirmDeleteRun.runId || ''}?`}
        confirmLabel="Delete"
        color="error"
        loading={deletingRun}
        onClose={() => setConfirmDeleteRun({ open: false, runId: null })}
        onConfirm={confirmDeleteRound}
      />
    </Page>
  );
};

export default withSnackbar(ExperimentDetail);
