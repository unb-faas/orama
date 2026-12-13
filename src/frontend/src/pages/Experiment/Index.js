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
import {
  Box,
  Button,
  Card,
  Chip,
  Container,
  IconButton,
  InputAdornment,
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
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';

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

  const handleDelete = async (exp) => {
    if (!window.confirm(`Delete experiment "${exp.name}" and all its rounds?`)) return;
    try {
      await api.remove(`experiment/${exp.id}`);
      props.showMessageSuccess('Experiment deleted.');
      loadExperiments();
    } catch (e) {
      props.showMessageError(`Failed to delete experiment: ${e}`);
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

          <Button
            variant="contained"
            component={RouterLink}
            to="/dashboard/experiments/create"
            startIcon={<Icon icon={plusFill} />}
          >
            New Experiment
          </Button>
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
            />
          </Box>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Id</TableCell>
                  <TableCell>Name</TableCell>
                  <TableCell>Benchmarks</TableCell>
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
                          <Stack direction="row" spacing={0.5} flexWrap="wrap" alignItems="center">
                            <Chip size="small" label={`${exp.benchmark_count || 0} items`} />
                            {providers.map((p) => (
                              <Chip key={p} size="small" variant="outlined" label={p.toUpperCase()} />
                            ))}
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
                          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                            <Tooltip title="Run Entire Experiment">
                              <IconButton color="primary" onClick={() => handlePlayAll(exp)}>
                                <Icon icon={playCircleFill} width={20} height={20} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="View Rounds & Individual Runs">
                              <IconButton
                                component={RouterLink}
                                to={`/dashboard/experiments/${exp.id}/view`}
                              >
                                <Icon icon={eyeFill} width={20} height={20} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Compare Benchmarks">
                              <IconButton onClick={() => handleCompare(exp)}>
                                <Icon icon={barChartFill} width={20} height={20} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Edit Experiment">
                              <IconButton
                                component={RouterLink}
                                to={`/dashboard/experiments/${exp.id}`}
                              >
                                <Icon icon={editFill} width={20} height={20} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete Experiment">
                              <IconButton color="error" onClick={() => handleDelete(exp)}>
                                <Icon icon={trash2Outline} width={20} height={20} />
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
    </Page>
  );
};

export default withSnackbar(Experiments);
