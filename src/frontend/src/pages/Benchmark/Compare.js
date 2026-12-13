import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams, Link as RouterLink } from 'react-router-dom';
import moment from 'moment';
import { Icon } from '@iconify/react';
import arrowBackOutline from '@iconify/icons-eva/arrow-back-outline';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  FormControl,
  Grid,
  InputLabel,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
  Typography
} from '@mui/material';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';
import CompareAnalytics from './CompareAnalytics';
import { computeExecutionOverview } from '../BenchmarkExecutions/statsUtils';

const BenchmarksCompare = (props) => {
  const { ids } = useParams();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [benchmarks, setBenchmarks] = useState([]);
  const [executionsByBm, setExecutionsByBm] = useState({});
  const [selectedExecIdsByBm, setSelectedExecIdsByBm] = useState({});

  useEffect(() => {
    const bmIds = (ids || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!bmIds.length) {
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all(
      bmIds.map(async (bmId) => {
        const [bmRes, execRes] = await Promise.all([
          api.get(`benchmark/${bmId}`),
          api.list(`benchmarkExecution?id_benchmark=${bmId}`, 'backend', { size: 100 })
        ]);
        const validExecs = (execRes?.data?.data || [])
          .filter((ex) => ex?.results?.raw && Object.keys(ex.results.raw).length > 0)
          .sort((a, b) => Number(b.id) - Number(a.id));
        return { benchmark: bmRes.data, executions: validExecs };
      })
    )
      .then((results) => {
        const preselectedParam = (searchParams.get('executions') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const preselectedSet = new Set(preselectedParam);

        const bmList = [];
        const execMap = {};
        const defaultSelected = {};
        results.forEach(({ benchmark, executions }) => {
          if (benchmark && benchmark.id !== undefined) {
            bmList.push(benchmark);
            execMap[benchmark.id] = executions;
            const matched =
              preselectedSet.size > 0
                ? executions
                    .filter((ex) => preselectedSet.has(String(ex.id)))
                    .map((ex) => String(ex.id))
                : [];
            defaultSelected[benchmark.id] =
              matched.length > 0
                ? matched
                : executions.length > 0
                  ? [String(executions[0].id)]
                  : [];
          }
        });
        setBenchmarks(bmList);
        setExecutionsByBm(execMap);
        setSelectedExecIdsByBm(defaultSelected);
      })
      .catch((e) => {
        props.showMessageError(`Failed to load comparison data: ${e}`);
      })
      .finally(() => setLoading(false));
  }, [ids]);

  const handleSelectExecutions = (bmId, event) => {
    const raw = event.target.value;
    const val = typeof raw === 'string' ? raw.split(',') : raw;
    setSelectedExecIdsByBm((prev) => ({ ...prev, [bmId]: val }));
  };

  const selectedItems = useMemo(() => {
    const items = [];
    benchmarks.forEach((bm) => {
      const execs = executionsByBm[bm.id] || [];
      const selectedIds = selectedExecIdsByBm[bm.id] || [];
      selectedIds.forEach((execId) => {
        const execution = execs.find((ex) => String(ex.id) === String(execId));
        if (execution) {
          items.push({ benchmark: bm, execution });
        }
      });
    });
    return items;
  }, [benchmarks, executionsByBm, selectedExecIdsByBm]);

  return (
    <Page title="Benchmark Comparison | Orama Framework">
      <Container maxWidth="xl">
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={4}>
          <PageTitle section="benchmarks">Benchmark Comparison</PageTitle>
        </Stack>

        {loading ? (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        ) : (
          <Stack spacing={3}>
            <Card>
              <CardContent>
                <Typography variant="subtitle1" mb={2}>
                  Select Executions to Compare ({selectedItems.length} selected)
                </Typography>
                <Grid container spacing={2}>
                  {benchmarks.map((bm) => {
                    const execs = executionsByBm[bm.id] || [];
                    const selectedIds = selectedExecIdsByBm[bm.id] || [];
                    return (
                      <Grid item xs={12} md={6} key={bm.id}>
                        <Card variant="outlined">
                          <CardContent>
                            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5} flexWrap="wrap" gap={1}>
                              <Typography variant="subtitle2">{bm.name}</Typography>
                              <Stack direction="row" spacing={1}>
                                {bm.provider_acronym && (
                                  <Chip size="small" variant="outlined" label={bm.provider_acronym} />
                                )}
                                {bm.usecase_acronym && (
                                  <Chip size="small" variant="outlined" label={bm.usecase_acronym} />
                                )}
                              </Stack>
                            </Stack>

                            {execs.length === 0 ? (
                              <Alert severity="warning">
                                No completed executions with data available for this benchmark.
                              </Alert>
                            ) : (
                              <FormControl fullWidth size="small">
                                <InputLabel id={`compare-exec-label-${bm.id}`}>Executions</InputLabel>
                                <Select
                                  labelId={`compare-exec-label-${bm.id}`}
                                  multiple
                                  value={selectedIds}
                                  onChange={(e) => handleSelectExecutions(bm.id, e)}
                                  input={<OutlinedInput label="Executions" />}
                                  MenuProps={{
                                    PaperProps: { sx: { maxHeight: 320 } }
                                  }}
                                  renderValue={(sel) =>
                                    sel.length === 0
                                      ? 'None selected'
                                      : sel.map((eid) => `#${eid}`).join(', ')
                                  }
                                >
                                  {execs.map((ex) => {
                                    const eid = String(ex.id);
                                    const ov = computeExecutionOverview(ex);
                                    const ts = ex.started_at || ex.date;
                                    return (
                                      <MenuItem key={eid} value={eid}>
                                        <Checkbox checked={selectedIds.includes(eid)} size="small" />
                                        <ListItemText
                                          primary={`Execution #${eid} — ${
                                            ts ? moment(ts).format('YYYY-MM-DD HH:mm') : 'N/A'
                                          }`}
                                          secondary={`Requests: ${ov.totalRequests} | Mean: ${ov.mean.toFixed(
                                            2
                                          )} ms | Success: ${ov.successRate.toFixed(1)}%`}
                                        />
                                      </MenuItem>
                                    );
                                  })}
                                </Select>
                              </FormControl>
                            )}
                          </CardContent>
                        </Card>
                      </Grid>
                    );
                  })}
                </Grid>
              </CardContent>
            </Card>

            <CompareAnalytics items={selectedItems} />
          </Stack>
        )}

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

export default withSnackbar(BenchmarksCompare);
