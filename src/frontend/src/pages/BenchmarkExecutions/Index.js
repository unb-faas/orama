import { useState, useEffect, useMemo } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import axios from 'axios';
import moment from 'moment';
import { Icon } from '@iconify/react';
import chevronCompactDown from '@iconify/icons-bi/chevron-compact-down';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import alertCircleFill from '@iconify/icons-eva/alert-circle-fill';
import fileArrowDown from '@iconify/icons-bi/file-arrow-down';
import tableIcon from '@iconify/icons-bi/table';
import arrowBackOutline from '@iconify/icons-eva/arrow-back-outline';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Divider,
  Grid,
  IconButton,
  Stack,
  TablePagination,
  Tooltip,
  Typography
} from '@mui/material';
import { useConfirm } from 'material-ui-confirm';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';
import Details from './Details';
import { ExecutionAnalytics } from './charts';
import { computeExecutionOverview } from './statsUtils';

const getStatusChip = (execution, overview) => {
  const finished = parseInt(execution.finished, 10);
  if (finished === 0) {
    return <Chip size="small" color="info" label="Running" />;
  }
  if (finished === -1) {
    return <Chip size="small" color="error" label="Execution Error" />;
  }
  if (overview.failureCount > 0 || execution.error) {
    return (
      <Chip
        size="small"
        color="warning"
        icon={<Icon icon={alertCircleFill} width={16} height={16} />}
        label={`Completed (${overview.failureCount} failed)`}
      />
    );
  }
  return <Chip size="small" color="success" label="Completed" />;
};

const ExecutionCard = ({ execution, benchmark, expanded, onToggleExpand, onDownload, onRemove }) => {
  const overview = useMemo(() => computeExecutionOverview(execution), [execution]);
  const timestamp = execution.started_at || execution.date;

  return (
    <Card sx={{ mb: 2 }}>
      <CardContent sx={{ pb: expanded ? 2 : '16px !important' }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'flex-start', md: 'center' }}
          justifyContent="space-between"
          spacing={1.5}
        >
          <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
            <Typography variant="h6">Execution #{execution.id}</Typography>
            {getStatusChip(execution, overview)}
            {timestamp && (
              <Typography variant="body2" color="text.secondary">
                {moment(timestamp).format('YYYY-MM-DD HH:mm:ss')}
              </Typography>
            )}
            {overview.durationSec !== null && (
              <Chip size="small" variant="outlined" label={`Duration: ${overview.durationSec.toFixed(1)}s`} />
            )}
          </Stack>

          <Stack direction="row" alignItems="center" spacing={0.5} flexWrap="wrap">
            <Tooltip title="Download CSV">
              <IconButton size="small" onClick={() => onDownload(execution.id, 'csv')}>
                <Icon icon={tableIcon} width={20} height={20} />
              </IconButton>
            </Tooltip>

            <Tooltip title="Download JSON">
              <IconButton size="small" onClick={() => onDownload(execution.id, 'json')}>
                <Icon icon={fileArrowDown} width={20} height={20} />
              </IconButton>
            </Tooltip>

            <Tooltip title="Remove execution">
              <IconButton size="small" color="error" onClick={() => onRemove(execution.id)}>
                <Icon icon={trash2Outline} width={20} height={20} />
              </IconButton>
            </Tooltip>

            <Button
              size="small"
              variant={expanded ? 'contained' : 'outlined'}
              endIcon={
                <Icon
                  icon={chevronCompactDown}
                  width={18}
                  height={18}
                  style={{
                    transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s'
                  }}
                />
              }
              onClick={() => onToggleExpand(execution.id)}
            >
              {expanded ? 'Hide Analytics' : 'Analytics & Details'}
            </Button>
          </Stack>
        </Stack>

        <Grid container spacing={1.5} mt={1.5}>
          <Grid item xs={6} sm={4} md={2}>
            <Typography variant="caption" color="text.secondary" display="block">
              Requests
            </Typography>
            <Typography variant="subtitle2">
              {overview.totalRequests} ({overview.repetitionsCount} rep)
            </Typography>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Typography variant="caption" color="text.secondary" display="block">
              Success Rate
            </Typography>
            <Typography
              variant="subtitle2"
              color={overview.failureCount > 0 ? 'warning.main' : 'success.main'}
            >
              {overview.totalRequests > 0 ? `${overview.successRate.toFixed(1)}%` : '-'}
            </Typography>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Typography variant="caption" color="text.secondary" display="block">
              Mean Latency
            </Typography>
            <Typography variant="subtitle2">
              {overview.count > 0 ? `${overview.mean.toFixed(2)} ms` : '-'}
            </Typography>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Typography variant="caption" color="text.secondary" display="block">
              Median (P50)
            </Typography>
            <Typography variant="subtitle2">
              {overview.count > 0 ? `${overview.median.toFixed(2)} ms` : '-'}
            </Typography>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Typography variant="caption" color="text.secondary" display="block">
              P95 Latency
            </Typography>
            <Typography variant="subtitle2">
              {overview.count > 0 ? `${overview.p95.toFixed(2)} ms` : '-'}
            </Typography>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Typography variant="caption" color="text.secondary" display="block">
              Warmup
            </Typography>
            <Typography variant="subtitle2">
              {overview.warmupMs !== null && !Number.isNaN(overview.warmupMs)
                ? `${overview.warmupMs.toFixed(0)} ms`
                : '-'}
            </Typography>
          </Grid>
        </Grid>

        <Collapse in={expanded} unmountOnExit>
          <Divider sx={{ my: 2 }} />
          <ExecutionAnalytics execution={execution} />
          <Details execution={execution} benchmark={benchmark} />
        </Collapse>
      </CardContent>
    </Card>
  );
};

