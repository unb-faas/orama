import { useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import moreVerticalFill from '@iconify/icons-eva/more-vertical-fill';
import magic from '@iconify/icons-grommet-icons/magic';
import baselineCleaningServices from '@iconify/icons-ic/baseline-cleaning-services';

// material
import { Menu, MenuItem, IconButton, ListItemIcon, ListItemText } from '@mui/material';
import ConfirmDialog from '../../ConfirmDialog';
import {api} from '../../../services';
import { withSnackbar } from '../../../hooks/withSnackbar';

// ----------------------------------------------------------------------

const UseCaseMoreMenu = (props) => {
  const { row, status, getData, handleClearProvision } = props
  const ref = useRef(null);
  const [isOpen, setIsOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const remove = async () => {
    setDeleting(true);
    try {
      const res = await api.remove(`usecase/${row.id}`);
      if (res) {
        props.props.showMessageWarning('The Use Case was removed!');
        setConfirmOpen(false);
        getData();
      } else {
        props.props.showMessageError('Failed to remove this use case. There are dependencies.');
      }
    } finally {
      setDeleting(false);
    }
  };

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

        {(parseInt(row.provisionable,10)===1 && status && parseInt(status.status,10)!==0) && (
          <MenuItem sx={{ color: 'warning.dark' }} onClick={() => { setIsOpen(false); handleClearProvision(row); }}>
            <ListItemIcon sx={{ color: 'warning.dark' }}>
              <Icon icon={baselineCleaningServices} width={22} height={22} />
            </ListItemIcon>
            <ListItemText primary="Clear Provision" primaryTypographyProps={{ variant: 'body2' }} />
          </MenuItem>
        )}

        <MenuItem onClick={() => { setIsOpen(false); getMetrics(); }} sx={{ color: 'info.main' }}>
          <ListItemIcon sx={{ color: 'info.main' }}>
            <Icon icon={magic} width={22} height={22} />
          </ListItemIcon>
          <ListItemText primary="Get Metrics" primaryTypographyProps={{ variant: 'body2' }} />
        </MenuItem>

        <MenuItem sx={{ color: 'error.main' }} onClick={() => { setIsOpen(false); setConfirmOpen(true); }}>
          <ListItemIcon sx={{ color: 'error.main' }}>
            <Icon icon={trash2Outline} width={22} height={22} />
          </ListItemIcon>
          <ListItemText primary="Delete" primaryTypographyProps={{ variant: 'body2' }} />
        </MenuItem>
      </Menu>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Use Case"
        description={`Are you sure you want to delete "${row.name}"?`}
        confirmLabel="Delete"
        color="error"
        loading={deleting}
        onClose={() => setConfirmOpen(false)}
        onConfirm={remove}
      />
    </>
  );
}

export default withSnackbar(UseCaseMoreMenu)

