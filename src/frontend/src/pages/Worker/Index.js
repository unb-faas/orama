import { filter } from 'lodash';
import { Icon } from '@iconify/react';
import { sentenceCase } from 'change-case';
import { useState, useEffect } from 'react';
import plusFill from '@iconify/icons-eva/plus-fill';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import { Link as RouterLink } from 'react-router-dom';
// material
import {
  Box,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  Switch,
  FormControlLabel,
  Table,
  Stack,
  Avatar,
  Button,
  Checkbox,
  TableRow,
  TableBody,
  TableCell,
  Container,
  Tooltip,
  Typography,
  TableContainer,
  TablePagination
} from '@mui/material';
// components
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import Label from '../../components/Label';
import Scrollbar from '../../components/Scrollbar';
import SearchNotFound from '../../components/SearchNotFound';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ConfirmDialog from '../../components/ConfirmDialog';
import { WorkerListHead, WorkerListToolbar, WorkerMoreMenu } from '../../components/_dashboard/worker';
import { withSnackbar } from '../../hooks/withSnackbar';


import {api} from '../../services';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
  { id: 'id', label: 'Id', alignRight: false , sx: { display: { xs: 'none', xl: 'table-cell' } }},
  { id: 'name', label: 'Name', alignRight: false },
  { id: 'uuid', label: 'UUID', alignRight: false },
  { id: 'health', label: 'Health', alignRight: false },
  { id: 'role', label: 'Role', alignRight: false , sx: { display: { xs: 'none', xl: 'table-cell' } }},
  { id: 'active', label: 'Active', alignRight: false },
  { id: 'created_at', label: 'Created at', alignRight: false , sx: { display: { xs: 'none', xl: 'table-cell' } }},
  { id: 'last_up_at', label: 'Last UP at', alignRight: false },
  { id: '' }
];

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

function getComparator(order, orderBy) {
  return order === 'desc'
    ? (a, b) => descendingComparator(a, b, orderBy)
    : (a, b) => -descendingComparator(a, b, orderBy);
}

function applySortFilter(array, comparator, query) {
  const stabilizedThis = array.map((el, index) => [el, index]);
  stabilizedThis.sort((a, b) => {
    const order = comparator(a[0], b[0]);
    if (order !== 0) return order;
    return a[1] - b[1];
  });
  if (query) {
    return filter(array, (_data) => _data.name.toLowerCase().indexOf(query.toLowerCase()) !== -1);
  }
  return stabilizedThis.map((el) => el[0]);
}

