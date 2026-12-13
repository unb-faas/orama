import { filter } from 'lodash';
import { Icon } from '@iconify/react';
import { useState, useEffect } from 'react';
import plusFill from '@iconify/icons-eva/plus-fill';
import barChartFill from '@iconify/icons-eva/bar-chart-fill';
import editFill from '@iconify/icons-eva/edit-fill';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import checkCircleFilled from '@iconify/icons-ant-design/check-circle-filled';
import outlineCancel from '@iconify/icons-ic/outline-cancel';
import alertTriangleOutline from '@iconify/icons-eva/alert-triangle-outline';
import { Link as RouterLink } from 'react-router-dom';
// material
import {
  Card,
  CardContent,
  Chip,
  IconButton,
  Table,
  Stack,
  Box,
  Grid,
  Button,
  Checkbox,
  TableRow,
  TableBody,
  TableCell,
  Container,
  Tooltip,
  Typography,
  TableContainer,
  TablePagination,
  CircularProgress
} from '@mui/material';
// components
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import Scrollbar from '../../components/Scrollbar';
import SearchNotFound from '../../components/SearchNotFound';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ConfirmDialog from '../../components/ConfirmDialog';
import { FactorialDesignListHead, FactorialDesignListToolbar, FactorialDesignMoreMenu } from '../../components/_dashboard/factorialDesign';
import {api} from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
  { id: 'id', label: 'Id', alignRight: false },
  { id: 'name', label: 'Name', alignRight: false },
  { id: 'date', label: 'Date', alignRight: false },
  { id: 'benchmarks', label: 'Benchmarks', alignRight: false, sortable: false },
  { id: '' }
];

import moment from 'moment';  

// ----------------------------------------------------------------------

function descendingComparator(a, b, orderBy) {
  if (b[orderBy] < a[orderBy]) {
    return -1;
  }
  if (b[orderBy] > a[orderBy]) {
    return 1;
  }
  return 0;
}