const BenchmarkExecutions = (props) => {
  const { id } = useParams();
  const [executions, setExecutions] = useState([]);
  const [expandedMap, setExpandedMap] = useState({});
  const [loading, setLoading] = useState(true);
  const confirm = useConfirm();
  const [control, setControl] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [total, setTotal] = useState(0);
  const [benchmark, setBenchmark] = useState(null);

  const toggleExpand = (idExecution) => {
    setExpandedMap((prev) => ({ ...prev, [idExecution]: !prev[idExecution] }));
  };

  const handleChangePage = (_, newPage) => {
    setPage(newPage);
    setControl((prev) => !prev);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
    setControl((prev) => !prev);
  };

  const getData = () => {
    setLoading(true);
    const params = { page, size: rowsPerPage };
    api
      .get(`benchmark/${id}`)
      .then((res) => {
        const bm = res.data;
        api
          .list(`benchmarkExecution?id_benchmark=${bm.id}`, 'backend', params)
          .then((execs) => {
            const list = execs.data.data || [];
            list.forEach((execution) => {
              if (execution && execution.results && execution.results.summary) {
                execution.repetitionErrors = {};
                execution.concurrenceErrors = {};
                Object.keys(execution.results.summary).forEach((repetition) => {
                  execution.concurrenceErrors[repetition] = {};
                  Object.keys(execution.results.summary[repetition].concurrences || {}).forEach(
                    (concurrence) => {
                      if (execution.results.summary[repetition].concurrences[concurrence].avg === 0) {
                        execution.repetitionErrors[repetition] = true;
                        execution.concurrenceErrors[repetition][concurrence] = true;
                        execution.error = true;
                      }
                    }
                  );
                  if (execution.results.raw && execution.results.raw[repetition]) {
                    Object.keys(execution.results.raw[repetition]).forEach((concurrence) => {
                      const group = execution.results.raw[repetition][concurrence];
                      const rows = Array.isArray(group) ? group : Object.values(group || {});
                      rows.forEach((row) => {
                        if (String(row?.success) === 'false') {
                          execution.repetitionErrors[repetition] = true;
                          execution.concurrenceErrors[repetition][concurrence] = true;
                          execution.error = true;
                        }
                      });
                    });
                  }
                });
              }
            });

            setTotal(execs.data.total || 0);
            setExecutions(list);
            if (list.length > 0 && Object.keys(expandedMap).length === 0) {
              const firstWithData = list.find((ex) => ex?.results?.raw);
              if (firstWithData) {
                setExpandedMap({ [firstWithData.id]: true });
              }
            }
          })
          .catch((e) => {
            props.showMessageError(`Request failed ${e}`);
          })
          .finally(() => setLoading(false));

        api
          .get(`provider/${bm.id_provider}`)
          .then((provRes) => {
            const provider = provRes.data;
            api
              .get(`usecase/${bm.id_usecase}`)
              .then((ucRes) => {
                setBenchmark({ ...bm, provider, usecase: ucRes.data });
              })
              .catch((e) => props.showMessageError(`Request failed ${e}`));
          })
          .catch((e) => props.showMessageError(`Request failed ${e}`));
      })
      .catch((e) => {
        setLoading(false);
        props.showMessageError(`Request failed ${e}`);
      });
  };

  useEffect(() => {
    getData();
  }, [control]);

  const remove = (idExecution) => {
    confirm({ description: 'Confirm removal of this item?' })
      .then(() => {
        api.remove(`benchmarkExecution/${idExecution}`).then((res) => {
          if (res) {
            props.showMessageWarning('The Execution was removed!');
            getData();
          } else {
            props.showMessageError('Failed to remove this execution. There are dependencies.');
          }
        });
      })
      .catch(() => {});
  };

  const downloadFile = (idExecution, type, subtype = 'detailed') => {
    api
      .get(`benchmarkExecution/${idExecution}/downloadFile/${type}?subtype=${subtype}`)
      .then(async (res) => {
        if (res && res.data) {
          const backendOrigin = new URL(api.urls.backend, window.location.origin).origin;
          const fileUrl = res.data.startsWith('http') ? res.data : `${backendOrigin}${res.data}`;
          const basicAuth = localStorage.getItem('orama_basic_auth');
          const fileRes = await axios.get(fileUrl, {
            responseType: 'blob',
            headers: basicAuth ? { Authorization: `Basic ${basicAuth}` } : {}
          });
          const blobUrl = URL.createObjectURL(fileRes.data);
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = `execution-${idExecution}.${type}`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(blobUrl);
        }
      })
      .catch((e) => {
        props.showMessageError(`Failed to download ${type.toUpperCase()}: ${e}`);
      });
  };

  return (
    <Page title="Benchmark Executions | Orama Framework">
      <Container maxWidth="xl">
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3}>
          <PageTitle
            section="benchmarks"
            info={{
              title: 'Benchmark Executions',
              purpose:
                'This page lists all recorded runs of a Benchmark, allowing you to inspect execution metadata, visualize statistical charts (mean, median, confidence intervals, standard deviation, failures, warmup), and download results.',
              operations: [
                { name: 'Analytics Charts', description: 'Expand Analytics Details on an execution card to explore interactive charts and toggle confidence intervals or standard deviation.' },
                { name: 'Download CSV / Charts', description: 'Export raw execution metrics as CSV or download charts for reports.' },
                { name: 'Delete Execution', description: 'Remove an individual execution record when it is no longer needed.' }
              ],
              tip: 'You can also compare executions from two different Benchmarks using the checkboxes and Compare button on the Benchmarks listing page.'
            }}
          >
            Benchmark Executions ({total})
          </PageTitle>
        </Stack>

        {benchmark && (
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Grid container spacing={2}>
                <Grid item xs={6} sm={3} md={1.5}>
                  <Typography variant="overline" color="text.secondary">
                    Id
                  </Typography>
                  <Typography variant="body2">{benchmark.id}</Typography>
                </Grid>
                <Grid item xs={6} sm={3} md={2.5}>
                  <Typography variant="overline" color="text.secondary">
                    Benchmark
                  </Typography>
                  <Typography variant="body2">{benchmark.name}</Typography>
                </Grid>
                <Grid item xs={6} sm={3} md={2}>
                  <Typography variant="overline" color="text.secondary">
                    Provider
                  </Typography>
                  <Typography variant="body2">{benchmark.provider?.acronym}</Typography>
                </Grid>
                <Grid item xs={6} sm={3} md={2}>
                  <Typography variant="overline" color="text.secondary">
                    Use Case
                  </Typography>
                  <Typography variant="body2">{benchmark.usecase?.acronym}</Typography>
                </Grid>
                <Grid item xs={6} sm={3} md={2}>
                  <Typography variant="overline" color="text.secondary">
                    Concurrences
                  </Typography>
                  <Typography variant="body2">
                    {benchmark.concurrences?.list ? benchmark.concurrences.list.join(', ') : '-'}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3} md={2}>
                  <Typography variant="overline" color="text.secondary">
                    Repetitions
                  </Typography>
                  <Typography variant="body2">{benchmark.repetitions}</Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        )}

        {loading && executions.length === 0 && (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        )}

        {benchmark && parseInt(benchmark.execution_running, 10) > 0 && (
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Stack direction="row" alignItems="center" justifyContent="center" spacing={2}>
                <CircularProgress size={24} />
                <Typography variant="subtitle1">Execution in progress</Typography>
              </Stack>
            </CardContent>
          </Card>
        )}

        {!loading && executions.length === 0 && (
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="subtitle1" align="center" color="text.secondary" py={3}>
                No executions were found.
              </Typography>
            </CardContent>
          </Card>
        )}

        {executions.map((execution) => (
          <ExecutionCard
            key={execution.id}
            execution={execution}
            benchmark={benchmark}
            expanded={Boolean(expandedMap[execution.id])}
            onToggleExpand={toggleExpand}
            onDownload={downloadFile}
            onRemove={remove}
          />
        ))}

        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={total}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />

        <Box mt={3}>
          <Button
            variant="contained"
            component={RouterLink}
            to="/dashboard/benchmarks"
            color="primary"
            startIcon={<Icon icon={arrowBackOutline} />}
          >
            Back
          </Button>
        </Box>
      </Container>
    </Page>
  );
};

export default withSnackbar(BenchmarkExecutions);
