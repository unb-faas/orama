import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import searchFill from '@iconify/icons-eva/search-fill';
import closeFill from '@iconify/icons-eva/close-fill';
import playCircleFilled from '@iconify/icons-ant-design/play-circle-filled';
import sharpCompare from '@iconify/icons-ic/sharp-compare';
import { useNavigate } from 'react-router-dom';

// material
import { styled } from '@mui/material/styles';
import {
  Box,
  Button,
  Toolbar,
  Tooltip,
  IconButton,
  Typography,
  OutlinedInput,
  InputAdornment,
  Stack,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  ListItemText,
  Divider
} from '@mui/material';
import React from 'react';

// ----------------------------------------------------------------------

const RootStyle = styled(Toolbar)(({ theme }) => ({
  minHeight: 88,
  display: 'flex',
  justifyContent: 'space-between',
  padding: theme.spacing(1.5, 1, 1.5, 3)
}));

const SearchStyle = styled(OutlinedInput)(({ theme }) => ({
  width: 220,
  height: 44,
  transition: theme.transitions.create(['box-shadow', 'width'], {
    easing: theme.transitions.easing.easeInOut,
    duration: theme.transitions.duration.shorter
  }),
  '&.Mui-focused': { width: 280, boxShadow: theme.customShadows.z8 },
  '& fieldset': {
    borderWidth: `1px !important`,
    borderColor: `${theme.palette.grey[500_32]} !important`
  }
}));

const STATUS_OPTIONS = [
  { value: 'ready', label: 'Ready' },
  { value: 'idle', label: 'Idle' },
  { value: 'with_executions', label: 'With executions' }
];

// ----------------------------------------------------------------------

BenchmarkListToolbar.propTypes = {
  numSelected: PropTypes.number,
  filterName: PropTypes.string,
  onFilterName: PropTypes.func,
  providers: PropTypes.array,
  filterProviders: PropTypes.array,
  onFilterProviders: PropTypes.func,
  usecases: PropTypes.array,
  filterUsecases: PropTypes.array,
  onFilterUsecases: PropTypes.func,
  filterStatuses: PropTypes.array,
  onFilterStatuses: PropTypes.func
};

export default function BenchmarkListToolbar(props) {
  const {
    numSelected,
    filterName,
    onFilterName,
    providers = [],
    filterProviders = [],
    onFilterProviders,
    usecases = [],
    filterUsecases = [],
    onFilterUsecases,
    filterStatuses = [],
    onFilterStatuses,
    onClearFilters,
    selected,
    playBenchmark
  } = props;
  const navigate = useNavigate();

  const handlePlaySelected = () => {
    selected.forEach((element) => {
      playBenchmark(element);
    });
  };

  const handleCompare = () => {
    navigate(`/dashboard/benchmarks/compare/${selected.join(',')}`);
  };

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
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="center" flexWrap="wrap">
          <SearchStyle
            value={filterName || ''}
            onChange={onFilterName}
            placeholder="Search benchmark..."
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

          <FormControl size="small" sx={{ width: 200 }}>
            <InputLabel id="benchmark-provider-filter-label">Provider</InputLabel>
            <Select
              labelId="benchmark-provider-filter-label"
              multiple
              label="Provider"
              value={filterProviders}
              onChange={onFilterProviders}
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
                    checked={filterProviders.length === providers.length}
                    indeterminate={
                      filterProviders.length > 0 && filterProviders.length < providers.length
                    }
                  />
                  <ListItemText
                    primary={
                      filterProviders.length === providers.length ? 'Deselect all' : 'Select all'
                    }
                  />
                </MenuItem>
              )}
              {providers.length > 0 && <Divider />}
              {providers.map((provider) => {
                const strId = String(provider.id);
                return (
                  <MenuItem key={provider.id} value={strId}>
                    <Checkbox checked={filterProviders.indexOf(strId) > -1} />
                    <ListItemText primary={`${provider.name} (${provider.acronym})`} />
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ width: 210 }}>
            <InputLabel id="benchmark-usecase-filter-label">Use Case</InputLabel>
            <Select
              labelId="benchmark-usecase-filter-label"
              multiple
              label="Use Case"
              value={filterUsecases}
              onChange={onFilterUsecases}
              sx={{ height: 44 }}
              MenuProps={{ PaperProps: { sx: { maxHeight: 340, maxWidth: 340 } } }}
              renderValue={(selectedIds) => {
                const text =
                  usecases.length > 0 && selectedIds.length === usecases.length
                    ? `All (${selectedIds.length})`
                    : selectedIds
                        .map((id) => usecases.find((u) => String(u.id) === String(id))?.acronym || id)
                        .join(', ');
                return (
                  <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {text}
                  </Box>
                );
              }}
            >
              {usecases.length > 0 && (
                <MenuItem value="__ALL__">
                  <Checkbox
                    checked={filterUsecases.length === usecases.length}
                    indeterminate={
                      filterUsecases.length > 0 && filterUsecases.length < usecases.length
                    }
                  />
                  <ListItemText
                    primary={
                      filterUsecases.length === usecases.length ? 'Deselect all' : 'Select all'
                    }
                  />
                </MenuItem>
              )}
              {usecases.length > 0 && <Divider />}
              {usecases.map((uc) => {
                const strId = String(uc.id);
                return (
                  <MenuItem key={uc.id} value={strId}>
                    <Checkbox checked={filterUsecases.indexOf(strId) > -1} />
                    <ListItemText primary={`${uc.name} (${uc.acronym})`} />
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ width: 210 }}>
            <InputLabel id="benchmark-status-filter-label">Status</InputLabel>
            <Select
              labelId="benchmark-status-filter-label"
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

          {onClearFilters && (Boolean(filterName && filterName.trim()) || filterProviders.length > 0 || filterUsecases.length > 0 || filterStatuses.length > 0) && (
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
          <Tooltip title="Play">
            <IconButton onClick={handlePlaySelected}>
              <Icon icon={playCircleFilled} />
            </IconButton>
          </Tooltip>

          <Tooltip title="Compare benchmarks">
            <IconButton onClick={handleCompare}>
              <Icon icon={sharpCompare} />
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </RootStyle>
  );
}
