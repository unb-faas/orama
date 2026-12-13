import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link as RouterLink } from 'react-router-dom';
import { Icon } from '@iconify/react';
import plusFill from '@iconify/icons-eva/plus-fill';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import arrowUpwardFill from '@iconify/icons-eva/arrow-upward-fill';
import arrowDownwardFill from '@iconify/icons-eva/arrow-downward-fill';
import arrowBackOutline from '@iconify/icons-eva/arrow-back-outline';
import closeOutline from '@iconify/icons-eva/close-outline';
import checkmarkFill from '@iconify/icons-eva/checkmark-fill';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import expandMoreIcon from '@iconify/icons-eva/arrow-ios-downward-fill';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import JsonParametersEditor from '../../components/JsonParametersEditor';
import { api } from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';
import {
  computeExperimentEstimate,
  computeItemEstimate,
  formatUsd
} from '../../utils/experimentEstimates';

const ExperimentForm = (props) => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [reprovisionBetweenReps, setReprovisionBetweenReps] = useState(false);
  const [defaultOverrides, setDefaultOverrides] = useState({});
  const [defaultParametersText, setDefaultParametersText] = useState('');
  const [items, setItems] = useState([]);
  const [allBenchmarks, setAllBenchmarks] = useState([]);
  const [providersCostsMap, setProvidersCostsMap] = useState({});
  const [assumedDurationMs, setAssumedDurationMs] = useState(1000);
  const [selectedBenchmarkToAdd, setSelectedBenchmarkToAdd] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api.list('benchmark', 'backend', { size: 500 }),
      api.list('provider', 'backend', { size: 100 })
    ])
      .then(([bmRes, provRes]) => {
        setAllBenchmarks(bmRes?.data?.data || []);
        const map = {};
        (provRes?.data?.data || []).forEach((p) => {
          if (p.acronym) map[String(p.acronym).toLowerCase()] = p.costs || {};
        });
        setProvidersCostsMap(map);
      })
      .catch((e) => {
        props.showMessageError(`Failed to load benchmarks: ${e}`);
      });
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`experiment/${id}`)
      .then((res) => {
        const exp = res?.data;
        if (!exp || !exp.id) return;
        setName(exp.name || '');
        setDescription(exp.description || '');
        setReprovisionBetweenReps(Number(exp.reprovision_between_repetitions) === 1);
        const defOv = exp.default_overrides || {};
        setDefaultOverrides({
          ...defOv,
          concurrences: Array.isArray(defOv.concurrences?.list)
            ? defOv.concurrences.list.join(', ')
            : defOv.concurrences || ''
        });
        setDefaultParametersText(
          defOv.parameters !== undefined ? JSON.stringify(defOv.parameters, null, 2) : ''
        );
        setItems(
          (exp.items || []).map((it) => ({
            id_benchmark: it.id_benchmark,
            benchmark_name: it.benchmark_name,
            provider_acronym: it.provider_acronym,
            usecase_acronym: it.usecase_acronym,
            usecase_parameters: it.usecase_parameters || {},
            provider_costs: it.provider_costs || null,
            defaults: {
              repetitions: it.benchmark_repetitions,
              concurrences: it.benchmark_concurrences?.list || [],
              activation_url: it.benchmark_activation_url,
              warm_up: it.benchmark_warm_up,
              seconds_between_concurrences: it.benchmark_seconds_between_concurrences,
              seconds_between_concurrences_majored_by_concurrence:
                it.benchmark_seconds_between_concurrences_majored_by_concurrence,
              seconds_between_repetitions: it.benchmark_seconds_between_repetitions,
              timeout: it.benchmark_timeout,
              parameters: it.benchmark_parameters || {}
            },
            overrides: it.overrides || {},
            parametersText:
              it.overrides?.parameters !== undefined
                ? JSON.stringify(it.overrides.parameters, null, 2)
                : ''
          }))
        );
      })
      .catch((e) => {
        props.showMessageError(`Failed to load experiment: ${e}`);
      });
  }, [id, isEdit]);

  const handleAddBenchmark = () => {
    if (!selectedBenchmarkToAdd) return;
    const bm = selectedBenchmarkToAdd;
    setItems((prev) => [
      ...prev,
      {
        id_benchmark: bm.id,
        benchmark_name: bm.name,
        provider_acronym: bm.provider_acronym,
        usecase_acronym: bm.usecase_acronym,
        usecase_parameters: bm.usecase_parameters || {},
        provider_costs: providersCostsMap[String(bm.provider_acronym || '').toLowerCase()] || null,
        defaults: {
          repetitions: bm.repetitions,
          concurrences: bm.concurrences?.list || [],
          activation_url: bm.activation_url,
          warm_up: bm.warm_up,
          seconds_between_concurrences: bm.seconds_between_concurrences,
          seconds_between_concurrences_majored_by_concurrence:
            bm.seconds_between_concurrences_majored_by_concurrence,
          seconds_between_repetitions: bm.seconds_between_repetitions,
          timeout: bm.timeout,
          parameters: bm.parameters || {}
        },
        overrides: {},
        parametersText: ''
      }
    ]);
    setSelectedBenchmarkToAdd(null);
  };

  const moveItem = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const removeItem = (index) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateDefaultOverride = (key, value) => {
    setDefaultOverrides((prev) => {
      const next = { ...prev };
      if (value === '' || value === undefined || value === null) {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  };

  const updateOverride = (index, key, value) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const nextOv = { ...item.overrides };
        if (value === '' || value === undefined || value === null) {
          delete nextOv[key];
        } else {
          nextOv[key] = value;
        }
        return { ...item, overrides: nextOv };
      })
    );
  };

  const updateParametersText = (index, text) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, parametersText: text } : item))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      props.showMessageWarning('Experiment name is required.');
      return;
    }
    if (items.length === 0) {
      props.showMessageWarning('Add at least one benchmark to the experiment.');
      return;
    }

    const preparedItems = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const cleanOverrides = { ...item.overrides };

      if (typeof cleanOverrides.concurrences === 'string') {
        const parsedConc = cleanOverrides.concurrences
          .split(',')
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => !Number.isNaN(n) && n > 0);
        if (parsedConc.length > 0) {
          cleanOverrides.concurrences = { list: parsedConc };
        } else {
          delete cleanOverrides.concurrences;
        }
      }

      if (item.parametersText && item.parametersText.trim() !== '') {
        try {
          cleanOverrides.parameters = JSON.parse(item.parametersText);
        } catch (err) {
          props.showMessageError(
            `Invalid JSON in parameters override for "${item.benchmark_name}": ${err.message}`
          );
          return;
        }
      } else {
        delete cleanOverrides.parameters;
      }

      preparedItems.push({
        id_benchmark: item.id_benchmark,
        position: i,
        overrides: Object.keys(cleanOverrides).length > 0 ? cleanOverrides : null
      });
    }

    const cleanDefaultOverrides = { ...defaultOverrides };
    if (typeof cleanDefaultOverrides.concurrences === 'string') {
      const parsedConc = cleanDefaultOverrides.concurrences
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n) && n > 0);
      if (parsedConc.length > 0) {
        cleanDefaultOverrides.concurrences = { list: parsedConc };
      } else {
        delete cleanDefaultOverrides.concurrences;
      }
    }
    if (defaultParametersText && defaultParametersText.trim() !== '') {
      try {
        cleanDefaultOverrides.parameters = JSON.parse(defaultParametersText);
      } catch (err) {
        props.showMessageError(`Invalid JSON in shared parameters override: ${err.message}`);
        return;
      }
    } else {
      delete cleanDefaultOverrides.parameters;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        reprovision_between_repetitions: reprovisionBetweenReps ? 1 : 0,
        default_overrides:
          Object.keys(cleanDefaultOverrides).length > 0 ? cleanDefaultOverrides : null,
        items: preparedItems
      };

      if (isEdit) {
        await api.put(`experiment/${id}`, payload);
        props.showMessageSuccess('Experiment updated.');
        navigate(`/dashboard/experiments/${id}/view`);
      } else {
        const res = await api.post('experiment', payload);
        const createdId = Array.isArray(res?.data) ? res.data[0] : res?.data?.id;
        props.showMessageSuccess('Experiment created.');
        navigate(createdId ? `/dashboard/experiments/${createdId}/view` : '/dashboard/experiments');
      }
    } catch (err) {
      props.showMessageError(`Failed to save experiment: ${err}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page title={`${isEdit ? 'Edit' : 'Create'} Experiment | Orama Framework`}>
      <Container maxWidth="lg">
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={4}>
          <PageTitle section="experiments">
            {isEdit ? 'Edit Experiment' : 'Create Experiment'}
          </PageTitle>
          <Button
            variant="outlined"
            component={RouterLink}
            to="/dashboard/experiments"
            startIcon={<Icon icon={arrowBackOutline} />}
          >
            Back
          </Button>
        </Stack>

        <form onSubmit={handleSubmit}>
          <Stack spacing={3}>
            <Card>
              <CardContent>
                <Grid container spacing={2.5}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      required
                      label="Experiment Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} md={6} display="flex" alignItems="center">
                    <FormControlLabel
                      control={
                        <Switch
                          checked={reprovisionBetweenReps}
                          onChange={(e) => setReprovisionBetweenReps(e.target.checked)}
                        />
                      }
                      label="Unprovision & Re-provision between repetitions (default for all items)"
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      multiline
                      rows={2}
                      label="Description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="h6" mb={0.5}>
                  Shared Benchmark Settings (Applies to All Benchmarks)
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                  Configure here so every benchmark in this experiment runs with the exact same settings (without modifying the original benchmarks). Leave any field blank / Inherit to keep each benchmark&apos;s own default.
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Repetitions"
                      value={defaultOverrides.repetitions ?? ''}
                      onChange={(e) =>
                        updateDefaultOverride(
                          'repetitions',
                          e.target.value === '' ? '' : Number(e.target.value)
                        )
                      }
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Concurrences (comma-separated)"
                      placeholder="e.g. 1, 10, 20, 40"
                      value={defaultOverrides.concurrences ?? ''}
                      onChange={(e) => updateDefaultOverride('concurrences', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Activation URL"
                      placeholder="e.g. get, post, put"
                      value={defaultOverrides.activation_url ?? ''}
                      onChange={(e) => updateDefaultOverride('activation_url', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Warm Up</InputLabel>
                      <Select
                        label="Warm Up"
                        value={defaultOverrides.warm_up ?? ''}
                        onChange={(e) => updateDefaultOverride('warm_up', e.target.value)}
                      >
                        <MenuItem value="">Inherit from each benchmark</MenuItem>
                        <MenuItem value={1}>Yes</MenuItem>
                        <MenuItem value={0}>No</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Timeout (s)"
                      value={defaultOverrides.timeout ?? ''}
                      onChange={(e) =>
                        updateDefaultOverride(
                          'timeout',
                          e.target.value === '' ? '' : Number(e.target.value)
                        )
                      }
                    />
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Sec. between concurrences"
                      value={defaultOverrides.seconds_between_concurrences ?? ''}
                      onChange={(e) =>
                        updateDefaultOverride(
                          'seconds_between_concurrences',
                          e.target.value === '' ? '' : Number(e.target.value)
                        )
                      }
                    />
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Sec. between repetitions"
                      value={defaultOverrides.seconds_between_repetitions ?? ''}
                      onChange={(e) =>
                        updateDefaultOverride(
                          'seconds_between_repetitions',
                          e.target.value === '' ? '' : Number(e.target.value)
                        )
                      }
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Scale Sec. Between Concurrences</InputLabel>
                      <Select
                        label="Scale Sec. Between Concurrences"
                        value={
                          defaultOverrides.seconds_between_concurrences_majored_by_concurrence ?? ''
                        }
                        onChange={(e) =>
                          updateDefaultOverride(
                            'seconds_between_concurrences_majored_by_concurrence',
                            e.target.value
                          )
                        }
                      >
                        <MenuItem value="">Inherit from each benchmark</MenuItem>
                        <MenuItem value={1}>Yes</MenuItem>
                        <MenuItem value={0}>No</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12}>
                    <JsonParametersEditor
                      name="experiment-shared-parameters-editor"
                      label="Shared Parameters JSON Override (optional)"
                      height="160px"
                      value={defaultParametersText}
                      onChange={(val) => setDefaultParametersText(val)}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                {(() => {
                  const enrichedItems = items.map((it) => ({
                    ...it,
                    provider_costs:
                      it.provider_costs ||
                      providersCostsMap[String(it.provider_acronym || '').toLowerCase()] ||
                      null
                  }));
                  const expEst = computeExperimentEstimate(
                    enrichedItems,
                    defaultOverrides,
                    reprovisionBetweenReps,
                    assumedDurationMs
                  );
                  return (
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      flexWrap="wrap"
                      gap={1.5}
                      mb={2}
                    >
                      <Typography variant="h6">
                        Benchmarks Sequence ({items.length})
                      </Typography>
                      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                        <Tooltip
                          title={`Benchmark requests: ${expEst.benchmarkRequests.toLocaleString()} | Warmup requests: ${expEst.warmupRequests.toLocaleString()}`}
                        >
                          <Chip
                            size="small"
                            color="info"
                            variant="outlined"
                            label={`Total Requests: ${expEst.totalRequests.toLocaleString()}`}
                          />
                        </Tooltip>
                        <Tooltip title="Estimated cost based on provider pricing, use-case memory, and assumed avg duration">
                          <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            label={`Est. Cost: ${
                              expEst.hasCostEstimate ? formatUsd(expEst.totalCost) : 'N/A'
                            }`}
                          />
                        </Tooltip>
                        <TextField
                          size="small"
                          type="number"
                          label="Assumed Avg (ms)"
                          value={assumedDurationMs}
                          onChange={(e) =>
                            setAssumedDurationMs(Math.max(0, Number(e.target.value) || 0))
                          }
                          sx={{ width: 145 }}
                          inputProps={{ min: 0, step: 100 }}
                        />
                      </Stack>
                    </Stack>
                  );
                })()}

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={3}>
                  <Autocomplete
                    fullWidth
                    options={allBenchmarks}
                    value={selectedBenchmarkToAdd}
                    onChange={(_, val) => setSelectedBenchmarkToAdd(val)}
                    getOptionLabel={(opt) =>
                      `[${(opt.provider_acronym || '').toUpperCase()}] #${opt.id} - ${opt.name} (${opt.usecase_acronym})`
                    }
                    renderInput={(params) => (
                      <TextField {...params} label="Select a benchmark to add" size="small" />
                    )}
                  />
                  <Button
                    variant="contained"
                    onClick={handleAddBenchmark}
                    disabled={!selectedBenchmarkToAdd}
                    startIcon={<Icon icon={plusFill} />}
                    sx={{ minWidth: 160 }}
                  >
                    Add Benchmark
                  </Button>
                </Stack>

                <Stack spacing={1.5}>
                  {items.map((item, idx) => {
                    const ov = item.overrides || {};
                    const concDisplay =
                      typeof ov.concurrences === 'string'
                        ? ov.concurrences
                        : Array.isArray(ov.concurrences?.list)
                          ? ov.concurrences.list.join(', ')
                          : '';
                    const hasOverrides = Object.keys(ov).length > 0 || Boolean(item.parametersText?.trim());
                    const itemEst = computeItemEstimate(
                      {
                        ...item,
                        provider_costs:
                          item.provider_costs ||
                          providersCostsMap[String(item.provider_acronym || '').toLowerCase()] ||
                          null
                      },
                      defaultOverrides,
                      reprovisionBetweenReps,
                      assumedDurationMs
                    );

                    return (
                      <Accordion key={`${item.id_benchmark}-${idx}`} variant="outlined">
                        <AccordionSummary expandIcon={<Icon icon={expandMoreIcon} />}>
                          <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                            sx={{ width: '100%', pr: 1 }}
                          >
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                              <Chip size="small" label={`#${idx + 1}`} />
                              <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={(item.provider_acronym || '').toUpperCase()}
                              />
                              <Typography variant="subtitle2">{item.benchmark_name}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                ({item.usecase_acronym})
                              </Typography>
                              <Chip
                                size="small"
                                variant="outlined"
                                color="info"
                                label={`${itemEst.totalRequests.toLocaleString()} reqs`}
                              />
                              {itemEst.costBreakdown && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color="success"
                                  label={`~${formatUsd(itemEst.costBreakdown.totalCost)}`}
                                />
                              )}
                              {hasOverrides && (
                                <Chip size="small" color="warning" label="Custom Overrides" />
                              )}
                            </Stack>
                            <Stack
                              direction="row"
                              spacing={0.5}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Tooltip title="Move Up">
                                <span>
                                  <IconButton
                                    size="small"
                                    disabled={idx === 0}
                                    onClick={() => moveItem(idx, -1)}
                                  >
                                    <Icon icon={arrowUpwardFill} />
                                  </IconButton>
                                </span>
                              </Tooltip>
                              <Tooltip title="Move Down">
                                <span>
                                  <IconButton
                                    size="small"
                                    disabled={idx === items.length - 1}
                                    onClick={() => moveItem(idx, 1)}
                                  >
                                    <Icon icon={arrowDownwardFill} />
                                  </IconButton>
                                </span>
                              </Tooltip>
                              <Tooltip title="Remove">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => removeItem(idx)}
                                >
                                  <Icon icon={trash2Outline} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </Stack>
                        </AccordionSummary>
                        <AccordionDetails>
                          <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                            Leave any field blank / Inherit to use the original benchmark setting. Overrides apply only to this experiment and never modify the original benchmark.
                          </Typography>
                          <Grid container spacing={2}>
                            <Grid item xs={12} sm={4}>
                              <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label={`Repetitions (default: ${item.defaults.repetitions})`}
                                value={ov.repetitions ?? ''}
                                onChange={(e) =>
                                  updateOverride(
                                    idx,
                                    'repetitions',
                                    e.target.value === '' ? '' : Number(e.target.value)
                                  )
                                }
                              />
                            </Grid>
                            <Grid item xs={12} sm={4}>
                              <TextField
                                fullWidth
                                size="small"
                                label={`Concurrences (default: ${(item.defaults.concurrences || []).join(', ')})`}
                                placeholder="e.g. 1, 10, 20"
                                value={concDisplay}
                                onChange={(e) => updateOverride(idx, 'concurrences', e.target.value)}
                              />
                            </Grid>
                            <Grid item xs={12} sm={4}>
                              <TextField
                                fullWidth
                                size="small"
                                label={`Activation URL (default: ${item.defaults.activation_url || '-'})`}
                                value={ov.activation_url ?? ''}
                                onChange={(e) =>
                                  updateOverride(idx, 'activation_url', e.target.value)
                                }
                              />
                            </Grid>
                            <Grid item xs={12} sm={3}>
                              <FormControl fullWidth size="small">
                                <InputLabel>Warm Up</InputLabel>
                                <Select
                                  label="Warm Up"
                                  value={ov.warm_up ?? ''}
                                  onChange={(e) => updateOverride(idx, 'warm_up', e.target.value)}
                                >
                                  <MenuItem value="">
                                    Inherit ({Number(item.defaults.warm_up) === 1 ? 'Yes' : 'No'})
                                  </MenuItem>
                                  <MenuItem value={1}>Yes</MenuItem>
                                  <MenuItem value={0}>No</MenuItem>
                                </Select>
                              </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={3}>
                              <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label={`Timeout (s) (default: ${item.defaults.timeout})`}
                                value={ov.timeout ?? ''}
                                onChange={(e) =>
                                  updateOverride(
                                    idx,
                                    'timeout',
                                    e.target.value === '' ? '' : Number(e.target.value)
                                  )
                                }
                              />
                            </Grid>
                            <Grid item xs={12} sm={3}>
                              <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label={`Sec. between conc. (default: ${item.defaults.seconds_between_concurrences})`}
                                value={ov.seconds_between_concurrences ?? ''}
                                onChange={(e) =>
                                  updateOverride(
                                    idx,
                                    'seconds_between_concurrences',
                                    e.target.value === '' ? '' : Number(e.target.value)
                                  )
                                }
                              />
                            </Grid>
                            <Grid item xs={12} sm={3}>
                              <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label={`Sec. between reps (default: ${item.defaults.seconds_between_repetitions})`}
                                value={ov.seconds_between_repetitions ?? ''}
                                onChange={(e) =>
                                  updateOverride(
                                    idx,
                                    'seconds_between_repetitions',
                                    e.target.value === '' ? '' : Number(e.target.value)
                                  )
                                }
                              />
                            </Grid>
                            <Grid item xs={12} sm={6}>
                              <FormControl fullWidth size="small">
                                <InputLabel>Scale Sec. Between Concurrences</InputLabel>
                                <Select
                                  label="Scale Sec. Between Concurrences"
                                  value={ov.seconds_between_concurrences_majored_by_concurrence ?? ''}
                                  onChange={(e) =>
                                    updateOverride(
                                      idx,
                                      'seconds_between_concurrences_majored_by_concurrence',
                                      e.target.value
                                    )
                                  }
                                >
                                  <MenuItem value="">
                                    Inherit (
                                    {Number(
                                      item.defaults.seconds_between_concurrences_majored_by_concurrence
                                    ) === 1
                                      ? 'Yes'
                                      : 'No'}
                                    )
                                  </MenuItem>
                                  <MenuItem value={1}>Yes</MenuItem>
                                  <MenuItem value={0}>No</MenuItem>
                                </Select>
                              </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                              <FormControl fullWidth size="small">
                                <InputLabel>Reprovision Between Repetitions</InputLabel>
                                <Select
                                  label="Reprovision Between Repetitions"
                                  value={ov.reprovision_between_repetitions ?? ''}
                                  onChange={(e) =>
                                    updateOverride(
                                      idx,
                                      'reprovision_between_repetitions',
                                      e.target.value
                                    )
                                  }
                                >
                                  <MenuItem value="">Inherit from Experiment</MenuItem>
                                  <MenuItem value={1}>Yes</MenuItem>
                                  <MenuItem value={0}>No</MenuItem>
                                </Select>
                              </FormControl>
                            </Grid>
                            <Grid item xs={12}>
                              <JsonParametersEditor
                                name={`experiment-item-parameters-editor-${idx}`}
                                label="Parameters JSON Override (optional)"
                                height="160px"
                                value={item.parametersText}
                                onChange={(val) => updateParametersText(idx, val)}
                              />
                            </Grid>
                          </Grid>
                        </AccordionDetails>
                      </Accordion>
                    );
                  })}
                </Stack>
              </CardContent>
            </Card>

            <Box display="flex" justifyContent="flex-end" gap={2}>
              <Button
                variant="outlined"
                color="inherit"
                component={RouterLink}
                to="/dashboard/experiments"
                startIcon={<Icon icon={closeOutline} />}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={saving}
                startIcon={<Icon icon={checkmarkFill} />}
              >
                {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Experiment'}
              </Button>
            </Box>
          </Stack>
        </form>
      </Container>
    </Page>
  );
};

export default withSnackbar(ExperimentForm);
