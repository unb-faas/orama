import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { merge } from 'lodash';
import ReactApexChart from 'react-apexcharts';
import { useTheme } from '@mui/material/styles';
import {
  Alert,
  Box,
  Chip,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from '@mui/material';
import { BaseOptionChart } from '../../components/charts';
import {
  computeExecutionOverview,
  computeOneWayAnova,
  extractGroupedAnalytics
} from '../BenchmarkExecutions/statsUtils';

const formatPValue = (p) => {
  if (p < 0.0001) return '< 0.0001';
  return p.toFixed(4);
};

const PALETTE = [
  '#FF6B00',
  '#1890FF',
  '#00AB55',
  '#7635DC',
  '#FFC107',
  '#FF4842',
  '#00B8D9',
  '#3366FF'
];

const CompareAnalytics = ({ items }) => {
  const theme = useTheme();
  const baseOptions = BaseOptionChart();

  const [activeTab, setActiveTab] = useState('mean_median');
  const [groupBy, setGroupBy] = useState('concurrence');
  const [showMean, setShowMean] = useState(true);
  const [showMedian, setShowMedian] = useState(true);
  const [showCI, setShowCI] = useState(true);
  const [showSD, setShowSD] = useState(false);

  const enriched = useMemo(() => {
    return items.map((item, idx) => {
      const label = `${item.benchmark.name} (#${item.execution.id})`;
      const analytics = extractGroupedAnalytics(item.execution, groupBy);
      const overview = computeExecutionOverview(item.execution);
      const allLatencies = Object.values(analytics.rawLatencies).flat();
      return {
        ...item,
        label,
        color: PALETTE[idx % PALETTE.length],
        analytics,
        overview,
        allLatencies
      };
    });
  }, [items, groupBy]);

  const allGroups = useMemo(() => {
    const set = new Set();
    enriched.forEach((it) => {
      it.analytics.groups.forEach((g) => set.add(g));
    });
    return Array.from(set).sort((a, b) => Number(a) - Number(b));
  }, [enriched]);

  const categories = useMemo(
    () =>
      allGroups.map((g) =>
        groupBy === 'repetition' ? `Rep ${g}` : `${g} ${Number(g) === 1 ? 'client' : 'clients'}`
      ),
    [allGroups, groupBy]
  );

  const anovaBetweenExecutions = useMemo(() => {
    const groupsMap = {};
    enriched.forEach((it) => {
      if (it.allLatencies.length > 0) {
        groupsMap[it.label] = it.allLatencies;
      }
    });
    return computeOneWayAnova(groupsMap);
  }, [enriched]);

  const chartConfig = useMemo(() => {
    const commonChart = {
      id: `compare-${activeTab}-${groupBy}`,
      background: '#ffffff',
      toolbar: {
        show: true,
        export: {
          csv: { filename: `benchmark-compare-${activeTab}-${groupBy}` },
          svg: { filename: `benchmark-compare-${activeTab}-${groupBy}` },
          png: { filename: `benchmark-compare-${activeTab}-${groupBy}` }
        }
      }
    };

    if (activeTab === 'mean_median') {
      const series = [];
      const colors = [];
      const strokeWidths = [];
      const dashArrays = [];

      enriched.forEach((it) => {
        if (showMean) {
          series.push({
            name: `${it.label} — Mean`,
            type: 'line',
            data: allGroups.map((g) => {
              const st = it.analytics.groupStats[g];
              return st && st.count > 0 ? Number(st.mean.toFixed(2)) : null;
            })
          });
          colors.push(it.color);
          strokeWidths.push(3);
          dashArrays.push(0);
        }

        if (showMedian) {
          series.push({
            name: `${it.label} — Median`,
            type: 'line',
            data: allGroups.map((g) => {
              const st = it.analytics.groupStats[g];
              return st && st.count > 0 ? Number(st.median.toFixed(2)) : null;
            })
          });
          colors.push(it.color);
          strokeWidths.push(2);
          dashArrays.push(4);
        }

        if (showCI) {
          series.push(
            {
              name: `${it.label} — 95% CI Upper`,
              type: 'line',
              data: allGroups.map((g) => {
                const st = it.analytics.groupStats[g];
                return st && st.count > 0 ? Number(st.ciUpper.toFixed(2)) : null;
              })
            },
            {
              name: `${it.label} — 95% CI Lower`,
              type: 'line',
              data: allGroups.map((g) => {
                const st = it.analytics.groupStats[g];
                return st && st.count > 0 ? Number(st.ciLower.toFixed(2)) : null;
              })
            }
          );
          colors.push(it.color, it.color);
          strokeWidths.push(1.5, 1.5);
          dashArrays.push(6, 6);
        }

        if (showSD) {
          series.push(
            {
              name: `${it.label} — Mean + 1 SD`,
              type: 'line',
              data: allGroups.map((g) => {
                const st = it.analytics.groupStats[g];
                return st && st.count > 0 ? Number(st.sdUpper.toFixed(2)) : null;
              })
            },
            {
              name: `${it.label} — Mean - 1 SD`,
              type: 'line',
              data: allGroups.map((g) => {
                const st = it.analytics.groupStats[g];
                return st && st.count > 0 ? Number(st.sdLower.toFixed(2)) : null;
              })
            }
          );
          colors.push(it.color, it.color);
          strokeWidths.push(1.5, 1.5);
          dashArrays.push(2, 2);
        }
      });

      const options = merge({}, baseOptions, {
        chart: commonChart,
        colors,
        stroke: { width: strokeWidths, dashArray: dashArrays, curve: 'smooth' },
        markers: { size: 4 },
        xaxis: {
          categories,
          title: { text: groupBy === 'repetition' ? 'Repetitions' : 'Concurrence' }
        },
        yaxis: {
          title: { text: 'Latency (ms)' },
          min: 0,
          labels: { formatter: (v) => (v !== null && !Number.isNaN(v) ? `${Number(v).toFixed(0)} ms` : '') }
        },
        tooltip: {
          shared: true,
          intersect: false,
          y: { formatter: (v) => (typeof v === 'number' ? `${v.toFixed(2)} ms` : '-') }
        }
      });

      return { type: 'line', series, options };
    }

    if (activeTab === 'percentiles') {
      const pLabels = ['Min', 'P50 (Median)', 'P90', 'P95', 'P99', 'Max'];
      const series = enriched.map((it) => ({
        name: it.label,
        data: [
          Number(it.overview.min.toFixed(2)),
          Number(it.overview.median.toFixed(2)),
          Number(it.overview.p90.toFixed(2)),
          Number(it.overview.p95.toFixed(2)),
          Number(it.overview.p99.toFixed(2)),
          Number(it.overview.max.toFixed(2))
        ]
      }));

      const options = merge({}, baseOptions, {
        chart: commonChart,
        colors: enriched.map((it) => it.color),
        plotOptions: { bar: { columnWidth: '60%', borderRadius: 4 } },
        xaxis: {
          categories: pLabels,
          title: { text: 'Latency Percentiles' }
        },
        yaxis: {
          title: { text: 'Latency (ms)' },
          min: 0,
          labels: { formatter: (v) => `${Number(v).toFixed(0)} ms` }
        },
        tooltip: {
          shared: true,
          intersect: false,
          y: { formatter: (v) => (typeof v === 'number' ? `${v.toFixed(2)} ms` : '-') }
        }
      });

      return { type: 'bar', series, options };
    }

    if (activeTab === 'anova') {
      const execLabels = enriched.map((it) => it.label);
      const series = [
        {
          name: 'Mean Latency (ms)',
          type: 'column',
          data: enriched.map((it) => Number(it.overview.mean.toFixed(2)))
        }
      ];
      const colors = [theme.palette.primary.main];
      const strokeWidths = [0];
      const dashArrays = [0];

      if (showCI) {
        series.push(
          {
            name: '95% CI Upper',
            type: 'line',
            data: enriched.map((it) => Number(it.overview.ciUpper.toFixed(2)))
          },
          {
            name: '95% CI Lower',
            type: 'line',
            data: enriched.map((it) => Number(it.overview.ciLower.toFixed(2)))
          }
        );
        colors.push(theme.palette.success.main, theme.palette.success.main);
        strokeWidths.push(2, 2);
        dashArrays.push(5, 5);
      }

      if (showSD) {
        series.push(
          {
            name: 'Mean + 1 SD',
            type: 'line',
            data: enriched.map((it) => Number(it.overview.sdUpper.toFixed(2)))
          },
          {
            name: 'Mean - 1 SD',
            type: 'line',
            data: enriched.map((it) => Number(it.overview.sdLower.toFixed(2)))
          }
        );
        colors.push(theme.palette.warning.main, theme.palette.warning.main);
        strokeWidths.push(2, 2);
        dashArrays.push(2, 2);
      }

      if (anovaBetweenExecutions.valid) {
        series.push({
          name: 'Grand Mean (ms)',
          type: 'line',
          data: enriched.map(() => Number(anovaBetweenExecutions.grandMean.toFixed(2)))
        });
        colors.push(theme.palette.grey[600]);
        strokeWidths.push(2);
        dashArrays.push(4);
      }

      const options = merge({}, baseOptions, {
        chart: commonChart,
        colors,
        stroke: { width: strokeWidths, dashArray: dashArrays },
        plotOptions: { bar: { columnWidth: '42%', borderRadius: 4 } },
        xaxis: {
          categories: execLabels,
          title: { text: 'Compared Executions (ANOVA Groups)' }
        },
        yaxis: {
          title: { text: 'Latency (ms)' },
          min: 0,
          labels: { formatter: (v) => `${Number(v).toFixed(0)} ms` }
        },
        tooltip: {
          shared: true,
          intersect: false,
          y: { formatter: (v) => (typeof v === 'number' ? `${v.toFixed(2)} ms` : '-') }
        }
      });

      return { type: 'line', series, options };
    }

    if (activeTab === 'warmup') {
      const series = [
        {
          name: 'Warmup Latency (ms)',
          data: enriched.map((it) =>
            it.overview.warmupMs !== null && !Number.isNaN(it.overview.warmupMs)
              ? Number(it.overview.warmupMs.toFixed(2))
              : 0
          )
        }
      ];

      const options = merge({}, baseOptions, {
        chart: commonChart,
        colors: enriched.map((it) => it.color),
        plotOptions: {
          bar: {
            columnWidth: '45%',
            borderRadius: 4,
            distributed: true
          }
        },
        dataLabels: {
          enabled: true,
          formatter: (v) => `${Number(v).toFixed(0)} ms`
        },
        legend: { show: false },
        xaxis: {
          categories: enriched.map((it) => it.label),
          title: { text: 'Compared Executions' }
        },
        yaxis: {
          title: { text: 'Warmup Latency (ms)' },
          min: 0,
          labels: { formatter: (v) => `${Number(v).toFixed(0)} ms` }
        },
        tooltip: {
          y: { formatter: (v) => (typeof v === 'number' ? `${v.toFixed(2)} ms` : '-') }
        }
      });

      return { type: 'bar', series, options };
    }

    // failures tab
    const series = enriched.map((it) => ({
      name: `${it.label} — Failure Rate (%)`,
      type: 'column',
      data: allGroups.map((g) => {
        const item = it.analytics.failuresByGroup[g];
        if (!item || item.total === 0) return 0;
        return Number(((item.failed / item.total) * 100).toFixed(2));
      })
    }));

    const options = merge({}, baseOptions, {
      chart: commonChart,
      colors: enriched.map((it) => it.color),
      plotOptions: { bar: { columnWidth: '55%', borderRadius: 4 } },
      xaxis: {
        categories,
        title: { text: groupBy === 'repetition' ? 'Repetitions' : 'Concurrence' }
      },
      yaxis: {
        title: { text: 'Failure Rate (%)' },
        min: 0,
        max: 100,
        labels: { formatter: (v) => `${Number(v).toFixed(1)}%` }
      },
      tooltip: {
        shared: true,
        intersect: false,
        y: { formatter: (v) => (typeof v === 'number' ? `${v.toFixed(2)}%` : '-') }
      }
    });

    return { type: 'bar', series, options };
  }, [
    enriched,
    allGroups,
    categories,
    activeTab,
    groupBy,
    showMean,
    showMedian,
    showCI,
    showSD,
    anovaBetweenExecutions,
    baseOptions,
    theme
  ]);

  if (!enriched.length) {
    return (
      <Alert severity="info">
        Select at least one execution above to view comparative charts and statistics.
      </Alert>
    );
  }

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" mb={1.5}>
          Comparative Summary
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Benchmark / Execution</TableCell>
                <TableCell align="right">Requests</TableCell>
                <TableCell align="right">Success Rate</TableCell>
                <TableCell align="right">Mean (ms)</TableCell>
                <TableCell align="right">Median (ms)</TableCell>
                <TableCell align="right">P95 (ms)</TableCell>
                <TableCell align="right">Std Dev (ms)</TableCell>
                <TableCell align="right">95% CI (±ms)</TableCell>
                <TableCell align="right">Warmup (ms)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {enriched.map((it) => (
                <TableRow key={`${it.benchmark.id}-${it.execution.id}`} hover>
                  <TableCell>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: it.color, flexShrink: 0 }} />
                      <Typography variant="subtitle2">{it.label}</Typography>
                    </Stack>
                  </TableCell>
                  <TableCell align="right">{it.overview.totalRequests}</TableCell>
                  <TableCell align="right">
                    <Chip
                      size="small"
                      color={it.overview.failureCount > 0 ? 'warning' : 'success'}
                      variant="outlined"
                      label={`${it.overview.successRate.toFixed(1)}%`}
                    />
                  </TableCell>
                  <TableCell align="right">{it.overview.mean.toFixed(2)}</TableCell>
                  <TableCell align="right">{it.overview.median.toFixed(2)}</TableCell>
                  <TableCell align="right">{it.overview.p95.toFixed(2)}</TableCell>
                  <TableCell align="right">{it.overview.stdDev.toFixed(2)}</TableCell>
                  <TableCell align="right">±{it.overview.ci95.toFixed(2)}</TableCell>
                  <TableCell align="right">
                    {it.overview.warmupMs !== null && !Number.isNaN(it.overview.warmupMs)
                      ? it.overview.warmupMs.toFixed(0)
                      : '-'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'flex-start', md: 'center' }}
          justifyContent="space-between"
          spacing={2}
        >
          <Tabs
            value={activeTab}
            onChange={(_, val) => setActiveTab(val)}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab value="mean_median" label="Mean & Median" />
            <Tab value="percentiles" label="Percentiles" />
            <Tab value="anova" label="ANOVA" />
            <Tab value="warmup" label="Warmup Times" />
            <Tab value="failures" label="Failures & Success" />
          </Tabs>

          {(activeTab === 'mean_median' || activeTab === 'failures') && (
            <ToggleButtonGroup
              size="small"
              exclusive
              value={groupBy}
              onChange={(_, val) => val && setGroupBy(val)}
            >
              <ToggleButton value="concurrence">By Concurrence</ToggleButton>
              <ToggleButton value="repetition">By Repetition</ToggleButton>
            </ToggleButtonGroup>
          )}
        </Stack>

        {(activeTab === 'mean_median' || activeTab === 'anova') && (
          <Stack direction="row" spacing={3} flexWrap="wrap" mt={1.5} pt={1.5} sx={{ borderTop: 1, borderColor: 'divider' }}>
            {activeTab === 'mean_median' && (
              <>
                <FormControlLabel
                  control={<Switch size="small" checked={showMean} onChange={(e) => setShowMean(e.target.checked)} />}
                  label={<Typography variant="body2">Mean</Typography>}
                />
                <FormControlLabel
                  control={<Switch size="small" checked={showMedian} onChange={(e) => setShowMedian(e.target.checked)} />}
                  label={<Typography variant="body2">Median</Typography>}
                />
              </>
            )}
            <FormControlLabel
              control={<Switch size="small" checked={showCI} onChange={(e) => setShowCI(e.target.checked)} />}
              label={<Typography variant="body2">95% Confidence Interval (CI)</Typography>}
            />
            <FormControlLabel
              control={<Switch size="small" checked={showSD} onChange={(e) => setShowSD(e.target.checked)} />}
              label={<Typography variant="body2">Standard Deviation (±1 SD)</Typography>}
            />
          </Stack>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <ReactApexChart
          key={`${activeTab}-${groupBy}-${enriched.map((e) => e.execution.id).join('-')}`}
          type={chartConfig.type}
          series={chartConfig.series}
          options={chartConfig.options}
          height={380}
        />
      </Paper>

      {activeTab === 'anova' && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5} flexWrap="wrap" gap={1}>
            <Typography variant="subtitle1">One-Way ANOVA Across Selected Executions</Typography>
            {anovaBetweenExecutions.valid && (
              <Chip
                size="small"
                color={anovaBetweenExecutions.significant ? 'warning' : 'success'}
                label={
                  anovaBetweenExecutions.significant
                    ? `Statistically Significant Difference (p = ${formatPValue(anovaBetweenExecutions.pValue)} < 0.05)`
                    : `No Significant Difference (p = ${formatPValue(anovaBetweenExecutions.pValue)} >= 0.05)`
                }
              />
            )}
          </Stack>

          {!anovaBetweenExecutions.valid ? (
            <Alert severity="info">{anovaBetweenExecutions.reason}</Alert>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Source of Variation</TableCell>
                    <TableCell align="right">SS</TableCell>
                    <TableCell align="right">df</TableCell>
                    <TableCell align="right">MS</TableCell>
                    <TableCell align="right">F-Statistic</TableCell>
                    <TableCell align="right">p-value</TableCell>
                    <TableCell align="right">Eta² (η²)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  <TableRow>
                    <TableCell>Between Executions</TableCell>
                    <TableCell align="right">{anovaBetweenExecutions.ssBetween.toFixed(2)}</TableCell>
                    <TableCell align="right">{anovaBetweenExecutions.dfBetween}</TableCell>
                    <TableCell align="right">{anovaBetweenExecutions.msBetween.toFixed(2)}</TableCell>
                    <TableCell align="right">{anovaBetweenExecutions.fStatistic.toFixed(4)}</TableCell>
                    <TableCell align="right">{formatPValue(anovaBetweenExecutions.pValue)}</TableCell>
                    <TableCell align="right">{anovaBetweenExecutions.etaSquared.toFixed(4)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Within Executions</TableCell>
                    <TableCell align="right">{anovaBetweenExecutions.ssWithin.toFixed(2)}</TableCell>
                    <TableCell align="right">{anovaBetweenExecutions.dfWithin}</TableCell>
                    <TableCell align="right">{anovaBetweenExecutions.msWithin.toFixed(2)}</TableCell>
                    <TableCell align="right">-</TableCell>
                    <TableCell align="right">-</TableCell>
                    <TableCell align="right">-</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell><strong>Total</strong></TableCell>
                    <TableCell align="right"><strong>{anovaBetweenExecutions.ssTotal.toFixed(2)}</strong></TableCell>
                    <TableCell align="right"><strong>{anovaBetweenExecutions.dfTotal}</strong></TableCell>
                    <TableCell align="right">-</TableCell>
                    <TableCell align="right">-</TableCell>
                    <TableCell align="right">-</TableCell>
                    <TableCell align="right">-</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}
    </Stack>
  );
};

CompareAnalytics.propTypes = {
  items: PropTypes.array.isRequired
};

export default CompareAnalytics;
