import { filter } from 'lodash';
import { Icon } from '@iconify/react';
import { sentenceCase } from 'change-case';
import { useState, useEffect } from 'react';
import plusFill from '@iconify/icons-eva/plus-fill';
import editFill from '@iconify/icons-eva/edit-fill';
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
import { ProviderListHead, ProviderListToolbar, ProviderMoreMenu } from '../../components/_dashboard/provider';
import { withSnackbar } from '../../hooks/withSnackbar';


import {api} from '../../services';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
  { id: 'id', label: 'Id', alignRight: false },
  { id: 'name', label: 'Name', alignRight: false },
  { id: 'acronym', label: 'Acronym', alignRight: false },
  { id: 'active', label: 'Active', alignRight: false },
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

const Providers = (props) => {
  const [control, setControl] = useState(true);
  const [page, setPage] = useState(0);
  const [order, setOrder] = useState(localStorage.getItem('provider-order') ? localStorage.getItem('provider-order') : 'asc');
  const [selected, setSelected] = useState([]);
  const [orderBy, setOrderBy] = useState(localStorage.getItem('provider-order-by') ? localStorage.getItem('provider-order-by') : 'name');
  const [filterName, setFilterName] = useState(localStorage.getItem('provider-search'));
  const [rowsPerPage, setRowsPerPage] = useState(localStorage.getItem('provider-rows-per-page') ? localStorage.getItem('provider-rows-per-page') : 5);
  const [DATALIST, setDATALIST] = useState([]);
  const [total, setTotal] = useState(0);
  const [viewMode, handleViewModeChange] = useViewMode('orama-view-providers', 'cards');
  const [confirmDelete, setConfirmDelete] = useState({ open: false, row: null });
  const [deleting, setDeleting] = useState(false);

  const PROVIDER_COLORS = {
    aws: '#FF9900',
    gcp: '#4285F4',
    azure: '#0078D4',
    alibaba: '#FF6A00',
    ibm: '#0F62FE'
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete.row) return;
    setDeleting(true);
    try {
      await api.remove(`provider/${confirmDelete.row.id}`);
      props.showMessageSuccess('Provider deleted.');
      setConfirmDelete({ open: false, row: null });
      getData(page, rowsPerPage, orderBy, order, filterName);
    } catch (e) {
      props.showMessageError(`Failed to delete provider: ${e}`);
    } finally {
      setDeleting(false);
    }
  };


  

  const handleRequestSort = (event, property) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
    localStorage.setItem('provider-order', isAsc ? 'desc' : 'asc');
    localStorage.setItem('provider-order-by', property);
    setControl(!control)
  };

  const getData = (page,rowsPerPage,orderBy,order,filterName) =>{
    const params = {page,size:rowsPerPage,"orderBy":orderBy,"order":order,"filterName":filterName}
    api.list('provider','backend',params).then(res=>{
      setDATALIST(res.data.data)
      setTotal(res.data.total)
    }).catch(e=>{
      props.showMessageError(`Request failed ${e}`)
    })
  }

  useEffect(() => {
    getData(page,rowsPerPage,orderBy,order,filterName)
  },[control]);

  const handleSelectAllClick = (event) => {
    if (event.target.checked) {
      const newSelecteds = DATALIST.map((n) => n.name);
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
    localStorage.setItem('provider-page', event.target.value);
    setPage(newPage);
    getData(newPage,rowsPerPage)
    setControl(!control)
  };

  const handleChangeRowsPerPage = (event) => {
    localStorage.setItem('provider-rows-per-page', parseInt(event.target.value,10));
    getData(0,parseInt(event.target.value, 10))
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
    setControl(!control)
  };

  const handleFilterByName = (event) => {
    localStorage.setItem('provider-search', event.target.value);
    setFilterName(event.target.value);
    setPage(0);
    setControl(!control)
  };

  const emptyRows = page > 0 ? Math.max(0, rowsPerPage - DATALIST.length) : 0;

  const filteredProviders = applySortFilter(DATALIST, getComparator(order, orderBy), filterName);

  const isProvidersNotFound = filteredProviders.length === 0;



  return (
    <Page title="Providers | Orama Framework">
      <Container>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={5}>
          <PageTitle
            section="providers"
            info={{
              title: 'Providers',
              purpose:
                'Providers represent the cloud platforms (such as AWS, Google Cloud, Microsoft Azure, IBM Cloud, or Alibaba Cloud) where your serverless Use Cases are deployed and benchmarked, along with their pricing models for cost estimation.',
              operations: [
                { name: 'New Provider', description: 'Register a new cloud provider, set its acronym, active status, and configure its pricing model.' },
                { name: 'Search', description: 'Filter providers by name.' },
                { name: 'Edit / Delete', description: 'Use the row action menu (⋮) to update provider details and pricing or remove unused providers.' }
              ],
              tip: 'Start here: make sure the cloud providers you plan to test are active and have their credentials configured in the environment before provisioning Use Cases.'
            }}
          >
            Providers ({total})
          </PageTitle>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <ViewModeToggle value={viewMode} onChange={handleViewModeChange} />
            <Button
              variant="contained"
              component={RouterLink}
              to="create"
              startIcon={<Icon icon={plusFill} />}
            >
              New Provider
            </Button>
          </Stack>
        </Stack>

        <Card>
          <ProviderListToolbar
            numSelected={selected.length}
            filterName={filterName}
            onFilterName={handleFilterByName}
          />
          {viewMode === 'table' ? (
            <Scrollbar>
              <TableContainer sx={{ minWidth: 800 }}>
                <Table>
                  <ProviderListHead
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
                      const { id, name, active, acronym } = row;
                      const isItemSelected = selected.indexOf(name) !== -1;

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
                          <TableCell align="left">
                            <Chip size="small" variant="outlined" label={(acronym || '').toUpperCase()} />
                          </TableCell>
                          <TableCell align="left">
                            <Chip size="small" color={active ? 'success' : 'default'} label={active ? 'Active' : 'Inactive'} />
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                              <Tooltip title="Edit Provider">
                                <IconButton
                                  size="small"
                                  color="primary"
                                  component={RouterLink}
                                  to={`/dashboard/providers/${id}`}
                                >
                                  <Icon icon={editFill} width={20} height={20} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Delete Provider">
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
                    const { id, name, active, acronym, costs } = row;
                    const brandColor = PROVIDER_COLORS[(acronym || '').toLowerCase()] || '#FF6B00';
                    const hasCosts = costs && typeof costs === 'object' && Object.keys(costs).length > 0;
                    return (
                      <Grid item xs={12} sm={6} md={4} key={id}>
                        <Card variant="outlined" sx={{ overflow: 'hidden', height: '100%' }}>
                          <Box
                            sx={{
                              px: 2.5,
                              py: 1.5,
                              bgcolor: brandColor,
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between'
                            }}
                          >
                            <Typography variant="h6">{(acronym || '').toUpperCase()}</Typography>
                            <Chip
                              size="small"
                              label={active ? 'Active' : 'Inactive'}
                              sx={{ bgcolor: 'rgba(255,255,255,0.22)', color: '#fff', fontWeight: 700 }}
                            />
                          </Box>
                          <CardContent>
                            <Typography variant="subtitle1" gutterBottom>{name}</Typography>
                            <Stack direction="row" spacing={1} mb={2} flexWrap="wrap">
                              <Chip size="small" variant="outlined" label={`ID #${id}`} />
                              <Chip
                                size="small"
                                color={hasCosts ? 'info' : 'default'}
                                variant="outlined"
                                label={hasCosts ? 'Pricing configured' : 'No pricing'}
                              />
                            </Stack>
                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                              <Button
                                size="small"
                                variant="outlined"
                                color="primary"
                                component={RouterLink}
                                to={`/dashboard/providers/${id}`}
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
        title="Delete Provider"
        description={`Are you sure you want to delete provider "${confirmDelete.row?.name || ''}"?`}
        confirmLabel="Delete"
        color="error"
        loading={deleting}
        onClose={() => setConfirmDelete({ open: false, row: null })}
        onConfirm={handleConfirmDelete}
      />
    </Page>
  );
}

export default withSnackbar(Providers)
