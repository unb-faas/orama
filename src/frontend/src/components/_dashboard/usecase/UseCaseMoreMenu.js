import { Icon } from '@iconify/react';
import { useRef, useState } from 'react';
import editFill from '@iconify/icons-eva/edit-fill';
import { Link as RouterLink } from 'react-router-dom';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import moreVerticalFill from '@iconify/icons-eva/more-vertical-fill';
import cloudComputer from '@iconify/icons-grommet-icons/cloud-computer';
import magic from '@iconify/icons-grommet-icons/magic';
import documentHeaderRemove24Regular from '@iconify/icons-fluent/document-header-remove-24-regular';
import baselineCleaningServices from '@iconify/icons-ic/baseline-cleaning-services';

// material
import { Menu, MenuItem, IconButton, ListItemIcon, ListItemText } from '@mui/material';
import { useConfirm } from 'material-ui-confirm';
import {api} from '../../../services';
import { withSnackbar } from '../../../hooks/withSnackbar';

// ----------------------------------------------------------------------

const UseCaseMoreMenu = (props) => {
  const { row, status, getData, handleProvision, handleUnprovision, handleClearProvision } = props
  const ref = useRef(null);
  const [isOpen, setIsOpen] = useState(false)
  const confirm = useConfirm()

  const remove = async (event) =>{
    confirm({ description: 'Confirm removal of this item?' })
      .then(() => {
        api.remove(`usecase/${row.id}`).then(res=>{
          if (res){
            props.props.showMessageWarning("The Use Case was removed!")
            getData()
          } else {
            props.props.showMessageError(`Failed to remove this use case. There are dependencies.`)
          }
        })
      })
      .catch(() => { /* ... */ });
  }

  const getMetrics = async (event) =>{
    api.get(`usecase/${row.id}/getMetrics`).then(res=>{
      if (res){
        window.open(res.data)
      }
    })
  }

  return (
    <>
      <IconButton ref={ref} onClick={() => setIsOpen(true)}>
        <Icon icon={moreVerticalFill} width={20} height={20} />
      </IconButton>

      <Menu
        open={isOpen}
        anchorEl={ref.current}
        onClose={() => setIsOpen(false)}
        PaperProps={{
          sx: { width: 200, maxWidth: '100%' }
        }}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >

        {(parseInt(row.provisionable,10)===1 && (!status || (status && status.status!==2))) && (
          <MenuItem sx={{ color: 'text.primary' }} onClick={() => { setIsOpen(false); handleProvision(row.id); }}>
            <ListItemIcon>
              <Icon icon={cloudComputer} width={24} height={24} />
            </ListItemIcon>
            <ListItemText primary="Provision" primaryTypographyProps={{ variant: 'body2' }} />
          </MenuItem>
        )}

        {(parseInt(row.provisionable,10)===1 && (status && (status.status===1 || status.status===2 || status.status===5 || status.status===6))) && (
          <MenuItem sx={{ color: 'text.primary' }} onClick={() => { setIsOpen(false); handleUnprovision(row.id); }}>
            <ListItemIcon>
              <Icon icon={documentHeaderRemove24Regular} width={24} height={24} />
            </ListItemIcon>
            <ListItemText primary="Unprovision" primaryTypographyProps={{ variant: 'body2' }} />
          </MenuItem>
        )}

        {(parseInt(row.provisionable,10)===1 && status && parseInt(status.status,10)!==0) && (
          <MenuItem sx={{ color: 'warning.dark' }} onClick={() => { setIsOpen(false); handleClearProvision(row); }}>
            <ListItemIcon sx={{ color: 'warning.dark' }}>
              <Icon icon={baselineCleaningServices} width={24} height={24} />
            </ListItemIcon>
            <ListItemText primary="Clear Provision" primaryTypographyProps={{ variant: 'body2' }} />
          </MenuItem>
        )}

        <MenuItem sx={{ color: 'text.primary' }} onClick={(event)=>{remove(event)}}>
          <ListItemIcon>
            <Icon icon={trash2Outline} width={24} height={24} />
          </ListItemIcon>
          <ListItemText primary="Delete" primaryTypographyProps={{ variant: 'body2' }} />
        </MenuItem>

        <MenuItem component={RouterLink} to={`${row.id}`} sx={{ color: 'text.primary' }}>
          <ListItemIcon>
            <Icon icon={editFill} width={24} height={24} />
          </ListItemIcon>
          <ListItemText primary="Edit" primaryTypographyProps={{ variant: 'body2' }} />
        </MenuItem>

        <MenuItem onClick={(event)=>{getMetrics(event)}} sx={{ color: 'text.primary' }}>
          <ListItemIcon>
            <Icon icon={magic} width={24} height={24} />
          </ListItemIcon>
          <ListItemText primary="Get Metrics" primaryTypographyProps={{ variant: 'body2' }} />
        </MenuItem>
      </Menu>
    </>
  );
}

export default withSnackbar(UseCaseMoreMenu)

