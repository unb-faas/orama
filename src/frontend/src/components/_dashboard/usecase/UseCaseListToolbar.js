import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import searchFill from '@iconify/icons-eva/search-fill';
import closeFill from '@iconify/icons-eva/close-fill';
import roundFilterList from '@iconify/icons-ic/round-filter-list';
import outlineRefresh from '@iconify/icons-ic/outline-refresh';
import cloudComputer from '@iconify/icons-grommet-icons/cloud-computer';
import documentHeaderRemove24Regular from '@iconify/icons-fluent/document-header-remove-24-regular';
import { Link as RouterLink } from 'react-router-dom';


// material
import { styled } from '@mui/material/styles';
import {
  Box,
  Toolbar,
  Tooltip,
  IconButton,
  Typography,
  OutlinedInput,
  InputAdornment,
  Button,
  Stack,
  TextField,
  MenuItem,
  Checkbox,
  ListItemText,
  FormControl,
  InputLabel,
  Select,
  Divider
} from '@mui/material';

// ----------------------------------------------------------------------

const RootStyle = styled(Toolbar)(({ theme }) => ({
  height: 96,
  display: 'flex',
  justifyContent: 'space-between',
  padding: theme.spacing(0, 1, 0, 3)
}));

const SearchStyle = styled(OutlinedInput)(({ theme }) => ({
  width: 240,
  height: 44,
  transition: theme.transitions.create(['box-shadow', 'width'], {
    easing: theme.transitions.easing.easeInOut,
    duration: theme.transitions.duration.shorter
  }),
  '&.Mui-focused': { width: 300, boxShadow: theme.customShadows.z8 },
  '& fieldset': {
    borderWidth: `1px !important`,
    borderColor: `${theme.palette.grey[500_32]} !important`
  }
}));

// ----------------------------------------------------------------------

UseCaseListToolbar.propTypes = {
  numSelected: PropTypes.number,
  filterName: PropTypes.string,
  onFilterName: PropTypes.func,
  providers: PropTypes.array,
  filterProvider: PropTypes.array,
  onFilterProvider: PropTypes.func,
  filterStatuses: PropTypes.array,
  onFilterStatuses: PropTypes.func
};

const STATUS_OPTIONS = [
  { value: 'provisioned', label: 'Provisioned' },
  { value: 'running', label: 'Running' },
  { value: 'error', label: 'Error' },
  { value: 'unprovisioned', label: 'Unprovisioned' }
];

