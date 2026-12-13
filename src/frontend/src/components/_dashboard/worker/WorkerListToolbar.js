import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import searchFill from '@iconify/icons-eva/search-fill';
import closeFill from '@iconify/icons-eva/close-fill';
import trash2Fill from '@iconify/icons-eva/trash-2-fill';
import roundFilterList from '@iconify/icons-ic/round-filter-list';
// material
import { styled } from '@mui/material/styles';
import {
  Box,
  Toolbar,
  Tooltip,
  IconButton,
  Typography,
  OutlinedInput,
  InputAdornment
} from '@mui/material';
import {api} from '../../../services';
import { withSnackbar } from '../../../hooks/withSnackbar';

// ----------------------------------------------------------------------

const RootStyle = styled(Toolbar)(({ theme }) => ({
  height: 96,
  display: 'flex',
  justifyContent: 'space-between',
  padding: theme.spacing(0, 1, 0, 3)
}));

const SearchStyle = styled(OutlinedInput)(({ theme }) => ({
  width: 240,
  transition: theme.transitions.create(['box-shadow', 'width'], {
    easing: theme.transitions.easing.easeInOut,
    duration: theme.transitions.duration.shorter
  }),
  '&.Mui-focused': { width: 320, boxShadow: theme.customShadows.z8 },
  '& fieldset': {
    borderWidth: `1px !important`,
    borderColor: `${theme.palette.grey[500_32]} !important`
  }
}));

// ----------------------------------------------------------------------

/*  WorkerListToolbar.propTypes = {
  numSelected: PropTypes.number,
  filterName: PropTypes.string,
  onFilterName: PropTypes.func
};  */

const WorkerListToolbar = (props) => {
  const { numSelected, filterName, onFilterName, getData, handleProvision, handleUnprovision, selected, setSelected} = props
  const handleDeleteSelected = async (event) =>{

    selected.forEach(element => {
      api.remove(`worker/${element}`).then(res=>{
        if (res){
          getData()
          props.showMessageWarning("The worker was removed!")
        } else {
          props.showMessageError(`Failed to remove this worker. There are dependencies.`)
        }
      })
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
        <SearchStyle
          value={filterName || ''}
          onChange={onFilterName}
          placeholder="Search worker..."
          startAdornment={
            <InputAdornment position="start">
              <Box component={Icon} icon={searchFill} sx={{ color: 'text.disabled' }} />
            </InputAdornment>
          }
          endAdornment={
            filterName ? (
              <InputAdornment position="end">
                <Tooltip title="Clear filter">
                  <IconButton
                    size="small"
                    aria-label="Clear filter"
                    onClick={() => onFilterName({ target: { value: '' } })}
                  >
                    <Icon icon={closeFill} width={18} height={18} />
                  </IconButton>
                </Tooltip>
              </InputAdornment>
            ) : null
          }
        />
      )}

      {numSelected > 0 && (
        <Box>
          <Tooltip title="Delete">
            <IconButton onClick={()=>{handleDeleteSelected()}}>
              <Icon icon={trash2Fill} />
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </RootStyle>
  );
}

export default withSnackbar(WorkerListToolbar)
