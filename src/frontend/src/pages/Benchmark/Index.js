import { filter } from 'lodash';
import { Icon } from '@iconify/react';
import { useState , useEffect} from 'react';
import plusFill from '@iconify/icons-eva/plus-fill';
import { Link as RouterLink } from 'react-router-dom';
// material
import {
  Card,
  Table,
  Stack,
  Button,
  Checkbox,
  TableRow,
  TableBody,
  TableCell,
  Container,
  Box,
  Typography,
  TableContainer,
  TablePagination,
  Tooltip,
  CircularProgress
} from '@mui/material';
import LinearProgress from '@mui/material/LinearProgress';

// components
import { withSnackbar } from '../../hooks/withSnackbar';
import Page from '../../components/Page';
import PageTitle from '../../components/PageTitle';
import Scrollbar from '../../components/Scrollbar';
import SearchNotFound from '../../components/SearchNotFound';
import { BenchmarkListHead, BenchmarkListToolbar, BenchmarkMoreMenu } from '../../components/_dashboard/benchmark';
import {api} from '../../services';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
  { id: 'id', label: 'Id', alignRight: false, sx: { display: { xs: 'none', xl: 'table-cell' } }},
  { id: 'name', label: 'Name', alignRight: false },
  { id: 'description', label: 'Description', alignRight: false, sx: { display: { xs: 'none', xl: 'table-cell' } } },
  { id: 'providers', label: 'Provider', alignRight: false },
  { id: 'usecases', label: 'Use Case', alignRight: false , sx: { display: { xs: 'none', xl: 'table-cell' } }},
  { id: 'concurrences', label: 'Concurrences', alignRight: false },
  { id: 'repetitions', label: 'Repetitions', alignRight: false },
  { id: 'status', label: 'Status', alignRight: false, sortable: false },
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

function LinearProgressWithLabel(props) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center' }}>
      <Box sx={{ width: '100%', mr: 1 }}>
        <LinearProgress variant="determinate" {...props} />
      </Box>
      <Box sx={{ minWidth: 15 }}>
        <Typography variant="overline" color="text.secondary">{`${Math.round(
          props.value,
        )}%`}</Typography>
      </Box>
    </Box>
  );
}

