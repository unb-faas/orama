import * as Yup from 'yup';
import { useState, useEffect, useMemo } from 'react';
import { Icon } from '@iconify/react';
import { useFormik, Form, FormikProvider } from 'formik';
import arrowBackOutline from '@iconify/icons-eva/arrow-back-outline';
import checkmarkFill from '@iconify/icons-eva/checkmark-fill';
import searchFill from '@iconify/icons-eva/search-fill';
import { useNavigate, useParams, Link as RouterLink } from 'react-router-dom';
import moment from 'moment';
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
  FormControlLabel,
  Grid,
  InputAdornment,
  InputLabel,
  MenuItem,
  OutlinedInput,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography
} from '@mui/material';
import { LoadingButton } from '@mui/lab';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';

const getConcurrenceLevels = (execution) => {
  const raw = execution?.results?.raw;
  if (!raw || typeof raw !== 'object') return [];
  const firstRep = raw[1] || Object.values(raw)[0];
  if (!firstRep || typeof firstRep !== 'object') return [];
  return Object.keys(firstRep).sort((a, b) => Number(a) - Number(b));
};

const FactorialDesignForm = (props) => {
  const navigate = useNavigate();
  const { id } = useParams();
  const operation = id ? 'Update' : 'Create';

  const [data, setData] = useState({
    id: null,
    name: ''
  });
  const [benchmarks, setBenchmarks] = useState([]);
  const [executionsByBenchmark, setExecutionsByBenchmark] = useState({});
  const [executionsById, setExecutionsById] = useState({});
  const [loading, setLoading] = useState(true);

  const [state, setState] = useState({});
  const [stateExecutions, setStateExecutions] = useState({});
  const [stateExecutionsLower, setStateExecutionsLower] = useState({});
  const [stateExecutionsUpper, setStateExecutionsUpper] = useState({});

  const [searchQuery, setSearchQuery] = useState('');
  const [onlyWithExecutions, setOnlyWithExecutions] = useState(true);
  const [onlySelected, setOnlySelected] = useState(false);
  const [nameManuallyEdited, setNameManuallyEdited] = useState(Boolean(id));

  useEffect(() => {
    setLoading(true);
    const reqs = [
      api.list('benchmark', 'backend', { size: 500 }),
      api.list('benchmarkExecution?removeResults=true', 'backend', { size: 500 })
    ];
    if (id) {
      reqs.push(api.get(`factorialDesign/${id}`));
    }

    Promise.all(reqs)
      .then(([bmRes, execRes, designRes]) => {
        const bmList = bmRes?.data?.data || [];
        setBenchmarks(bmList);

        const execRows = execRes?.data?.data || [];
        const byBm = {};
        const byId = {};
        execRows.forEach((row) => {
          const levels = getConcurrenceLevels(row);
          if (levels.length === 0) return;
          if (!byBm[row.id_benchmark]) byBm[row.id_benchmark] = [];
          byBm[row.id_benchmark].push(row);
          byId[row.id] = row;
        });
        Object.keys(byBm).forEach((bmId) => {
          byBm[bmId].sort((a, b) => Number(b.id) - Number(a.id));
        });
        setExecutionsByBenchmark(byBm);
        setExecutionsById(byId);

        if (designRes?.data) {
          setData({
            id: designRes.data.id,
            name: designRes.data.name || ''
          });
          setState(designRes.data.benchmarks?.list || {});
          setStateExecutions(designRes.data.benchmarks?.executions || {});
          setStateExecutionsLower(designRes.data.benchmarks?.executionsLower || {});
          setStateExecutionsUpper(designRes.data.benchmarks?.executionsUpper || {});
        }
      })
      .catch((e) => {
        props.showMessageError(`Failed to load data: ${e}`);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleToggleBenchmark = (bmId, checked) => {
    if (checked && !state[bmId] && selectedBenchmarkIds.length >= 2) {
      props.showMessageWarning('Exactly 2 benchmarks are required. Uncheck one before selecting another.');
      return;
    }
    setState((prev) => ({ ...prev, [bmId]: checked }));
    if (checked && !stateExecutions[bmId]) {
      const available = executionsByBenchmark[bmId] || [];
      if (available.length > 0) {
        const defaultExec = available[0];
        const levels = getConcurrenceLevels(defaultExec);
        setStateExecutions((prev) => ({ ...prev, [bmId]: defaultExec.id }));
        if (levels.length > 0) {
          setStateExecutionsLower((prev) => ({ ...prev, [bmId]: levels[0] }));
          setStateExecutionsUpper((prev) => ({ ...prev, [bmId]: levels[levels.length - 1] }));
        }
      }
    }
  };

  const handleChangeExecution = (bmId, execId) => {
    setStateExecutions((prev) => ({ ...prev, [bmId]: execId }));
    const levels = getConcurrenceLevels(executionsById[execId]);
    if (levels.length > 0) {
      setStateExecutionsLower((prev) => ({ ...prev, [bmId]: levels[0] }));
      setStateExecutionsUpper((prev) => ({ ...prev, [bmId]: levels[levels.length - 1] }));
    }
  };

  const selectedBenchmarkIds = useMemo(
    () => Object.keys(state).filter((bmId) => Boolean(state[bmId])),
    [state]
  );

  const filteredBenchmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return benchmarks
      .filter((bm) => {
        const execCount = (executionsByBenchmark[bm.id] || []).length;
        const isSelected = Boolean(state[bm.id]);
        if (onlyWithExecutions && execCount === 0 && !isSelected) return false;
        if (onlySelected && !isSelected) return false;
        if (!q) return true;
        return (
          (bm.name || '').toLowerCase().includes(q) ||
          (bm.provider_acronym || '').toLowerCase().includes(q) ||
          (bm.usecase_acronym || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aSel = state[a.id] ? 1 : 0;
        const bSel = state[b.id] ? 1 : 0;
        if (aSel !== bSel) return bSel - aSel;
        const aExec = (executionsByBenchmark[a.id] || []).length;
        const bExec = (executionsByBenchmark[b.id] || []).length;
        if ((aExec > 0) !== (bExec > 0)) return bExec > 0 ? 1 : -1;
        return (a.name || '').localeCompare(b.name || '');
      });
  }, [benchmarks, executionsByBenchmark, state, searchQuery, onlyWithExecutions, onlySelected]);

  const RegisterSchema = Yup.object().shape({
    name: Yup.string().required('Name required').max(60, 'Too Long!')
  });

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: data,
    validationSchema: RegisterSchema,
    onSubmit: (formValues, { setSubmitting }) => {
      if (selectedBenchmarkIds.length !== 2) {
        props.showMessageError('Select exactly 2 benchmarks to create a Factorial Design.');
        setSubmitting(false);
        return;
      }

      const missingConfig = selectedBenchmarkIds.find(
        (bmId) =>
          !stateExecutions[bmId] ||
          stateExecutionsLower[bmId] === undefined ||
          stateExecutionsLower[bmId] === '' ||
          stateExecutionsUpper[bmId] === undefined ||
          stateExecutionsUpper[bmId] === ''
      );

      if (missingConfig) {
        const bmName = benchmarks.find((b) => String(b.id) === String(missingConfig))?.name || missingConfig;
        props.showMessageError(
          `Benchmark "${bmName}" must have an Execution, Lower level, and Upper level selected.`
        );
        setSubmitting(false);
        return;
      }

      const cleanList = {};
      const cleanExecutions = {};
      const cleanLower = {};
      const cleanUpper = {};
      selectedBenchmarkIds.forEach((bmId) => {
        cleanList[bmId] = true;
        cleanExecutions[bmId] = stateExecutions[bmId];
        cleanLower[bmId] = stateExecutionsLower[bmId];
        cleanUpper[bmId] = stateExecutionsUpper[bmId];
      });

      const payload = {
        name: formValues.name,
        benchmarks: {
          list: cleanList,
          executions: cleanExecutions,
          executionsLower: cleanLower,
          executionsUpper: cleanUpper
        }
      };

      const request = formValues.id
        ? api.put(`factorialDesign/${formValues.id}`, payload)
        : api.post('factorialDesign', payload);

      request
        .then(() => {
          props.showMessageSuccess(
            formValues.id ? 'Factorial Design updated!' : 'Factorial Design created!'
          );
          navigate('/dashboard/factorialDesigns', { replace: Boolean(formValues.id) });
        })
        .catch((err) => {
          props.showMessageError(`Error: ${err}`);
          setSubmitting(false);
        });
    }
  });

  const { errors, touched, handleSubmit, isSubmitting, getFieldProps, setFieldValue } = formik;

  useEffect(() => {
    if (nameManuallyEdited) return;
    const selectedNames = selectedBenchmarkIds
      .map((bmId) => benchmarks.find((b) => String(b.id) === String(bmId))?.name)
      .filter(Boolean);
    const joined = selectedNames.join(' vs. ');
    const autoName = joined.length > 60 ? `${joined.slice(0, 57)}...` : joined;
    setFieldValue('name', autoName, false);
  }, [selectedBenchmarkIds, benchmarks, nameManuallyEdited, setFieldValue]);

  return (
    <Page title="Form Factorial Design | Orama Framework">
      <Container maxWidth="xl">
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={4}>
          <PageTitle section="factorialDesigns">{operation} Factorial Design</PageTitle>
        </Stack>

        <Card>
          <CardContent>
            <FormikProvider value={formik}>
              <Form autoComplete="off" noValidate onSubmit={handleSubmit}>
                <Stack spacing={3}>
                  <TextField
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                    autoComplete="name"
                    type="text"
                    label="Design Name"
                    placeholder="e.g., AWS vs GCP Concurrence Study"
                    {...getFieldProps('name')}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNameManuallyEdited(val.trim() !== '');
                      formik.handleChange(e);
                    }}
                    error={Boolean(touched.name && errors.name)}
                    helperText={touched.name && errors.name}
                  />

                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Stack
                      direction={{ xs: 'column', md: 'row' }}
                      alignItems={{ xs: 'flex-start', md: 'center' }}
                      justifyContent="space-between"
                      spacing={2}
                      mb={2}
                    >
                      <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
                        <Typography variant="subtitle1">Benchmarks &amp; Factor Levels</Typography>
                        <Chip
                          size="small"
                          color={selectedBenchmarkIds.length === 2 ? 'success' : 'warning'}
                          label={`${selectedBenchmarkIds.length} / 2 selected`}
                        />
                      </Stack>

                      <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                        <OutlinedInput
                          size="small"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search benchmark, provider..."
                          startAdornment={
                            <InputAdornment position="start">
                              <Icon icon={searchFill} width={18} height={18} />
                            </InputAdornment>
                          }
                          sx={{ minWidth: 240 }}
                        />
                        <FormControlLabel
                          control={
                            <Switch
                              size="small"
                              checked={onlyWithExecutions}
                              onChange={(e) => setOnlyWithExecutions(e.target.checked)}
                            />
                          }
                          label={<Typography variant="body2">With executions only</Typography>}
                        />
                        <FormControlLabel
                          control={
                            <Switch
                              size="small"
                              checked={onlySelected}
                              onChange={(e) => setOnlySelected(e.target.checked)}
                            />
                          }
                          label={<Typography variant="body2">Selected only</Typography>}
                        />
                      </Stack>
                    </Stack>

                    {loading ? (
                      <Box display="flex" justifyContent="center" py={4}>
                        <CircularProgress />
                      </Box>
                    ) : filteredBenchmarks.length === 0 ? (
                      <Alert severity="info">
                        No benchmarks match the current filters. Try disabling &ldquo;With executions only&rdquo; or clearing the search.
                      </Alert>
                    ) : (
                      <Stack spacing={1.5}>
                        {filteredBenchmarks.map((benchmark) => {
                          const isSelected = Boolean(state[benchmark.id]);
                          const availableExecs = executionsByBenchmark[benchmark.id] || [];
                          const selectedExecId = stateExecutions[benchmark.id] ?? '';
                          const selectedExec = executionsById[selectedExecId];
                          const levelOptions = getConcurrenceLevels(selectedExec);

                          return (
                            <Paper
                              key={benchmark.id}
                              variant="outlined"
                              sx={{
                                p: 2,
                                borderColor: isSelected ? 'primary.main' : 'divider',
                                bgcolor: isSelected ? 'action.hover' : 'background.paper'
                              }}
                            >
                              <Grid container spacing={2} alignItems="center">
                                <Grid item xs={12} md={4}>
                                  <Stack spacing={0.5}>
                                    <FormControlLabel
                                      control={
                                        <Switch
                                          checked={isSelected}
                                          disabled={availableExecs.length === 0 && !isSelected}
                                          onChange={(e) =>
                                            handleToggleBenchmark(benchmark.id, e.target.checked)
                                          }
                                        />
                                      }
                                      label={
                                        <Typography variant="subtitle2">{benchmark.name}</Typography>
                                      }
                                    />
                                    <Stack direction="row" spacing={1} pl={5} flexWrap="wrap">
                                      {benchmark.provider_acronym && (
                                        <Chip size="small" variant="outlined" label={benchmark.provider_acronym} />
                                      )}
                                      {benchmark.usecase_acronym && (
                                        <Chip size="small" variant="outlined" label={benchmark.usecase_acronym} />
                                      )}
                                      <Chip
                                        size="small"
                                        color={availableExecs.length > 0 ? 'success' : 'default'}
                                        variant="outlined"
                                        label={`${availableExecs.length} ${
                                          availableExecs.length === 1 ? 'execution' : 'executions'
                                        }`}
                                      />
                                    </Stack>
                                  </Stack>
                                </Grid>

                                <Grid item xs={12} md={4}>
                                  <FormControl fullWidth size="small" disabled={!isSelected || availableExecs.length === 0}>
                                    <InputLabel id={`exec-label-${benchmark.id}`}>Execution</InputLabel>
                                    <Select
                                      labelId={`exec-label-${benchmark.id}`}
                                      label="Execution"
                                      value={selectedExecId}
                                      onChange={(e) => handleChangeExecution(benchmark.id, e.target.value)}
                                    >
                                      {availableExecs.map((execution) => {
                                        const ts = execution.started_at || execution.date;
                                        const levels = getConcurrenceLevels(execution);
                                        const reps = execution.results?.raw
                                          ? Object.keys(execution.results.raw).length
                                          : 0;
                                        return (
                                          <MenuItem key={execution.id} value={execution.id}>
                                            #{execution.id} — {ts ? moment(ts).format('YYYY-MM-DD HH:mm') : 'N/A'} (R:{' '}
                                            {reps} / C: {levels.join(', ')})
                                          </MenuItem>
                                        );
                                      })}
                                    </Select>
                                  </FormControl>
                                </Grid>

                                <Grid item xs={6} md={2}>
                                  <FormControl fullWidth size="small" disabled={!isSelected || !selectedExecId}>
                                    <InputLabel id={`lower-label-${benchmark.id}`}>Lower Level</InputLabel>
                                    <Select
                                      labelId={`lower-label-${benchmark.id}`}
                                      label="Lower Level"
                                      value={stateExecutionsLower[benchmark.id] ?? ''}
                                      onChange={(e) =>
                                        setStateExecutionsLower((prev) => ({
                                          ...prev,
                                          [benchmark.id]: e.target.value
                                        }))
                                      }
                                    >
                                      {levelOptions.map((option) => (
                                        <MenuItem key={option} value={option}>
                                          {option}
                                        </MenuItem>
                                      ))}
                                    </Select>
                                  </FormControl>
                                </Grid>

                                <Grid item xs={6} md={2}>
                                  <FormControl fullWidth size="small" disabled={!isSelected || !selectedExecId}>
                                    <InputLabel id={`upper-label-${benchmark.id}`}>Upper Level</InputLabel>
                                    <Select
                                      labelId={`upper-label-${benchmark.id}`}
                                      label="Upper Level"
                                      value={stateExecutionsUpper[benchmark.id] ?? ''}
                                      onChange={(e) =>
                                        setStateExecutionsUpper((prev) => ({
                                          ...prev,
                                          [benchmark.id]: e.target.value
                                        }))
                                      }
                                    >
                                      {levelOptions.map((option) => (
                                        <MenuItem key={option} value={option}>
                                          {option}
                                        </MenuItem>
                                      ))}
                                    </Select>
                                  </FormControl>
                                </Grid>
                              </Grid>
                            </Paper>
                          );
                        })}
                      </Stack>
                    )}
                  </Paper>

                  <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <LoadingButton
                      size="large"
                      type="submit"
                      variant="contained"
                      disabled={selectedBenchmarkIds.length !== 2}
                      loading={isSubmitting}
                      startIcon={<Icon icon={checkmarkFill} />}
                      sx={{ minWidth: 160 }}
                    >
                      Save
                    </LoadingButton>
                  </Box>
                </Stack>
              </Form>
            </FormikProvider>
          </CardContent>
        </Card>

        <Box mt={3}>
          <Button
            variant="contained"
            component={RouterLink}
            to="/dashboard/factorialDesigns"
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

export default withSnackbar(FactorialDesignForm);