const FactorialDesign = (props) => {
  const [control, setControl] = useState(true);
  const [page, setPage] = useState(0);
  const [order, setOrder] = useState('asc');
  const [selected, setSelected] = useState([]);
  const [orderBy, setOrderBy] = useState('name');
  const [filterName, setFilterName] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [DATALIST, setDATALIST] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [total, setTotal] = useState(0);
  const [viewMode, handleViewModeChange] = useViewMode('orama-view-factorial', 'cards');
  const [confirmDelete, setConfirmDelete] = useState({ open: false, row: null });
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!confirmDelete.row) return;
    setDeleting(true);
    try {
      await api.remove(`factorialDesign/${confirmDelete.row.id}`);
      props.showMessageSuccess('Factorial design deleted.');
      setConfirmDelete({ open: false, row: null });
      getData(page, rowsPerPage, orderBy, order, filterName);
    } catch (e) {
      props.showMessageError(`Failed to delete factorial design: ${e}`);
    } finally {
      setDeleting(false);
    }
  };

  const handleRequestSort = (event, property) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
    setControl(!control)
  };

  const handleSelectAllClick = (event) => {
    if (event.target.checked) {
      const newSelecteds = DATALIST.map((n) => n.name);
      setSelected(newSelecteds);
      return;
    }
    setSelected([]);
  };

  const getData = (page,rowsPerPage,orderBy,order,filterName) =>{
    const params = {page,size:rowsPerPage,"orderBy":orderBy,"order":order,"filterName":filterName}
    api.list('factorialDesign','backend',params).then(res=>{
      setDATALIST(res.data.data)
      setTotal(res.data.total)
    })
  }

  useEffect(() => {
    getData(page,rowsPerPage,orderBy,order,filterName)
  },[control]); 

  const handleClick = (event, name) => {
    const selectedIndex = selected.indexOf(name);
    let newSelected = [];
    if (selectedIndex === -1) {
      newSelected = newSelected.concat(selected, name);
    } else if (selectedIndex === 0) {
      newSelected = newSelected.concat(selected.slice(1));
    } else if (selectedIndex === selected.length - 1) {
      newSelected = newSelected.concat(selected.slice(0, -1));
    } else if (selectedIndex > 0) {
      newSelected = newSelected.concat(
        selected.slice(0, selectedIndex),
        selected.slice(selectedIndex + 1)
      );
    }
    setSelected(newSelected);
  };

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
    setControl(!control)
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
    setControl(!control)
  };

  const handleFilterByName = (event) => {
    setFilterName(event.target.value);
    setControl(!control)
  };

  const emptyRows = page > 0 ? Math.max(0, rowsPerPage - DATALIST.length) : 0;

  return (
    <Page title="Use Cases | Orama Framework">
      <Container>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={5}>
          <PageTitle
            section="factorialDesigns"
            info={{
              title: 'Factorial Designs',
              purpose:
                'Factorial Designs let you run structured statistical experiments (2^k factorial analysis) across multiple factor combinations (such as providers, memory sizes, or workloads) to identify which factors have the greatest impact on performance.',
              operations: [
                { name: 'New Design', description: 'Define factors, levels, and associated benchmarks to build a factorial experiment.' },
                { name: 'Search', description: 'Filter factorial designs by name.' },
                { name: 'Analysis', description: 'Open the statistical analysis view (via the row menu ⋮) with effect charts, ANOVA/variation breakdown, high-resolution chart downloads, and full JSON export.' },
                { name: 'Edit / Delete', description: 'Update the factorial design configuration or remove it from the row menu (⋮).' }
              ],
              tip: 'Use Factorial Designs after running your individual Benchmarks to statistically compare how much each factor contributes to response time variation.'
            }}
          >
            Factorial Designs ({total})
          </PageTitle>

          <Stack direction="row" spacing={1.5} alignItems="center">
            <ViewModeToggle value={viewMode} onChange={handleViewModeChange} />
            <Button
              variant="contained"
              component={RouterLink}
              to="create"
              startIcon={<Icon icon={plusFill} />}
            >
              New Design
            </Button>
          </Stack>
        </Stack>

        <Card>
          <FactorialDesignListToolbar
            numSelected={selected.length}
            filterName={filterName}
            onFilterName={handleFilterByName}
            getData={getData}
          />
         
          {viewMode === 'table' ? (
            <Scrollbar>
              <TableContainer sx={{ minWidth: 800 }}>
                <Table>
                  <FactorialDesignListHead
                    order={order}
                    orderBy={orderBy}
                    headLabel={TABLE_HEAD}
                    rowCount={DATALIST.length}
                    numSelected={selected.length}
                    onRequestSort={handleRequestSort}
                    onSelectAllClick={handleSelectAllClick}
                  />
                  <TableBody>
                    {DATALIST.length > 0 && DATALIST.map((row) => {
                      const { id, name, date, benchmarks } = row;
                      const isItemSelected = selected.indexOf(name) !== -1;
                      const countBenchmarks = (benchmarks.list && Object.values(benchmarks.list).length > 0)
                        ? Object.values(benchmarks.list).reduce((sum, r) => (r ? sum + 1 : sum), 0)
                        : 0;
                      return (
                        <TableRow
                          hover
                          key={id}
                          tabIndex={-1}
                          role="checkbox"
                          selected={isItemSelected}
                          aria-checked={isItemSelected}
                        >
                          <TableCell component="th" scope="row">
                            <Typography variant="subtitle2" noWrap>{id}</Typography>
                          </TableCell>
                          <TableCell align="left">{name}</TableCell>
                          <TableCell align="left">{moment(date).format('YYYY-MM-DD HH:mm:ss')}</TableCell>
                          <TableCell align="left">
                            <Chip size="small" color={countBenchmarks === 2 ? 'success' : 'default'} variant="outlined" label={`${countBenchmarks} benchmarks`} />
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                              <Tooltip title="Open Statistical Analysis">
                                <span>
                                  <IconButton
                                    size="small"
                                    color="info"
                                    disabled={countBenchmarks < 2}
                                    component={RouterLink}
                                    to={`/dashboard/factorialDesigns/${id}/analysis`}
                                  >
                                    <Icon icon={barChartFill} width={20} height={20} />
                                  </IconButton>
                                </span>
                              </Tooltip>
                              <Tooltip title="Edit Design">
                                <IconButton
                                  size="small"
                                  color="primary"
                                  component={RouterLink}
                                  to={`/dashboard/factorialDesigns/${id}`}
                                >
                                  <Icon icon={editFill} width={20} height={20} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Delete Design">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => setConfirmDelete({ open: true, row })}
                                >
                                  <Icon icon={trash2Outline} width={20} height={20} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {emptyRows > 0 && (
                      <TableRow style={{ height: 53 * emptyRows }}>
                        <TableCell colSpan={5} />
                      </TableRow>
                    )}
                  </TableBody>
                  {!DATALIST.length > 0 && (
                    <TableBody>
                      <TableRow>
                        <TableCell align="center" colSpan={5} sx={{ py: 3 }}>
                          <SearchNotFound
                            searchQuery={filterName || ''}
                            hasFilters={Boolean(filterName && filterName.trim())}
                          />
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  )}
                </Table>
              </TableContainer>
            </Scrollbar>
          ) : (
            <Box sx={{ p: 2.5 }}>
              {DATALIST.length === 0 ? (
                <SearchNotFound
                  searchQuery={filterName || ''}
                  hasFilters={Boolean(filterName && filterName.trim())}
                />
              ) : (
                <Grid container spacing={2.5}>
                  {DATALIST.map((row) => {
                    const { id, name, date, benchmarks } = row;
                    const countBenchmarks = (benchmarks.list && Object.values(benchmarks.list).length > 0)
                      ? Object.values(benchmarks.list).reduce((sum, r) => (r ? sum + 1 : sum), 0)
                      : 0;
                    return (
                      <Grid item xs={12} md={6} key={id}>
                        <Card variant="outlined" sx={{ height: '100%' }}>
                          <CardContent>
                            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" mb={1.5}>
                              <Stack direction="row" spacing={1.25} alignItems="center">
                                <Chip size="small" color="secondary" label="2²" sx={{ fontWeight: 700 }} />
                                <Typography variant="subtitle1">{name}</Typography>
                              </Stack>
                              <Chip size="small" variant="outlined" label={`#${id}`} />
                            </Stack>
                            <Stack direction="row" spacing={1} mb={2} flexWrap="wrap">
                              <Chip size="small" color={countBenchmarks === 2 ? 'success' : 'warning'} variant="outlined" label={`${countBenchmarks} benchmarks`} />
                              <Chip size="small" variant="outlined" label={moment(date).format('YYYY-MM-DD HH:mm')} />
                            </Stack>
                            <Stack direction="row" spacing={1} justifyContent="flex-end" flexWrap="wrap">
                              <Button
                                size="small"
                                variant="contained"
                                color="info"
                                disabled={countBenchmarks < 2}
                                component={RouterLink}
                                to={`/dashboard/factorialDesigns/${id}/analysis`}
                                startIcon={<Icon icon={barChartFill} />}
                              >
                                Analysis
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="primary"
                                component={RouterLink}
                                to={`/dashboard/factorialDesigns/${id}`}
                                startIcon={<Icon icon={editFill} />}
                              >
                                Edit
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                startIcon={<Icon icon={trash2Outline} />}
                                onClick={() => setConfirmDelete({ open: true, row })}
                              >
                                Delete
                              </Button>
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
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        </Card>
      </Container>
      <ConfirmDialog
        open={confirmDelete.open}
        title="Delete Factorial Design"
        description={`Are you sure you want to delete factorial design "${confirmDelete.row?.name || ''}"?`}
        confirmLabel="Delete"
        color="error"
        loading={deleting}
        onClose={() => setConfirmDelete({ open: false, row: null })}
        onConfirm={handleConfirmDelete}
      />
    </Page>
  );
}
export default withSnackbar(FactorialDesign)
