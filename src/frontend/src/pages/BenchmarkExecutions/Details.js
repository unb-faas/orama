import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import chevronCompactDown from '@iconify/icons-bi/chevron-compact-down';
import alertCircleFill from '@iconify/icons-eva/alert-circle-fill';
import { useTheme } from '@mui/material/styles';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Card,
  Chip,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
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
import { computeGroupStats } from './statsUtils';

const toRowsArray = (rawGroup) => {
  if (!rawGroup || typeof rawGroup !== 'object') return [];
  return Array.isArray(rawGroup) ? rawGroup : Object.values(rawGroup);
};

const TabConcurrence = ({ repetition, concurrence, results, execution }) => {
  const [expanded, setExpanded] = useState(false);
  const [onlyFailures, setOnlyFailures] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const theme = useTheme();

  const rows = useMemo(
    () => toRowsArray(results?.[repetition]?.[concurrence]),
    [results, repetition, concurrence]
  );

  const stats = useMemo(() => {
    const okLatencies = [];
    let failed = 0;
    rows.forEach((r) => {
      if (String(r?.success) === 'true') {
        const val = parseFloat(r.elapsed ?? r.Latency);
        if (!Number.isNaN(val)) okLatencies.push(val);
      } else {
        failed += 1;
      }
    });
    return { ...computeGroupStats(okLatencies), total: rows.length, failed };
  }, [rows]);

  const filteredRows = useMemo(
    () => (onlyFailures ? rows.filter((r) => String(r?.success) !== 'true') : rows),
    [rows, onlyFailures]
  );

  const paginatedRows = useMemo(
    () => filteredRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [filteredRows, page, rowsPerPage]
  );

  const columns = useMemo(() => (rows[0] ? Object.keys(rows[0]) : []), [rows]);
  const hasError = Boolean(execution?.concurrenceErrors?.[repetition]?.[concurrence]);

  return (
    <Box mt={1.5}>
      <Card variant="outlined">
        <Accordion expanded={expanded} onChange={() => setExpanded((prev) => !prev)}>
          <AccordionSummary expandIcon={<Icon icon={chevronCompactDown} width={20} height={20} />}>
            <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap" sx={{ width: '100%', pr: 1 }}>
              {hasError && (
                <Tooltip title="Failures detected in this concurrence">
                  <Icon icon={alertCircleFill} width={18} height={18} style={{ color: theme.palette.error.main }} />
                </Tooltip>
              )}
              <Typography variant="subtitle2">
                {parseInt(concurrence, 10) === 1
                  ? 'Concurrence: 1 client'
                  : `Concurrence: ${concurrence} clients`}
              </Typography>
              <Chip size="small" variant="outlined" label={`Requests: ${stats.total}`} />
              <Chip size="small" variant="outlined" color="primary" label={`Mean: ${stats.mean.toFixed(2)} ms`} />
              <Chip size="small" variant="outlined" color="info" label={`Median: ${stats.median.toFixed(2)} ms`} />
              <Chip size="small" variant="outlined" label={`P95: ${stats.p95.toFixed(2)} ms`} />
              {stats.failed > 0 && (
                <Chip size="small" color="error" label={`Failed: ${stats.failed}`} />
              )}
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={onlyFailures}
                    onChange={(e) => {
                      setOnlyFailures(e.target.checked);
                      setPage(0);
                    }}
                  />
                }
                label={<Typography variant="body2">Show failures only ({stats.failed})</Typography>}
              />
            </Stack>
            <TableContainer component={Paper} variant="outlined">
              <Table size="small" sx={{ minWidth: 650 }}>
                <TableHead>
                  <TableRow>
                    {columns.map((col) => (
                      <TableCell key={col}>
                        <Typography variant="overline">{col}</Typography>
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedRows.map((line, idx) => (
                    <TableRow key={`${page}-${idx}`} hover>
                      {columns.map((col) => (
                        <TableCell key={col}>
                          <Typography
                            variant="caption"
                            color={String(line.success) === 'false' ? 'error' : 'text.primary'}
                          >
                            {String(line[col] ?? '')}
                          </Typography>
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                  {!paginatedRows.length && (
                    <TableRow>
                      <TableCell colSpan={Math.max(1, columns.length)} align="center">
                        <Typography variant="body2" color="text.secondary" py={2}>
                          No matching request records.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              rowsPerPageOptions={[10, 25, 50]}
              component="div"
              count={filteredRows.length}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
            />
          </AccordionDetails>
        </Accordion>
      </Card>
    </Box>
  );
};

TabConcurrence.propTypes = {
  repetition: PropTypes.string.isRequired,
  concurrence: PropTypes.string.isRequired,
  results: PropTypes.object.isRequired,
  execution: PropTypes.object.isRequired
};

const TabRepetition = ({ repetition, concurrences, results, execution, summary }) => {
  const [expanded, setExpanded] = useState(false);
  const theme = useTheme();
  const hasError = Boolean(execution?.repetitionErrors?.[repetition]);
  const repAvg = summary?.[repetition]?.avg;

  return (
    <Box mt={1.5}>
      <Card variant="outlined">
        <Accordion expanded={expanded} onChange={() => setExpanded((prev) => !prev)}>
          <AccordionSummary expandIcon={<Icon icon={chevronCompactDown} width={20} height={20} />}>
            <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
              {hasError && (
                <Tooltip title="Failures occurred in this repetition">
                  <Icon icon={alertCircleFill} width={18} height={18} style={{ color: theme.palette.error.main }} />
                </Tooltip>
              )}
              <Typography variant="subtitle2">Repetition #{repetition}</Typography>
              {typeof repAvg === 'number' && (
                <Chip size="small" variant="outlined" color="primary" label={`Avg Elapsed: ${repAvg.toFixed(2)} ms`} />
              )}
              <Chip size="small" variant="outlined" label={`Concurrences: ${concurrences.join(', ')}`} />
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            {concurrences.map((concurrence) => (
              <TabConcurrence
                key={concurrence}
                execution={execution}
                repetition={repetition}
                concurrence={concurrence}
                results={results}
              />
            ))}
          </AccordionDetails>
        </Accordion>
      </Card>
    </Box>
  );
};

TabRepetition.propTypes = {
  repetition: PropTypes.string.isRequired,
  concurrences: PropTypes.array.isRequired,
  results: PropTypes.object.isRequired,
  execution: PropTypes.object.isRequired,
  summary: PropTypes.object
};

const Details = ({ execution }) => {
  const raw = execution?.results?.raw;
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  return (
    <Box mt={2}>
      <Typography variant="subtitle1" mb={1}>
        Raw Request Logs by Repetition &amp; Concurrence
      </Typography>
      {Object.keys(raw).map((repetition) => (
        <TabRepetition
          key={repetition}
          execution={execution}
          results={raw}
          repetition={repetition}
          concurrences={Object.keys(raw[repetition] || {})}
          summary={execution?.results?.summary}
        />
      ))}
    </Box>
  );
};

Details.propTypes = {
  execution: PropTypes.object.isRequired
};

export default Details;
