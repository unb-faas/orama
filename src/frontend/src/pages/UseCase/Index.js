import { filter } from 'lodash';
import { Icon } from '@iconify/react';
import linkIcon from '@iconify/icons-bi/link';
import React, { useState, useEffect, useRef } from 'react';
import plusFill from '@iconify/icons-eva/plus-fill';
import checkCircleFilled from '@iconify/icons-ant-design/check-circle-filled';
import outlineCancel from '@iconify/icons-ic/outline-cancel';
import alertTriangleOutline from '@iconify/icons-eva/alert-triangle-outline';
import outlineTerminal from '@iconify/icons-ic/outline-terminal';
import cloudUploadOutline from '@iconify/icons-eva/cloud-upload-outline';
import cloudDownloadOutline from '@iconify/icons-eva/cloud-download-outline';
import editFill from '@iconify/icons-eva/edit-fill';
import refreshOutline from '@iconify/icons-eva/refresh-outline';
import closeOutline from '@iconify/icons-eva/close-outline';
import { Link as RouterLink } from 'react-router-dom';
import Modal from '@mui/material/Modal';

// material
import {
  Card,
  CardContent,
  Table,
  Stack,
  Box,
  Chip,
  Grid,
  Button,
  Checkbox,
  TableRow,
  TableBody,
  TableCell,
  Container,
  Typography,
  TableContainer,
  TablePagination,
  CircularProgress,
  Link as Links,
  Tooltip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert
} from '@mui/material';
// components
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import Scrollbar from '../../components/Scrollbar';
import SearchNotFound from '../../components/SearchNotFound';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ConfirmDialog from '../../components/ConfirmDialog';
import UseCaseTypesDialog from '../../components/UseCaseTypesDialog';
import { UseCaseListHead, UseCaseListToolbar, UseCaseMoreMenu } from '../../components/_dashboard/usecase';
import {api} from '../../services';
import { withSnackbar } from '../../hooks/withSnackbar';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
  { id: 'id', label: 'Id', alignRight: false , sx: { display: { xs: 'none', xl: 'table-cell' } }},
  { id: 'name', label: 'Name', alignRight: false },
  { id: 'acronym', label: 'Acronym', alignRight: false, sx: { display: { xs: 'none', xl: 'table-cell' } } },
  { id: 'provider', label: 'Provider', alignRight: false },
  { id: 'active', label: 'Active', alignRight: false , sx: { display: { xs: 'none', xl: 'table-cell' } }},
  { id: 'provisionable', label: 'Provisionable', alignRight: false , sx: { display: { xs: 'none', xl: 'table-cell' } }},
  { id: 'infrastructure', label: 'Infrastructure', alignRight: false, sortable: false },
  { id: 'urls', label: 'Urls', alignRight: false, sortable: false },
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