const Workers = (props) => {
  const [control, setControl] = useState(true);
  const [page, setPage] = useState(0);
  const [order, setOrder] = useState(localStorage.getItem('worker-order') ? localStorage.getItem('worker-order') : 'asc');
  const [selected, setSelected] = useState([]);
  const [orderBy, setOrderBy] = useState(localStorage.getItem('worker-order-by') ? localStorage.getItem('worker-order-by') : 'name');
  const [filterName, setFilterName] = useState(localStorage.getItem('worker-search'));
  const [rowsPerPage, setRowsPerPage] = useState(localStorage.getItem('worker-rows-per-page') ? localStorage.getItem('worker-rows-per-page') : 5);
  const [DATALIST, setDATALIST] = useState([]);
  const [total, setTotal] = useState(0);
  const [viewMode, handleViewModeChange] = useViewMode('orama-view-workers', 'cards');
  const [confirmDelete, setConfirmDelete] = useState({ open: false, row: null });
  const [deleting, setDeleting] = useState(false);

  const handleToggleActive = async (row) => {
    const nextActive = parseInt(row.active, 10) === 1 ? 0 : 1;
    try {
      const res = await api.put(`worker/${row.id}`, { ...row, active: nextActive });
      if (res) {
        props.showMessageSuccess(`Worker "${row.name}" ${nextActive ? 'activated' : 'deactivated'}.`);
        getData(page, rowsPerPage, orderBy, order, filterName);
      } else {
        props.showMessageError('Failed to update worker status.');
      }
    } catch (e) {
      props.showMessageError(`Failed to update worker status: ${e}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete.row) return;
    setDeleting(true);
    try {
      await api.remove(`worker/${confirmDelete.row.id}`);
      props.showMessageSuccess('Worker deleted.');
      setConfirmDelete({ open: false, row: null });
      getData(page, rowsPerPage, orderBy, order, filterName);
    } catch (e) {
      props.showMessageError(`Failed to delete worker: ${e}`);
    } finally {
      setDeleting(false);
    }
  };


  

  const handleRequestSort = (event, property) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
    localStorage.setItem('worker-order', isAsc ? 'desc' : 'asc');
    localStorage.setItem('worker-order-by', property);
    setControl(!control)
  };

  const getData = (page,rowsPerPage,orderBy,order,filterName) =>{
    const params = {page,size:rowsPerPage,"orderBy":orderBy,"order":order,"filterName":filterName}
    api.list('worker','backend',params).then(res=>{
      setDATALIST(res.data.data)
      setTotal(res.data.total)
    }).catch(e=>{
      props.showMessageError(`Request failed ${e}`)
    })
  }

  useEffect(() => {
    getData(page,rowsPerPage,orderBy,order,filterName)
    const interval=setInterval(getData,5000,page,rowsPerPage,orderBy,order,filterName)
    return()=>clearInterval(interval)
  },[control]);

  const handleSelectAllClick = (event) => {
    if (event.target.checked) {
      const newSelecteds = DATALIST.map((n) => n.id);
      setSelected(newSelecteds);
      return;
    }
    setSelected([]);
  };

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
    localStorage.setItem('worker-page', event.target.value);
    setPage(newPage);
    getData(newPage,rowsPerPage)
    setControl(!control)
  };

  const handleChangeRowsPerPage = (event) => {
    localStorage.setItem('worker-rows-per-page', parseInt(event.target.value,10));
    getData(0,parseInt(event.target.value, 10))
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
    setControl(!control)
  };

  const handleFilterByName = (event) => {
    localStorage.setItem('worker-search', event.target.value);
    setFilterName(event.target.value);
    setPage(0);
    setControl(!control)
  };

  const emptyRows = page > 0 ? Math.max(0, rowsPerPage - DATALIST.length) : 0;

  const filteredWorkers = applySortFilter(DATALIST, getComparator(order, orderBy), filterName);

  const isWorkersNotFound = filteredWorkers.length === 0;



  return (
    <Page title="Workers | Orama Framework">
      <Container>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={5}>
          <PageTitle
            section="workers"
            info={{
              title: 'Workers',
              purpose:
                'Workers are the distributed load-generator nodes (e.g., JMeter worker containers) responsible for executing benchmark requests against your deployed serverless functions and reporting performance metrics.',
              operations: [
                { name: 'Search', description: 'Filter workers by name or host.' },
                { name: 'Status Check', description: 'Monitor whether each worker is active and reachable/healthy before running benchmarks.' },
                { name: 'Activate / Deactivate / Delete', description: 'Manage worker availability or remove offline workers from the row menu (⋮).' }
              ],
              tip: 'At least one active and healthy Worker is required to start any Benchmark execution.'
            }}
          >
            Workers ({total})
          </PageTitle>
          <ViewModeToggle value={viewMode} onChange={handleViewModeChange} />
        </Stack>

        <Card>
          <WorkerListToolbar
            numSelected={selected.length}
            filterName={filterName}
            onFilterName={handleFilterByName}
            selected={selected}
            getData={getData}
            setSelected={setSelected}
          />
          {viewMode === 'table' ? (
            <Scrollbar>
              <TableContainer sx={{ minWidth: 800 }}>
                <Table>
                  <WorkerListHead
                    order={order}
                    orderBy={orderBy}
                    headLabel={TABLE_HEAD}
                    rowCount={DATALIST.length}
                    numSelected={selected.length}
                    onRequestSort={handleRequestSort}
                    onSelectAllClick={handleSelectAllClick}
                    props={props}
                  />
                  <TableBody>
                    {DATALIST.length > 0 && DATALIST.map((row) => {
                      const { id, name, uuid, created_at, last_up_at, role, active, health } = row;
                      const isItemSelected = selected.indexOf(id) !== -1;
                      const roleDescription = role === 1 ? 'orchestrator' : role === 0 ? 'benchmarker' : '';

                      return (
                        <TableRow
                          hover
                          key={id}
                          tabIndex={-1}
                          role="checkbox"
                          selected={isItemSelected}
                          aria-checked={isItemSelected}
                        >
                          <TableCell padding="checkbox">
                            <Checkbox
                              checked={isItemSelected}
                              onChange={(event) => handleClick(event, id)}
                            />
                          </TableCell>
                          <TableCell component="th" scope="row" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>
                            <Typography variant="subtitle2" noWrap>{id}</Typography>
                          </TableCell>
                          <TableCell align="left">{name}</TableCell>
                          <TableCell align="left">
                            <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{uuid}</Typography>
                          </TableCell>
                          <TableCell align="left">
                            <Chip size="small" color={health ? 'success' : 'error'} label={health ? 'Healthy' : 'Offline'} />
                          </TableCell>
                          <TableCell align="left" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>
                            <Chip size="small" variant="outlined" label={roleDescription || 'worker'} />
                          </TableCell>
                          <TableCell align="left">
                            <Tooltip title={active ? 'Deactivate worker' : 'Activate worker'}>
                              <Switch
                                size="small"
                                checked={parseInt(active, 10) === 1}
                                onChange={() => handleToggleActive(row)}
                              />
                            </Tooltip>
                          </TableCell>
                          <TableCell align="left" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>{created_at}</TableCell>
                          <TableCell align="left">{last_up_at}</TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                              <Tooltip title="Delete Worker">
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
                        <TableCell colSpan={10} />
                      </TableRow>
                    )}
                  </TableBody>
                  {!DATALIST.length > 0 && (
                    <TableBody>
                      <TableRow>
                        <TableCell align="center" colSpan={10} sx={{ py: 3 }}>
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
                <>
                  <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
                    <Checkbox
                      size="small"
                      indeterminate={selected.length > 0 && selected.length < DATALIST.length}
                      checked={DATALIST.length > 0 && selected.length === DATALIST.length}
                      onChange={handleSelectAllClick}
                    />
                    <Typography variant="body2" color="text.secondary">
                      Select all visible ({DATALIST.length})
                    </Typography>
                  </Stack>
                  <Grid container spacing={2.5}>
                    {DATALIST.map((row) => {
                      const { id, name, uuid, last_up_at, role, active, health } = row;
                      const isHealthy = Boolean(health && active);
                      const roleLabel = role === 1 ? 'Orchestrator' : 'Benchmarker';
                      const isItemSelected = selected.indexOf(id) !== -1;
                      return (
                        <Grid item xs={12} sm={6} md={4} key={id}>
                          <Card
                            variant="outlined"
                            sx={{
                              borderLeft: 4,
                              borderLeftColor: isHealthy ? 'success.main' : 'error.main',
                              borderColor: isItemSelected ? 'primary.main' : undefined,
                              boxShadow: isItemSelected ? 2 : 0,
                              height: '100%'
                            }}
                          >
                            <CardContent>
                              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
                                <Stack direction="row" alignItems="center" spacing={0.5} minWidth={0}>
                                  <Checkbox
                                    size="small"
                                    checked={isItemSelected}
                                    onChange={(event) => handleClick(event, id)}
                                  />
                                  <Box
                                    sx={{
                                      width: 10,
                                      height: 10,
                                      borderRadius: '50%',
                                      bgcolor: isHealthy ? 'success.main' : 'error.main',
                                      flexShrink: 0
                                    }}
                                  />
                                  <Typography variant="subtitle1" noWrap>{name}</Typography>
                                </Stack>
                                <Chip size="small" color={isHealthy ? 'success' : 'error'} label={isHealthy ? 'Online' : 'Offline'} />
                              </Stack>
                            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', display: 'block', mb: 1.5 }} noWrap>
                              UUID: {uuid}
                            </Typography>
                            <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                              <Stack direction="row" spacing={0.75} alignItems="center">
                                <Chip size="small" variant="outlined" label={roleLabel} />
                                <FormControlLabel
                                  sx={{ ml: 0 }}
                                  control={
                                    <Switch
                                      size="small"
                                      checked={parseInt(active, 10) === 1}
                                      onChange={() => handleToggleActive(row)}
                                    />
                                  }
                                  label={<Typography variant="caption">{active ? 'Active' : 'Inactive'}</Typography>}
                                />
                              </Stack>
                              <Button
                                size="small"
                                color="error"
                                variant="outlined"
                                startIcon={<Icon icon={trash2Outline} />}
                                onClick={() => setConfirmDelete({ open: true, row })}
                              >
                                Delete
                              </Button>
                            </Stack>
                            {last_up_at && (
                              <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>
                                Last heartbeat: {last_up_at}
                              </Typography>
                            )}
                          </CardContent>
                        </Card>
                      </Grid>
                    );
                  })}
                </Grid>
                </>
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
        title="Delete Worker"
        description={`Are you sure you want to remove worker "${confirmDelete.row?.name || ''}"?`}
        confirmLabel="Delete"
        color="error"
        loading={deleting}
        onClose={() => setConfirmDelete({ open: false, row: null })}
        onConfirm={handleConfirmDelete}
      />
    </Page>
  );
}

export default withSnackbar(Workers)
