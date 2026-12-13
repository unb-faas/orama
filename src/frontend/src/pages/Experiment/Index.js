import { useEffect, useState, useCallback } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import plusFill from '@iconify/icons-eva/plus-fill';
import playCircleFill from '@iconify/icons-eva/play-circle-fill';
import editFill from '@iconify/icons-eva/edit-fill';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import eyeFill from '@iconify/icons-eva/eye-fill';
import barChartFill from '@iconify/icons-eva/bar-chart-fill';
import searchFill from '@iconify/icons-eva/search-fill';
import closeFill from '@iconify/icons-eva/close-fill';
import moreVerticalFill from '@iconify/icons-eva/more-vertical-fill';
import arrowForwardOutline from '@iconify/icons-eva/arrow-forward-outline';
import codeOutline from '@iconify/icons-eva/code-outline';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Grid,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  OutlinedInput,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography
} from '@mui/material';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ConfirmDialog from '../../components/ConfirmDialog';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';
import { downloadExperimentSeed } from '../../utils/seedGenerator';
import { computeExperimentEstimate, formatUsd } from '../../utils/experimentEstimates';

const STATUS_COLOR = {
  running: 'info',
  finished: 'success',
  error: 'error',
  stopped: 'warning'
};

const Experiments = (props) => {
  const navigate = useNavigate();
  const [experiments, setExperiments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filterName, setFilterName] = useState('');
  const [loading, setLoading] = useState(false);
  const [viewMode, handleViewModeChange] = useViewMode('orama-view-experiments', 'cards');
  const [menuAnchor, setMenuAnchor] = useState({ el: null, exp: null });
  const [confirmDelete, setConfirmDelete] = useState({ open: false, exp: null });
  const [deleting, setDeleting] = useState(false);

  const loadExperiments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.list('experiment', 'backend', {
        page,
        size: rowsPerPage,
        filterName
      });
      setExperiments(res?.data?.data || []);
      setTotal(res?.data?.total || 0);
    } catch (e) {
      props.showMessageError(`Failed to load experiments: ${e}`);
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, filterName]);

  useEffect(() => {
    loadExperiments();
  }, [loadExperiments]);

  useEffect(() => {
    const hasRunning = experiments.some((exp) => Number(exp.running_count) > 0);
    if (!hasRunning) return undefined;
    const timer = setInterval(loadExperiments, 5000);
    return () => clearInterval(timer);
  }, [experiments, loadExperiments]);

  const handlePlayAll = async (exp) => {
    try {
      const [detailRes, credRes] = await Promise.all([
        api.get(`experiment/${exp.id}`),
        api.get('credentials/status', 'orchestrator')
      ]);
      const items = detailRes?.data?.items || exp.items || [];
      const credStatus = credRes?.data;
      if (credStatus) {
        const missingProviders = [];
        const seen = new Set();
        items.forEach((it) => {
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
        if (missingProviders.length > 0) {
          props.showMessageError(
            `Missing credentials for: ${missingProviders.join('; ')}. Configure them in src/.env before running.`
          );
          return;
        }
      }

      const playRes = await api.post(`experiment/${exp.id}/play`, {});
      if (!playRes) {
        props.showMessageError('Failed to start experiment. Check provider credentials and backend logs.');
        return;
      }
      props.showMessageSuccess(`Experiment "${exp.name}" started.`);
      loadExperiments();
    } catch (e) {
      props.showMessageError(`Failed to start experiment: ${e}`);
    }
  };

  const handleGenerateSeed = async (exp) => {
    setMenuAnchor({ el: null, exp: null });
    try {
      const res = await api.get(`experiment/${exp.id}`);
      const fullExp = res?.data || exp;
      downloadExperimentSeed(fullExp);
      props.showMessageSuccess('Experiment seed generated successfully.');
    } catch (err) {
      props.showMessageError(`Failed to generate seed: ${err.message}`);
    }
  };

  const handleDelete = (exp) => {
    setMenuAnchor({ el: null, exp: null });
    setConfirmDelete({ open: true, exp });
  };

  const confirmDeleteExperiment = async () => {
    const exp = confirmDelete.exp;
    if (!exp) return;
    setDeleting(true);
    try {
      await api.remove(`experiment/${exp.id}`);
      props.showMessageSuccess('Experiment deleted.');
      setConfirmDelete({ open: false, exp: null });
      loadExperiments();
    } catch (e) {
      props.showMessageError(`Failed to delete experiment: ${e}`);
    } finally {
      setDeleting(false);
    }
  };

  const handleCompare = async (exp) => {
    try {
      const res = await api.get(`experiment/${exp.id}`);
      const detail = res?.data;
      const bmIds = (detail?.items || []).map((i) => i.id_benchmark);
      if (bmIds.length < 2) {
        props.showMessageWarning('At least 2 benchmarks are required to compare.');
        return;
      }
      const latestRun = (detail?.runs || [])[0];
      const execIds = (latestRun?.items || [])
        .map((ri) => ri.id_benchmark_execution)
        .filter(Boolean);
      const query = execIds.length > 0 ? `?executions=${execIds.join(',')}` : '';
      navigate(`/dashboard/benchmarks/compare/${bmIds.join(',')}${query}`);
    } catch (e) {
      props.showMessageError(`Failed to open comparison: ${e}`);
    }
  };

  return (
    <Page title="Experiments | Orama Framework">
      <Container maxWidth="xl">
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={4}>
          <PageTitle
            section="experiments"
            info={{
              title: 'Experiments',
              purpose:
                'Experiments orchestrate multiple benchmarks sequentially with full lifecycle automation: provisioning the use case, running the benchmark (with optional per-experiment configuration overrides and per-repetition reprovisioning), and unprovisioning the cloud resources afterward.',
              operations: [
                {
                  name: 'Run All / Run Individual',
                  description:
                    'Execute all benchmarks in sequence as a new Round, or open the experiment details to run/rerun any individual benchmark.'
                },
                {
                  name: 'Reprovision Between Repetitions',
                  description:
                    'Optionally unprovision and re-provision the use case between each repetition to isolate cold-deployment behavior.'
                },
                {
                  name: 'Compare Results',
                  description:
                    'Open the Benchmark Comparison dashboard pre-loaded with the executions from an experiment round.'
                }
              ]
            }}
          >
            Experiments
          </PageTitle>

          <Stack direction="row" spacing={1.5} alignItems="center">
            <ViewModeToggle value={viewMode} onChange={handleViewModeChange} />
            <Button
              variant="contained"
              component={RouterLink}
              to="/dashboard/experiments/create"
              startIcon={<Icon icon={plusFill} />}
            >
              New Experiment
            </Button>
          </Stack>
        </Stack>

        <Card>
          <Box sx={{ p: 2.5 }}>
            <OutlinedInput
              value={filterName}
              onChange={(e) => {
                setFilterName(e.target.value);
                setPage(0);
              }}
              placeholder="Search experiments..."
              size="small"
              sx={{ width: { xs: '100%', sm: 320 } }}
              startAdornment={
                <InputAdornment position="start">
                  <Icon icon={searchFill} width={18} height={18} />
                </InputAdornment>
              }
              endAdornment={
                filterName ? (
                  <InputAdornment position="end">
                    <Tooltip title="Clear filter">
                      <IconButton
                        size="small"
                        aria-label="Clear filter"
                        onClick={() => {
                          setFilterName('');
                          setPage(0);
                        }}
                      >
                        <Icon icon={closeFill} width={18} height={18} />
                      </IconButton>
                    </Tooltip>
                  </InputAdornment>
                ) : null
              }
            />
          </Box>

          {viewMode === 'table' ? (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Id</TableCell>
                    <TableCell>Name</TableCell>
                    <TableCell>Benchmarks</TableCell>
                    <TableCell>Requests / Est. Cost</TableCell>
                    <TableCell>Reprovision</TableCell>
                    <TableCell>Rounds</TableCell>
                    <TableCell>Latest Status</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {experiments.length === 0 && !loading ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                        <Typography variant="body2" color="text.secondary">
                          {filterName
                            ? 'No experiments match the current filter.'
                            : 'No experiments found. Create one to get started.'}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    experiments.map((exp) => {
                      const latest = exp.latest_run;
                      const providers = Array.from(
                        new Set((exp.items || []).map((i) => i.provider_acronym))
                      );
                      const expEst = computeExperimentEstimate(
                        exp.items || [],
                        exp.default_overrides || {},
                        exp.reprovision_between_repetitions,
                        1000
                      );
                      return (
                        <TableRow key={exp.id} hover>
                          <TableCell>{exp.id}</TableCell>
                          <TableCell>
                            <Typography
                              variant="subtitle2"
                              component={RouterLink}
                              to={`/dashboard/experiments/${exp.id}/view`}
                              sx={{ textDecoration: 'none', color: 'text.primary', '&:hover': { color: 'primary.main' } }}
                            >
                              {exp.name}
                            </Typography>
                            {exp.description && (
                              <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ maxWidth: 380 }}>
                                {exp.description}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            <Typography
                              variant="caption"
                              sx={{ fontWeight: 700, color: 'primary.main', display: 'block', mb: 0.75 }}
                            >
                              {exp.benchmark_count || 0} {Number(exp.benchmark_count) === 1 ? 'benchmark' : 'benchmarks'}
                            </Typography>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                              {providers.map((p) => (
                                <Chip key={p} size="small" variant="outlined" label={p.toUpperCase()} />
                              ))}
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Stack spacing={0.5} alignItems="flex-start">
                              <Tooltip
                                title={`Benchmark: ${expEst.benchmarkRequests.toLocaleString()} + Warmup: ${expEst.warmupRequests.toLocaleString()}`}
                              >
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color="info"
                                  label={`${expEst.totalRequests.toLocaleString()} reqs`}
                                />
                              </Tooltip>
                              <Tooltip title="Estimated cost assuming 1,000 ms avg duration per request and provider region pricing">
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color="success"
                                  label={expEst.hasCostEstimate ? `~${formatUsd(expEst.totalCost)}` : 'N/A'}
                                />
                              </Tooltip>
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              color={Number(exp.reprovision_between_repetitions) === 1 ? 'warning' : 'default'}
                              label={Number(exp.reprovision_between_repetitions) === 1 ? 'Yes' : 'No'}
                            />
                          </TableCell>
                          <TableCell>{exp.rounds_count || 0}</TableCell>
                          <TableCell>
                            {latest ? (
                              <Stack spacing={0.5}>
                                <Chip
                                  size="small"
                                  color={STATUS_COLOR[latest.status] || 'default'}
                                  label={`Round #${latest.round_number}: ${latest.status}`}
                                />
                                {latest.status === 'running' && latest.current_step && (
                                  <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 260 }}>
                                    {latest.current_step}
                                  </Typography>
                                )}
                              </Stack>
                            ) : (
                              <Chip size="small" variant="outlined" label="Never run" />
                            )}
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                              <Tooltip title="Run Entire Experiment">
                                <IconButton size="small" color="success" onClick={() => handlePlayAll(exp)}>
                                  <Icon icon={playCircleFill} width={20} height={20} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="View Rounds & Individual Runs">
                                <IconButton
                                  size="small"
                                  color="info"
                                  component={RouterLink}
                                  to={`/dashboard/experiments/${exp.id}/view`}
                                >
                                  <Icon icon={eyeFill} width={20} height={20} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Compare Benchmarks">
                                <IconButton size="small" color="secondary" onClick={() => handleCompare(exp)}>
                                  <Icon icon={barChartFill} width={20} height={20} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="More options">
                                <IconButton
                                  size="small"
                                  onClick={(e) => setMenuAnchor({ el: e.currentTarget, exp })}
                                >
                                  <Icon icon={moreVerticalFill} width={20} height={20} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Box sx={{ p: 2.5 }}>
              {experiments.length === 0 && !loading ? (
                <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
                  {filterName
                    ? 'No experiments match the current filter.'
                    : 'No experiments found. Create one to get started.'}
                </Typography>
              ) : (
                <Grid container spacing={2.5}>
                  {experiments.map((exp) => {
                    const latest = exp.latest_run;
                    const orderedItems = exp.items || [];
                    return (
                      <Grid item xs={12} md={6} key={exp.id}>
                        <Card variant="outlined" sx={{ height: '100%' }}>
                          <CardContent>
                            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} mb={1}>
                              <Typography
                                variant="h6"
                                component={RouterLink}
                                to={`/dashboard/experiments/${exp.id}/view`}
                                sx={{ textDecoration: 'none', color: 'text.primary', '&:hover': { color: 'primary.main' } }}
                              >
                                {exp.name}
                              </Typography>
                              <Chip
                                size="small"
                                color={Number(exp.reprovision_between_repetitions) === 1 ? 'warning' : 'default'}
                                label={
                                  Number(exp.reprovision_between_repetitions) === 1
                                    ? 'With Reprovision'
                                    : 'Single provision'
                                }
                              />
                            </Stack>
                            {exp.description && (
                              <Typography variant="body2" color="text.secondary" mb={2}>
                                {exp.description}
                              </Typography>
                            )}
                            <Box sx={{ p: 1.5, borderRadius: 1, bgcolor: 'background.neutral', mb: 2 }}>
                              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                                Sequential Pipeline ({exp.benchmark_count || 0} benchmarks)
                              </Typography>
                              <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
                                {orderedItems.map((it, idx) => (
                                  <Stack key={it.id || idx} direction="row" alignItems="center" spacing={0.5}>
                                    <Chip
                                      size="small"
                                      variant="outlined"
                                      color="primary"
                                      label={`${idx + 1}. ${(it.provider_acronym || '').toUpperCase()}`}
                                    />
                                    {idx < orderedItems.length - 1 && (
                                      <Icon icon={arrowForwardOutline} width={14} height={14} />
                                    )}
                                  </Stack>
                                ))}
                              </Box>
                            </Box>
                            <Stack direction="row" spacing={1} alignItems="center" mb={2} flexWrap="wrap">
                              <Chip size="small" variant="outlined" label={`${exp.rounds_count || 0} rounds`} />
                              {(() => {
                                const cardEst = computeExperimentEstimate(
                                  orderedItems,
                                  exp.default_overrides || {},
                                  exp.reprovision_between_repetitions,
                                  1000
                                );
                                return (
                                  <>
                                    <Tooltip
                                      title={`Benchmark: ${cardEst.benchmarkRequests.toLocaleString()} + Warmup: ${cardEst.warmupRequests.toLocaleString()}`}
                                    >
                                      <Chip
                                        size="small"
                                        variant="outlined"
                                        color="info"
                                        label={`${cardEst.totalRequests.toLocaleString()} reqs`}
                                      />
                                    </Tooltip>
                                    <Tooltip title="Estimated cost assuming 1,000 ms avg duration per request and provider region pricing">
                                      <Chip
                                        size="small"
                                        variant="outlined"
                                        color="success"
                                        label={
                                          cardEst.hasCostEstimate
                                            ? `Est. ${formatUsd(cardEst.totalCost)}`
                                            : 'Cost N/A'
                                        }
                                      />
                                    </Tooltip>
                                  </>
                                );
                              })()}
                              {latest ? (
                                <Chip
                                  size="small"
                                  color={STATUS_COLOR[latest.status] || 'default'}
                                  label={`Round #${latest.round_number}: ${latest.status}`}
                                />
                              ) : (
                                <Chip size="small" variant="outlined" label="Never run" />
                              )}
                            </Stack>
                            {latest?.status === 'running' && latest?.current_step && (
                              <Typography variant="caption" color="info.main" display="block" mb={1.5}>
                                {latest.current_step}
                              </Typography>
                            )}
                            <Stack direction="row" spacing={1} justifyContent="flex-end" flexWrap="wrap">
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                startIcon={<Icon icon={playCircleFill} />}
                                onClick={() => handlePlayAll(exp)}
                              >
                                Run All
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="info"
                                component={RouterLink}
                                to={`/dashboard/experiments/${exp.id}/view`}
                                startIcon={<Icon icon={eyeFill} />}
                              >
                                Rounds
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="secondary"
                                startIcon={<Icon icon={barChartFill} />}
                                onClick={() => handleCompare(exp)}
                              >
                                Compare
                              </Button>
                              <IconButton
                                size="small"
                                onClick={(e) => setMenuAnchor({ el: e.currentTarget, exp })}
                              >
                                <Icon icon={moreVerticalFill} />
                              </IconButton>
                            </Stack>
                          </CardContent>
                        </Card>
                      </Grid>
                    );
                  })}
                </Grid>
              )}
            </Box>
          )}

          <TablePagination
            rowsPerPageOptions={[5, 10, 25]}
            component="div"
            count={total}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
          />
        </Card>
      </Container>

      <Menu
        anchorEl={menuAnchor.el}
        open={Boolean(menuAnchor.el)}
        onClose={() => setMenuAnchor({ el: null, exp: null })}
      >
        <MenuItem
          component={RouterLink}
          to={menuAnchor.exp ? `/dashboard/experiments/${menuAnchor.exp.id}` : '#'}
          onClick={() => setMenuAnchor({ el: null, exp: null })}
        >
          <ListItemIcon>
            <Icon icon={editFill} width={20} height={20} />
          </ListItemIcon>
          <ListItemText>Edit</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => menuAnchor.exp && handleGenerateSeed(menuAnchor.exp)}
        >
          <ListItemIcon>
            <Icon icon={codeOutline} width={20} height={20} />
          </ListItemIcon>
          <ListItemText>Generate Seed (.js)</ListItemText>
        </MenuItem>
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => menuAnchor.exp && handleDelete(menuAnchor.exp)}
        >
          <ListItemIcon sx={{ color: 'error.main' }}>
            <Icon icon={trash2Outline} width={20} height={20} />
          </ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
      </Menu>

      <ConfirmDialog
        open={confirmDelete.open}
        title="Delete Experiment"
        description={`Are you sure you want to delete "${confirmDelete.exp?.name || ''}" and all its recorded rounds?`}
        confirmLabel="Delete"
        color="error"
        loading={deleting}
        onClose={() => setConfirmDelete({ open: false, exp: null })}
        onConfirm={confirmDeleteExperiment}
      />
    </Page>
  );
};

export default withSnackbar(Experiments);