const Benchmarks = (props) => {
  const [control, setControl] = useState(true);
  const [page, setPage] = useState(0);
  const [order, setOrder] = useState(localStorage.getItem('benchmark-order') ? localStorage.getItem('benchmark-order') : 'desc');
  const [selected, setSelected] = useState([]);
  const [orderBy, setOrderBy] = useState(localStorage.getItem('benchmark-order-by') ? localStorage.getItem('benchmark-order-by') : 'id');
  const [filterName, setFilterName] = useState(localStorage.getItem('benchmark-search'));
  const [rowsPerPage, setRowsPerPage] = useState(localStorage.getItem('benchmark-rows-per-page') ? localStorage.getItem('benchmark-rows-per-page') : 5);
  const [DATALIST, setDATALIST] = useState([]);
  const [providers, setProviders] = useState({});
  const [usecases, setUsecases] = useState({});
  const [usecaseStatuses, setUsecaseStatuses] = useState({});
  const [total, setTotal] = useState(0);
  const [filterProviders, setFilterProviders] = useState(() => {
    try {
      const saved = localStorage.getItem('benchmark-filter-providers');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [filterUsecases, setFilterUsecases] = useState(() => {
    try {
      const saved = localStorage.getItem('benchmark-filter-usecases');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [filterStatuses, setFilterStatuses] = useState(() => {
    try {
      const saved = localStorage.getItem('benchmark-filter-statuses');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  
  const getData = (
    page,
    rowsPerPage,
    orderBy,
    order,
    filterName,
    providerIds = filterProviders,
    usecaseIds = filterUsecases,
    statusesFilter = filterStatuses
  ) => {
    const params = {
      page,
      size: rowsPerPage,
      provider_active: 1,
      usecase_active: 1,
      orderBy,
      order,
      filterName
    };
    if (Array.isArray(providerIds) && providerIds.length > 0) {
      params.id_provider = providerIds.join(',');
    }
    if (Array.isArray(usecaseIds) && usecaseIds.length > 0) {
      params.id_usecase = usecaseIds.join(',');
    }
    if (Array.isArray(statusesFilter) && statusesFilter.length > 0) {
      params.statuses = statusesFilter.join(',');
    }
    api.list('benchmark','backend',params).then(res=>{
      setDATALIST(res.data.data)
      setTotal(res.data.total)
    }).catch(e=>{
      props.showMessageError(`Request failed ${e}`)
    })
  }

  const getProvidersData = () =>{
    const params = {size:200,active:1}
    api.list('provider','backend',params).then(res=>{
      const tproviders = {}
      if (res.data.data){
        res.data.data.forEach(provider=>{
          tproviders[provider.id] = provider
        })
        setProviders(tproviders)
      }
    }).catch(e=>{
      props.showMessageError(`Request failed ${e}`)
    })
  }

  const getUsecasesData = () =>{
    const params = {size:200,provider_active:1, active:1}
    api.list('usecase','backend',params).then(res=>{
      const tusecases = {}      
      if (res.data.data){
        res.data.data.forEach(usecase=>{
          tusecases[usecase.id] = usecase
        })
        setUsecases(tusecases)
      }
    }).catch(e=>{
      props.showMessageError(`Request failed ${e}`)
    })
  }

  useEffect(() => {
    getData(page,rowsPerPage,orderBy,order,filterName)
    getProvidersData()
    getUsecasesData()
    const interval=setInterval(getData,5000,page,rowsPerPage,orderBy,order,filterName)
    return()=>clearInterval(interval)
  },[control]);

  const hasValidActivationUrl = (usecase, activationUrl) => {
    if (!usecase || !usecase.urls || !activationUrl) return false;
    return Object.values(usecase.urls).some(
      (providerUrls) =>
        providerUrls &&
        typeof providerUrls[activationUrl] === 'string' &&
        providerUrls[activationUrl].trim() !== ''
    );
  };

  useEffect(() => {
    const seen = new Set();
    DATALIST.forEach((row) => {
      const uc = usecases[row.id_usecase];
      if (
        uc &&
        parseInt(uc.provisionable, 10) === 1 &&
        hasValidActivationUrl(uc, row.activation_url) &&
        !seen.has(uc.id)
      ) {
        seen.add(uc.id);
        api.list(`status/${uc.id}/${uc.acronym}`, 'orchestrator').then((res) => {
          if (res && res.data) {
            setUsecaseStatuses((prev) => ({ ...prev, [uc.id]: res.data }));
          }
        }).catch(() => {});
      }
    });
  }, [DATALIST, usecases]);

  const isBenchmarkReady = (row) => {
    const uc = usecases && usecases[row.id_usecase];
    if (!hasValidActivationUrl(uc, row.activation_url)) return false;
    if (parseInt(uc.provisionable, 10) === 1) {
      const st = usecaseStatuses[uc.id];
      if (st && parseInt(st.status, 10) !== 2) return false;
    }
    return true;
  };

  const handleRequestSort = (event, property) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
    localStorage.setItem('benchmark-order', isAsc ? 'desc' : 'asc');
    localStorage.setItem('benchmark-order-by', property);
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
    localStorage.setItem('benchmark-page', event.target.value);
    setPage(newPage);
    setControl(!control)
  };

  const handleChangeRowsPerPage = (event) => {
    localStorage.setItem('benchmark-rows-per-page', parseInt(event.target.value,10));
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
    setControl(!control)
  };

  const handleFilterByName = (event) => {
    localStorage.setItem('benchmark-search', event.target.value);
    setFilterName(event.target.value);
    setPage(0);
    setControl(!control)
  };

  const providerList = Object.values(providers);
  const usecaseList = Object.values(usecases).filter(
    (u) => filterProviders.length === 0 || filterProviders.includes(String(u.id_provider))
  );

  const handleFilterByProviders = (event) => {
    const raw = typeof event.target.value === 'string' ? event.target.value.split(',') : event.target.value;
    let val = raw;
    if (raw.includes('__ALL__')) {
      const allIds = providerList.map((p) => String(p.id));
      val = filterProviders.length === allIds.length ? [] : allIds;
    }
    localStorage.setItem('benchmark-filter-providers', JSON.stringify(val));
    setFilterProviders(val);
    setPage(0);
    setControl(!control);
  };

  const handleFilterByUsecases = (event) => {
    const raw = typeof event.target.value === 'string' ? event.target.value.split(',') : event.target.value;
    let val = raw;
    if (raw.includes('__ALL__')) {
      const allIds = usecaseList.map((u) => String(u.id));
      val = filterUsecases.length === allIds.length ? [] : allIds;
    }
    localStorage.setItem('benchmark-filter-usecases', JSON.stringify(val));
    setFilterUsecases(val);
    setPage(0);
    setControl(!control);
  };

  const handleFilterByStatuses = (event) => {
    const raw = typeof event.target.value === 'string' ? event.target.value.split(',') : event.target.value;
    let val = raw;
    if (raw.includes('__ALL__')) {
      const allStatuses = ['ready', 'idle', 'with_executions'];
      val = filterStatuses.length === allStatuses.length ? [] : allStatuses;
    }
    localStorage.setItem('benchmark-filter-statuses', JSON.stringify(val));
    setFilterStatuses(val);
    setPage(0);
    setControl(!control);
  };

  const checkWorkers = async () => {
    const worker_list = await api.list('worker','backend',{});
    return worker_list.data.data.filter(
      (worker) => parseInt(worker.active, 10) === 1 && parseInt(worker.health, 10) === 1
    ).length;
  }

  const playBenchmark = async (id) =>{
    const count_health = await checkWorkers();
    if (count_health >= 1){
      let row = null
      DATALIST.map(element=>{
        if(element.id===id){
          row = element
        }
        return element
      })

      if (row){
        let rowUseCase = null
        Object.values(usecases).map(element=>{
          if(element.id===row.id_usecase){
            rowUseCase = element
          }
          return element
        })
        if (rowUseCase){
        
          if (parseInt(rowUseCase.provisionable,10) === 1){
            api.get(`status/${rowUseCase.id}/${rowUseCase.acronym}`,"orchestrator").then(usecase_status => {
              if (usecase_status.data && parseInt(usecase_status.data.status,10) === 2){
                api.get(`benchmark/${id}/play`).then(res=>{
                  props.showMessageSuccess("The benchmark execution was requested!")
                }).catch(e=>{
                  props.showMessageError(`Request failed ${e}`)
                })
              } else {
                props.showMessageError("The use case is not ready! It should be provisioned.")
              }
            })
          } else {
            api.get(`benchmark/${id}/play`).then(res=>{
              props.showMessageSuccess("The benchmark execution was requested!")
            }).catch(e=>{
              props.showMessageError(`Request failed ${e}`)
            })
          }
        }
      }
    } else {
      props.showMessageError(`Aborted! No active healthy workers available.`)
    }
  }

  const stopBenchmark = async (id) =>{
    let row = null
    DATALIST.map(element=>{
      if(element.id===id){
        row = element
      }
      return element
    })

    if (row){
      let rowUseCase = null
      Object.values(usecases).map(element=>{
        if(element.id===row.id_usecase){
          rowUseCase = element
        }
        return element
      })
      if (rowUseCase){
       
        if (parseInt(rowUseCase.provisionable,10) === 1){
          api.get(`status/${rowUseCase.id}/${rowUseCase.acronym}`,"orchestrator").then(usecase_status => {
            if (usecase_status.data && parseInt(usecase_status.data.status,10) === 2){
              api.get(`benchmark/${id}/stop`).then(res=>{
                props.showMessageSuccess("The benchmark stop was requested!")
              }).catch(e=>{
                props.showMessageError(`Request failed ${e}`)
              })
            } else {
              props.showMessageError("The use case is not ready! It should be provisioned.")
            }
          })
        } else {
          api.get(`benchmark/${id}/stop`).then(res=>{
            props.showMessageSuccess("The benchmark stop was requested!")
          }).catch(e=>{
            props.showMessageError(`Request failed ${e}`)
          })
        }
      }
    }
  }

  const emptyRows = page > 0 ? Math.max(0, rowsPerPage - DATALIST.length) : 0;

  return (
    <Page title="Benchmarks | Orama Framework">
      <Container>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={5}>
          <PageTitle
            section="benchmarks"
            info={{
              title: 'Benchmarks',
              purpose:
                'Benchmarks define load-testing experiments against a Use Case, configuring concurrency levels, repetitions, warmup settings, and workload parameters to measure latency, throughput, failures, and cost.',
              operations: [
                { name: 'New Benchmark', description: 'Create a benchmark linked to a Use Case and configure concurrences, repetitions, warmup, and JSON parameters.' },
                { name: 'Filter', description: 'Filter benchmarks by name, Provider, Use Case, or execution status (Idle, Ready, With Executions).' },
                { name: 'Play / Stop', description: 'Start or abort a benchmark run from the row menu (⋮). Requires the Use Case to be Ready and at least one active Worker.' },
                { name: 'Executions', description: 'Open the detailed executions page to view charts, statistics, and raw CSV/JSON results.' },
                { name: 'Compare (2 items)', description: 'Select two benchmarks using the checkboxes and click Compare in the toolbar to compare latency, failures, and warmup charts side by side.' },
                { name: 'Edit / Delete', description: 'Modify benchmark settings or remove a benchmark (executions must be removed first).' }
              ],
              tip: 'Make sure the target Use Case is provisioned (Ready) and at least one Worker is online before clicking Play.'
            }}
          >
            Benchmarks ({total})
          </PageTitle>
          <Button
            variant="contained"
            component={RouterLink}
            to="create"
            startIcon={<Icon icon={plusFill} />}
          >
            New Benchmark
          </Button>
        </Stack>

        <Card>
          <BenchmarkListToolbar
            numSelected={selected.length}
            filterName={filterName}
            onFilterName={handleFilterByName}
            providers={providerList}
            filterProviders={filterProviders}
            onFilterProviders={handleFilterByProviders}
            usecases={usecaseList}
            filterUsecases={filterUsecases}
            onFilterUsecases={handleFilterByUsecases}
            filterStatuses={filterStatuses}
            onFilterStatuses={handleFilterByStatuses}
            selected={selected}
            setSelected={setSelected}
            playBenchmark={playBenchmark}
          /> 
          <Scrollbar>
            <TableContainer sx={{ minWidth: 800 }}>
              <Table>
                <BenchmarkListHead
                  order={order}
                  orderBy={orderBy}
                  headLabel={TABLE_HEAD}
                  rowCount={DATALIST.length}
                  numSelected={selected.length}
                  onRequestSort={handleRequestSort}
                  onSelectAllClick={handleSelectAllClick}
                />
                <TableBody>
                  {DATALIST.length>0 && DATALIST.map((row,idx) => {
                      const { id, id_provider, id_usecase, concurrences, repetitions, name, description, execution_error, execution_running, execution_percent, activation_url} = row;
                      const isItemSelected = selected.indexOf(id) !== -1;
                      const execution_progress = (execution_percent) ? execution_percent*100 : 0;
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
                          <TableCell align="left" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>{description}</TableCell>
                          <TableCell align="left">{(providers[id_provider])?providers[id_provider].acronym:null}</TableCell>
                          <TableCell align="left" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>{(usecases[id_usecase])?usecases[id_usecase].acronym:null}</TableCell>
                          <TableCell align="left">{concurrences.list.join(", ")}</TableCell>
                          <TableCell align="left">{repetitions}</TableCell>
                          <TableCell align="left">
                            {(parseInt(execution_error,10) > 0) && (
                              <Typography>Error!</Typography>
                            )}
                            {(parseInt(execution_running,10) > 0) ? (
                             [ <Tooltip title="Execution in progress">
                                <CircularProgress />
                              </Tooltip>
                              ,
                              <Box sx={{ width: '100%' }}>
                                <LinearProgressWithLabel value={execution_progress} />
                              </Box>
                             ]
                            )
                            :
                            (
                              <div>
                                {
                                  isBenchmarkReady(row) ? 
                                  (
                                    <Typography variant="overline">Ready</Typography>
                                  )
                                  :
                                  (
                                    <Typography variant="overline">Idle</Typography>
                                  )
                                }
                              </div>
                            )
                            }
                          </TableCell>
                          <TableCell align="right">
                            <BenchmarkMoreMenu usecases={usecases} isReady={isBenchmarkReady(row)} row={row} props={props} getData={getData} repetitions={repetitions} concurrences={concurrences.list} id_benchmark={id} id_usecase={id_usecase} usecase_acronym={(usecases[id_usecase])?usecases[id_usecase].acronym:null} playBenchmark={playBenchmark} stopBenchmark={stopBenchmark}/>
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
                {!DATALIST.length && (
                  <TableBody>
                    <TableRow>
                      <TableCell align="center" colSpan={10} sx={{ py: 3 }}>
                        <SearchNotFound
                          searchQuery={filterName || ''}
                          hasFilters={Boolean(
                            (filterName && filterName.trim()) ||
                              filterProviders.length > 0 ||
                              filterUsecases.length > 0 ||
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
    </Page>
  );
}

export default withSnackbar(Benchmarks)