export default function UseCaseListToolbar(props) {
  const {
    numSelected,
    filterName,
    onFilterName,
    providers = [],
    filterProvider = [],
    onFilterProvider,
    filterStatuses = [],
    onFilterStatuses,
    onClearFilters,
    getData,
    handleProvision,
    handleUnprovision,
    selected,
    setSelected
  } = props;
  const handleProvisionSelected = () =>{
    selected.forEach(element => {
      handleProvision(element)
    });
    setSelected([])
  }

  const handleUnprovisionSelected = () =>{
    selected.forEach(element => {
      handleUnprovision(element)
    });
    setSelected([])
  }

  return (
    <RootStyle
      sx={{
        ...(numSelected > 0 && {
          color: 'primary.main',
          bgcolor: 'primary.lighter'
        })
      }}
    >
      {numSelected > 0 ? (
        <Typography component="div" variant="subtitle1">
          {numSelected} selected
        </Typography>
      ) : (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
          <SearchStyle
            value={filterName || ''}
            onChange={onFilterName}
            placeholder="Search use case..."
            startAdornment={
              <InputAdornment position="start">
                <Box component={Icon} icon={searchFill} sx={{ color: 'text.disabled' }} />
              </InputAdornment>
            }
            endAdornment={
              filterName ? (
                <InputAdornment position="end">
                  <Tooltip title="Clear search">
                    <IconButton
                      size="small"
                      aria-label="Clear search"
                      onClick={() => onFilterName({ target: { value: '' } })}
                    >
                      <Icon icon={closeFill} width={18} height={18} />
                    </IconButton>
                  </Tooltip>
                </InputAdornment>
              ) : null
            }
          />
          <FormControl size="small" sx={{ width: 220 }}>
            <InputLabel id="usecase-provider-filter-label">Provider</InputLabel>
            <Select
              labelId="usecase-provider-filter-label"
              multiple
              label="Provider"
              value={filterProvider}
              onChange={onFilterProvider}
              sx={{ height: 44 }}
              MenuProps={{ PaperProps: { sx: { maxHeight: 340, maxWidth: 320 } } }}
              renderValue={(selectedIds) => {
                const text =
                  providers.length > 0 && selectedIds.length === providers.length
                    ? `All (${selectedIds.length})`
                    : selectedIds
                        .map((id) => providers.find((p) => String(p.id) === String(id))?.acronym || id)
                        .join(', ');
                return (
                  <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {text}
                  </Box>
                );
              }}
            >
              {providers.length > 0 && (
                <MenuItem value="__ALL__">
                  <Checkbox
                    checked={filterProvider.length === providers.length}
                    indeterminate={
                      filterProvider.length > 0 && filterProvider.length < providers.length
                    }
                  />
                  <ListItemText
                    primary={
                      filterProvider.length === providers.length ? 'Deselect all' : 'Select all'
                    }
                  />
                </MenuItem>
              )}
              {providers.length > 0 && <Divider />}
              {providers.map((provider) => {
                const strId = String(provider.id);
                return (
                  <MenuItem key={provider.id} value={strId}>
                    <Checkbox checked={filterProvider.indexOf(strId) > -1} />
                    <ListItemText primary={`${provider.name} (${provider.acronym})`} />
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ width: 220 }}>
            <InputLabel id="usecase-status-filter-label">Status</InputLabel>
            <Select
              labelId="usecase-status-filter-label"
              multiple
              label="Status"
              value={filterStatuses}
              onChange={onFilterStatuses}
              sx={{ height: 44 }}
              MenuProps={{ PaperProps: { sx: { maxHeight: 340, maxWidth: 300 } } }}
              renderValue={(selectedVals) => {
                const text =
                  selectedVals.length === STATUS_OPTIONS.length
                    ? `All (${selectedVals.length})`
                    : selectedVals
                        .map((v) => STATUS_OPTIONS.find((o) => o.value === v)?.label || v)
                        .join(', ');
                return (
                  <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {text}
                  </Box>
                );
              }}
            >
              <MenuItem value="__ALL__">
                <Checkbox
                  checked={filterStatuses.length === STATUS_OPTIONS.length}
                  indeterminate={
                    filterStatuses.length > 0 && filterStatuses.length < STATUS_OPTIONS.length
                  }
                />
                <ListItemText
                  primary={
                    filterStatuses.length === STATUS_OPTIONS.length
                      ? 'Deselect all'
                      : 'Select all'
                  }
                />
              </MenuItem>
              <Divider />
              {STATUS_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  <Checkbox checked={filterStatuses.indexOf(option.value) > -1} />
                  <ListItemText primary={option.label} />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {onClearFilters && (Boolean(filterName && filterName.trim()) || filterProvider.length > 0 || filterStatuses.length > 0) && (
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={onClearFilters}
              startIcon={<Icon icon={closeFill} />}
              sx={{ height: 44, whiteSpace: 'nowrap' }}
            >
              Clear filters
            </Button>
          )}
        </Stack>
      )}
        

      {numSelected > 0 && (
        <Box>
          <Tooltip title="Provision">
            <IconButton onClick={()=>{handleProvisionSelected()}}>
              <Icon icon={cloudComputer} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Unprovision">
            <IconButton onClick={()=>{handleUnprovisionSelected()}}>
              <Icon icon={documentHeaderRemove24Regular} />
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </RootStyle>
  );
}