const UseCases = (props) => {
  const [control, setControl] = useState(true);
  const [page, setPage] = useState(0);
  const [order, setOrder] = useState(localStorage.getItem('usecase-order') ? localStorage.getItem('usecase-order') : 'asc');
  const [selected, setSelected] = useState([]);
  const [orderBy, setOrderBy] = useState(localStorage.getItem('usecase-order-by') ? localStorage.getItem('usecase-order-by') : 'name');
  const [filterName, setFilterName] = useState(localStorage.getItem('usecase-search'));
  const [rowsPerPage, setRowsPerPage] = useState(localStorage.getItem('usecase-rows-per-page') ? localStorage.getItem('usecase-rows-per-page') : 5);
  const [DATALIST, setDATALIST] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [total, setTotal] = useState(0);
  const [providers, setProviders] = useState([]);
  const [filterProvider, setFilterProvider] = useState(() => {
    try {
      const saved = localStorage.getItem('usecase-filter-providers');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [filterStatuses, setFilterStatuses] = useState(() => {
    try {
      const saved = localStorage.getItem('usecase-filter-statuses');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [errorModal, setErrorModal] = useState({
    open: false,
    title: '',
    message: ''
  });
  const [clearModal, setClearModal] = useState({
    open: false,
    row: null
  });
  const [clearingProvision, setClearingProvision] = useState(false);
  const [openTypesDialog, setOpenTypesDialog] = useState(false);
  const [viewMode, handleViewModeChange] = useViewMode('orama-view-usecases', 'cards');

  


  
  const handleRequestSort = (event, property) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
    localStorage.setItem('usecase-order', isAsc ? 'desc' : 'asc');
    localStorage.setItem('usecase-order-by', property);
    setControl(!control)
  };

  const handleSelectAllClick = (event) => {
    if (event.target.checked) {
      const newSelecteds = DATALIST.map((n) => n.id);
      setSelected(newSelecteds);
      return;
    }
    setSelected([]);
  };

  const getProviders = () => {
    api.list('provider', 'backend', { size: 100, active: 1 }).then((res) => {
      if (res && res.data && res.data.data) {
        setProviders(res.data.data);
      }
    });
  };

  const getData = (
    page,
    rowsPerPage,
    orderBy,
    order,
    filterName,
    providerIds = filterProvider,
    statusesFilter = filterStatuses
  ) => {
    const hasStatusFilter = Array.isArray(statusesFilter) && statusesFilter.length > 0;
    const params = {
      page: hasStatusFilter ? 0 : page,
      size: hasStatusFilter ? 2000 : rowsPerPage,
      orderBy,
      order,
      provider_active: 1,
      filterName
    };
    if (Array.isArray(providerIds) && providerIds.length > 0) {
      params.id_provider = providerIds.join(',');
    }
    api.list('usecase','backend',params).then(res=>{
      const usecaseList = res.data.data
      if (usecaseList){
        usecaseList.forEach(usecase=>{
          api.list(`status/${usecase.id}/${usecase.acronym}`,'orchestrator').then(res=>{
            if (res && res.data){
              const status = res.data
              setStatuses((prev) => ({ ...prev, [usecase.id]: status }))
            }
          })
        })
        setDATALIST(usecaseList)
        setTotal(res.data.total)
      }
    }).catch(e=>{
      props.showMessageError(`Request failed ${e}`)
    })
  }

  useEffect(() => {
    getProviders();
  }, []);

  useEffect(() => {
    getData(page,rowsPerPage,orderBy,order,filterName,filterProvider,filterStatuses)
    const interval=setInterval(getData, 5000, page, rowsPerPage, orderBy, order,filterName,filterProvider,filterStatuses)
    return()=>clearInterval(interval)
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
    localStorage.setItem('usecase-page', event.target.value);
    setPage(newPage);
    setControl(!control)
  };

  const handleChangeRowsPerPage = (event) => {
    localStorage.setItem('usecase-rows-per-page', parseInt(event.target.value,10));
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
    setControl(!control)
  };

  const handleFilterByName = (event) => {
    localStorage.setItem('usecase-search', event.target.value);
    setFilterName(event.target.value);
    setPage(0);
    setControl(!control)
  };

  const handleFilterByProvider = (event) => {
    const raw = typeof event.target.value === 'string' ? event.target.value.split(',') : event.target.value;
    let val = raw;
    if (raw.includes('__ALL__')) {
      const allIds = providers.map((p) => String(p.id));
      val = filterProvider.length === allIds.length ? [] : allIds;
    }
    localStorage.setItem('usecase-filter-providers', JSON.stringify(val));
    setFilterProvider(val);
    setPage(0);
    setControl(!control);
  };

  const handleFilterByStatuses = (event) => {
    const raw = typeof event.target.value === 'string' ? event.target.value.split(',') : event.target.value;
    let val = raw;
    if (raw.includes('__ALL__')) {
      const allStatuses = ['provisioned', 'running', 'error', 'unprovisioned'];
      val = filterStatuses.length === allStatuses.length ? [] : allStatuses;
    }
    localStorage.setItem('usecase-filter-statuses', JSON.stringify(val));
    setFilterStatuses(val);
    setPage(0);
    setControl(!control);
  };

  const handleClearFilters = () => {
    localStorage.setItem('usecase-search', '');
    localStorage.setItem('usecase-filter-providers', JSON.stringify([]));
    localStorage.setItem('usecase-filter-statuses', JSON.stringify([]));
    setFilterName('');
    setFilterProvider([]);
    setFilterStatuses([]);
    setPage(0);
    setControl(!control);
  };

  const handleProvision = async (id) => {
    const row = DATALIST.find((element) => element.id === id);
    if (!row) return;

    const providerMap = {
      aws: 'aws',
      gcp: 'gcp',
      azure: 'azure',
      alibaba: 'ali',
      ali: 'ali',
      ibm: 'ibm'
    };
    const providerKey = providerMap[(row.provider_acronym || '').toLowerCase()] || (row.provider_acronym || '').toLowerCase();

    try {
      const credRes = await api.get('credentials/status', 'orchestrator');
      const credInfo = credRes?.data?.[providerKey];
      if (credInfo && !credInfo.configured) {
        const missingList = (credInfo.missing || []).join(', ');
        props.showMessageError(`Missing credentials for ${credInfo.label}: ${missingList}`);
        setErrorModal({
          open: true,
          title: `Missing Credentials for ${credInfo.label}`,
          message: `Cannot provision "${row.name}" because the following required credentials are missing:\n\n- ${(credInfo.missing || []).join('\n- ')}\n\nPlease configure them in src/.env (and src/gcp.json for GCP) and restart the orchestrator container.`
        });
        return;
      }
    } catch (e) {
      // Fallback to orchestrator server-side validation if precheck fails
    }

    const params = row.parameters ? Object.keys(row.parameters).map(key => `${key}=${encodeURIComponent(row.parameters[key])}`).join('&') : null;
    api.get(`provision/${row.id}/${row.acronym}?${params}`, 'orchestrator')
      .catch(error => {
        props.showMessageError(`Provision error: ${error}`);
      })
      .then(res => {
        if (res) {
          props.showMessageSuccess('Provision requested');
        } else {
          props.showMessageError('Provision failed. Check provider credentials and orchestrator logs.');
        }
      });
  };

  const handleUnprovision = (id) =>{
    let row = null
    DATALIST.map(element=>{
      if(element.id===id){
        row = element
      }
      return element
    })
    const params = row.parameters ? Object.keys(row.parameters).map(key => `${key}=${encodeURIComponent(row.parameters[key])}`).join('&') : null
    api.get(`unprovision/${row.id}/${row.acronym}?${params}`,'orchestrator').then(res=>{
      if(res){
          props.showMessageSuccess("Unprovision requested")
        } else {
          props.showMessageError(`Unrovision failed: ${res}`)
        }
    })
  }

  const handleClearProvision = (row) => {
    setClearModal({ open: true, row });
  };

  const confirmClearProvision = async () => {
    const row = clearModal.row;
    if (!row) return;
    setClearingProvision(true);
    try {
      const res = await api.get(`clear-provision/${row.id}/${row.acronym}`, 'orchestrator');
      if (res) {
        setStatuses((prev) => ({
          ...prev,
          [row.id]: { status: 0, status_desc: 'Not provisioned' }
        }));
        props.showMessageSuccess('Provision artifacts cleared');
        setClearModal({ open: false, row: null });
        setControl((prev) => !prev);
      } else {
        props.showMessageError('Failed to clear provision artifacts');
      }
    } catch (error) {
      props.showMessageError(`Clear provision error: ${error}`);
    } finally {
      setClearingProvision(false);
    }
  };

  const matchesStatusFilter = (row) => {
    if (!filterStatuses || filterStatuses.length === 0) return true;
    if (parseInt(row.provisionable, 10) !== 1) return false;
    const statusCode = statuses[row.id] ? parseInt(statuses[row.id].status, 10) : 0;
    return (
      (filterStatuses.includes('provisioned') && statusCode === 2) ||
      (filterStatuses.includes('running') && (statusCode === 1 || statusCode === 3)) ||
      (filterStatuses.includes('error') && (statusCode === 5 || statusCode === 6)) ||
      (filterStatuses.includes('unprovisioned') && (statusCode === 0 || statusCode === 4))
    );
  };

  const hasStatusFilter = filterStatuses && filterStatuses.length > 0;
  const filteredRows = hasStatusFilter ? DATALIST.filter(matchesStatusFilter) : DATALIST;
  const visibleRows = hasStatusFilter
    ? filteredRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
    : filteredRows;
  const effectiveTotal = hasStatusFilter ? filteredRows.length : total;

  const emptyRows = page > 0 ? Math.max(0, rowsPerPage - visibleRows.length) : 0;

  const [openModalLog, setOpenModalLog] = useState();
  const [modalLogContent, setModalLogContent] = useState();
  const [modalLogInterval, setModalLogInterval] = useState();
  
  const fetchLogs = (id, usecase, type) =>{
    api.list(`getlog/${id}/${usecase}/${type}`,'orchestrator').then(res=>{
      if (res && res.data && res.data.content){
        setModalLogContent(res.data.content.split('\n').reverse().map(str => <p>{str}</p>))
      }
    })
  }

  const startLogCapture = (id, usecase, type) =>{
    const intervalTimer = setInterval(fetchLogs, 2000, id, usecase, type);
    setModalLogInterval(intervalTimer)
    return()=>clearInterval(intervalTimer)
  }

  const handleOpenModalLog = (id, usecase, type) =>  {
    setModalLogContent("")
    startLogCapture(id, usecase, type)
    setOpenModalLog(true);
  }

  const handleCloseModalLog = () => {
    clearInterval(modalLogInterval)
    setModalLogInterval(null)
    setOpenModalLog(false);
  }

  const style = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '80%',
    height:'90%',
    bgcolor: 'black',
    color: 'white',
    border: '2px solid #000',
    boxShadow: 24,
    overflow: 'scroll',
    p: 4,
  };
  return (
    <Page title="Use Cases | Orama Framework">
      <Container>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={5}>
          <PageTitle
            section="usecases"
            info={{
              title: 'Use Cases',
              purpose:
                'Use Cases are the serverless applications and workloads (e.g., compute, storage, or database operations) deployed via Terraform blueprints to a cloud provider so they can be benchmarked.',
              operations: [
                { name: 'New Use Case', description: 'Create a new Use Case linked to a Provider, specifying its blueprint acronym, parameters (JSON), and endpoint URLs.' },
                { name: 'Filter', description: 'Filter by name, Provider, or Infrastructure status (Provisioned, Running, Error, Unprovisioned).' },
                { name: 'Provision / Unprovision', description: 'Deploy or destroy the cloud infrastructure automatically using Terraform (available in the row menu ⋮ or toolbar for selected items).' },
                { name: 'View Log & Error Details', description: 'Click the terminal or warning icon next to the status chip to inspect live Terraform logs or error messages.' },
                { name: 'Clear Provision', description: 'Reset local provisioning state and logs if needed (remember to check your cloud console for any leftover resources).' },
                { name: 'Get Metrics / Edit / Delete', description: 'Open provider metrics links, edit configuration/parameters, or remove a Use Case from the row menu (⋮).' }
              ],
              tip: 'A provisionable Use Case must reach the "Provisioned" status with valid endpoint URLs before its Benchmarks can be executed.'
            }}
          >
            Use Cases ({effectiveTotal})
          </PageTitle>

          <Stack direction="row" spacing={1.5} alignItems="center">
            <ViewModeToggle value={viewMode} onChange={handleViewModeChange} />
            <Button
              variant="outlined"
              onClick={() => setOpenTypesDialog(true)}
            >
              Manage Types
            </Button>
            <Button
              variant="contained"
              component={RouterLink}
              to="create"
              startIcon={<Icon icon={plusFill} />}
            >
              New Use Case
            </Button>
          </Stack>
        </Stack>

        <Card>
          <UseCaseListToolbar
            numSelected={selected.length}
            filterName={filterName}
            onFilterName={handleFilterByName}
            providers={providers}
            filterProvider={filterProvider}
            onFilterProvider={handleFilterByProvider}
            filterStatuses={filterStatuses}
            onFilterStatuses={handleFilterByStatuses}
            onClearFilters={handleClearFilters}
            getData={getData}
            handleProvision={handleProvision}
            handleUnprovision={handleUnprovision}
            selected={selected}
            setSelected={setSelected}
          />
          {viewMode === 'table' ? (
          <Scrollbar>
            <TableContainer sx={{ minWidth: 800 }}>
              <Table>
                <UseCaseListHead
                  order={order}
                  orderBy={orderBy}
                  headLabel={TABLE_HEAD}
                  rowCount={visibleRows.length}
                  numSelected={selected.length}
                  onRequestSort={handleRequestSort}
                  onSelectAllClick={handleSelectAllClick}
                />
                <TableBody>
                  {visibleRows.length > 0 && visibleRows
                    .map((row) => {
                      const { id, name, active, acronym, provider_acronym, provisionable, urls} = row;
                      const isItemSelected = selected.indexOf(id) !== -1;
                      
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
                          <TableCell component="th" scope="row" padding="none" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>
                            <Stack direction="row" alignItems="center" spacing={2}>
                              <Typography variant="subtitle2" noWrap>
                                {id}
                              </Typography>
                            </Stack>
                          </TableCell>
                          <TableCell align="left">{name}</TableCell>
                          <TableCell align="left" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>{acronym}</TableCell>
                          <TableCell align="left">{provider_acronym}</TableCell>
                          <TableCell align="left" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>{active ? 'Yes' : 'No'}</TableCell>
                          <TableCell align="left" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>{provisionable ? 'Yes' : 'No'}</TableCell>
                          <TableCell align="left">
                            {parseInt(provisionable, 10) === 1 ? (
                              <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
                                {(() => {
                                  const st = statuses[id];
                                  const code = st ? parseInt(st.status, 10) : 0;
                                  const desc = st ? st.status_desc : 'Not provisioned';
                                  const errMsg = st?.provision_error || st?.unprovision_error;

                                  if (code === 1 || code === 3) {
                                    return (
                                      <>
                                        <Chip
                                          size="small"
                                          icon={<CircularProgress size={14} />}
                                          label={desc}
                                          color="warning"
                                          variant="outlined"
                                        />
                                        <Tooltip title="View log" arrow>
                                          <IconButton
                                            size="small"
                                            color="primary"
                                            onClick={() =>
                                              handleOpenModalLog(
                                                id,
                                                acronym,
                                                code === 1 ? 'provision' : 'unprovision'
                                              )
                                            }
                                          >
                                            <Icon icon={outlineTerminal} width={18} height={18} />
                                          </IconButton>
                                        </Tooltip>
                                      </>
                                    );
                                  }

                                  if (code === 2) {
                                    return (
                                      <Chip
                                        size="small"
                                        icon={<Icon icon={checkCircleFilled} width={16} height={16} />}
                                        label={desc}
                                        color="success"
                                        variant="outlined"
                                      />
                                    );
                                  }

                                  if (code === 4) {
                                    return (
                                      <Chip
                                        size="small"
                                        icon={<Icon icon={outlineCancel} width={16} height={16} />}
                                        label={desc}
                                        color="info"
                                        variant="outlined"
                                      />
                                    );
                                  }

                                  if (code === 5 || code === 6) {
                                    return (
                                      <>
                                        <Chip
                                          size="small"
                                          icon={<Icon icon={alertTriangleOutline} width={16} height={16} />}
                                          label={desc}
                                          color="error"
                                          variant="outlined"
                                        />
                                        {errMsg && (
                                          <Tooltip title="View error details" arrow>
                                            <IconButton
                                              size="small"
                                              color="error"
                                              onClick={() =>
                                                setErrorModal({
                                                  open: true,
                                                  title: `${name} — ${
                                                    st.provision_error
                                                      ? 'Provision Error'
                                                      : 'Unprovision Error'
                                                  }`,
                                                  message: errMsg
                                                })
                                              }
                                            >
                                              <Icon icon={alertTriangleOutline} width={18} height={18} />
                                            </IconButton>
                                          </Tooltip>
                                        )}
                                        <Tooltip title="View log" arrow>
                                          <IconButton
                                            size="small"
                                            color="primary"
                                            onClick={() =>
                                              handleOpenModalLog(
                                                id,
                                                acronym,
                                                code === 5 ? 'provision' : 'unprovision'
                                              )
                                            }
                                          >
                                            <Icon icon={outlineTerminal} width={18} height={18} />
                                          </IconButton>
                                        </Tooltip>
                                      </>
                                    );
                                  }

                                  return <Chip size="small" label={desc} variant="outlined" />;
                                })()}
                              </Stack>
                            ) : (
                              <Chip size="small" label="Not applicable" variant="outlined" />
                            )}
                          </TableCell>
                          <TableCell align="left">
                            {urls && Object.keys(urls).length > 0 && (
                              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="nowrap">
                                {Object.keys(urls).map((provider) =>
                                  Object.keys(urls[provider]).map((verb) =>
                                    urls[provider][verb] !== '' && (
                                      <Tooltip key={`${provider}-${verb}`} title={`${verb} url`} arrow>
                                        <Chip
                                          size="small"
                                          clickable
                                          component="a"
                                          href={urls[provider][verb]}
                                          target="_blank"
                                          rel="noreferrer"
                                          variant="outlined"
                                          color="primary"
                                          icon={<Icon icon={linkIcon} width={14} height={14} />}
                                          label={verb}
                                        />
                                      </Tooltip>
                                    )
                                  )
                                )}
                              </Stack>
                            )}
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                              {Boolean(provisionable) && (() => {
                                const code = statuses[id]?.status;
                                const isProvisioned = code === 2;
                                const isBusy = code === 1 || code === 3;
                                return isProvisioned ? (
                                  <Tooltip title="Unprovision">
                                    <IconButton size="small" color="warning" onClick={() => handleUnprovision(id)}>
                                      <Icon icon={cloudDownloadOutline} width={20} height={20} />
                                    </IconButton>
                                  </Tooltip>
                                ) : (
                                  <Tooltip title="Provision">
                                    <span>
                                      <IconButton size="small" color="success" disabled={isBusy} onClick={() => handleProvision(id)}>
                                        <Icon icon={cloudUploadOutline} width={20} height={20} />
                                      </IconButton>
                                    </span>
                                  </Tooltip>
                                );
                              })()}
                              <Tooltip title="Edit Use Case">
                                <IconButton
                                  size="small"
                                  color="primary"
                                  component={RouterLink}
                                  to={`/dashboard/usecases/${id}`}
                                >
                                  <Icon icon={editFill} width={20} height={20} />
                                </IconButton>
                              </Tooltip>
                              <UseCaseMoreMenu props={props} getData={getData} row={row} status={(statuses[id]) ? statuses[id] : null} handleProvision={handleProvision} handleUnprovision={handleUnprovision} handleClearProvision={handleClearProvision} />
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  {emptyRows > 0 && (
                    <TableRow style={{ height: 53 * emptyRows }}>
                      <TableCell colSpan={9} />
                    </TableRow>
                  )}
                </TableBody>
                {visibleRows.length === 0 && (
                  <TableBody>
                    <TableRow>
                      <TableCell align="center" colSpan={9} sx={{ py: 3 }}>
                        <SearchNotFound
                          searchQuery={filterName || ''}
                          hasFilters={Boolean(
                            (filterName && filterName.trim()) ||
                              filterProvider.length > 0 ||
                              filterStatuses.length > 0
                          )}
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
              {visibleRows.length === 0 ? (
                <SearchNotFound
                  searchQuery={filterName || ''}
                  hasFilters={Boolean(
                    (filterName && filterName.trim()) ||
                      filterProvider.length > 0 ||
                      filterStatuses.length > 0
                  )}
                />
              ) : (
                <>
                  <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
                    <Checkbox
                      size="small"
                      indeterminate={selected.length > 0 && selected.length < visibleRows.length}
                      checked={visibleRows.length > 0 && selected.length === visibleRows.length}
                      onChange={handleSelectAllClick}
                    />
                    <Typography variant="body2" color="text.secondary">
                      Select all visible ({visibleRows.length})
                    </Typography>
                  </Stack>
                  <Grid container spacing={2.5}>
                    {visibleRows.map((row) => {
                      const { id, name, type, type_name, active, acronym, urls, provisionable, provider_acronym } = row;
                      const st = statuses[id];
                      const code = st?.status;
                      const isBusy = code === 1 || code === 3;
                      const isProvisioned = code === 2;
                      const isError = code === 5 || code === 6;
                      const statusColor = isProvisioned ? 'success' : isBusy ? 'info' : isError ? 'error' : 'default';
                      const statusLabel = !provisionable ? 'Non-provisionable' : (st?.status_desc || 'Unprovisioned');
                      const isItemSelected = selected.indexOf(id) !== -1;

                      return (
                        <Grid item xs={12} md={6} key={id}>
                          <Card
                            variant="outlined"
                            sx={{
                              height: '100%',
                              borderTop: 3,
                              borderTopColor: `${statusColor === 'default' ? 'grey.400' : `${statusColor}.main`}`,
                              borderColor: isItemSelected ? 'primary.main' : undefined,
                              boxShadow: isItemSelected ? 2 : 0
                            }}
                          >
                          <CardContent>
                            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" mb={1.5}>
                              <Stack direction="row" spacing={1} alignItems="center">
                                <Checkbox size="small" checked={isItemSelected} onChange={(e) => handleClick(e, id)} />
                                <Box>
                                  <Typography variant="subtitle1">{name}</Typography>
                                  <Stack direction="row" spacing={0.75} mt={0.5}>
                                    <Chip size="small" variant="outlined" label={(provider_acronym || '').toUpperCase()} />
                                    <Chip size="small" variant="outlined" label={acronym} />
                                    {(type_name || type) && <Chip size="small" color="secondary" variant="outlined" label={type_name || type.replace('_', ' ')} />}
                                    <Chip size="small" color={active ? 'primary' : 'default'} variant="outlined" label={active ? 'Active' : 'Inactive'} />
                                  </Stack>
                                </Box>
                              </Stack>
                              <Chip size="small" color={statusColor} label={statusLabel} />
                            </Stack>

                            {urls && Object.keys(urls).length > 0 && (
                              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
                                {Object.keys(urls).map((provider) =>
                                  Object.keys(urls[provider]).map((verb) =>
                                    urls[provider][verb] !== '' && (
                                      <Chip
                                        key={`${provider}-${verb}`}
                                        size="small"
                                        clickable
                                        component="a"
                                        href={urls[provider][verb]}
                                        target="_blank"
                                        rel="noreferrer"
                                        variant="outlined"
                                        color="primary"
                                        icon={<Icon icon={linkIcon} width={14} height={14} />}
                                        label={verb}
                                      />
                                    )
                                  )
                                )}
                              </Box>
                            )}

                            <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center" flexWrap="wrap">
                              {Boolean(provisionable) && (
                                isProvisioned ? (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="warning"
                                    startIcon={<Icon icon={cloudDownloadOutline} />}
                                    onClick={() => handleUnprovision(id)}
                                  >
                                    Unprovision
                                  </Button>
                                ) : (
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="success"
                                    disabled={isBusy}
                                    startIcon={<Icon icon={cloudUploadOutline} />}
                                    onClick={() => handleProvision(id)}
                                  >
                                    Provision
                                  </Button>
                                )
                              )}
                              <Button
                                size="small"
                                variant="outlined"
                                color="primary"
                                component={RouterLink}
                                to={`/dashboard/usecases/${id}`}
                                startIcon={<Icon icon={editFill} />}
                              >
                                Edit
                              </Button>
                              <UseCaseMoreMenu props={props} getData={getData} row={row} status={st || null} handleProvision={handleProvision} handleUnprovision={handleUnprovision} handleClearProvision={handleClearProvision} />
                            </Stack>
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
            count={effectiveTotal}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        </Card>
      </Container>

      <Modal
        open={openModalLog}
        onClose={handleCloseModalLog}
        aria-labelledby="modal-view-log"
        aria-describedby="modal-view-log"
      >
        <Box sx={style}>
          <Scrollbar>
            <Typography id="modal-modal-title" variant="h6" component="h2">
              {modalLogContent}
            </Typography>
          </Scrollbar>
        </Box>
      </Modal>

      <Dialog
        open={errorModal.open}
        onClose={() => setErrorModal((prev) => ({ ...prev, open: false }))}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{errorModal.title}</DialogTitle>
        <DialogContent dividers>
          <Box
            component="pre"
            sx={{
              m: 0,
              p: 2,
              borderRadius: 1,
              bgcolor: 'grey.100',
              color: 'error.dark',
              fontFamily: 'monospace',
              fontSize: '0.85rem',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word'
            }}
          >
            {errorModal.message}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button
            variant="contained"
            startIcon={<Icon icon={closeOutline} />}
            onClick={() => setErrorModal((prev) => ({ ...prev, open: false }))}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={clearModal.open}
        title="Clear Provision Artifacts"
        description={
          <>
            Are you sure you want to clear the local provisioning artifacts for{' '}
            <strong>{clearModal.row?.name}</strong>?
          </>
        }
        warningText="This action only removes local provisioning state, logs, and endpoint URLs in Orama, resetting the use case to an unprovisioned state. Cloud resources already created in the provider may remain active and continue incurring costs. We strongly recommend checking your cloud provider console and deleting any remaining resources directly."
        confirmLabel="Clear Provision"
        color="warning"
        confirmIcon={refreshOutline}
        loading={clearingProvision}
        onClose={() => setClearModal({ open: false, row: null })}
        onConfirm={confirmClearProvision}
      />

      <UseCaseTypesDialog
        open={openTypesDialog}
        onClose={() => setOpenTypesDialog(false)}
        onChanged={getData}
      />

    </Page>
  );
}

export default withSnackbar(UseCases)
