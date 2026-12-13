import { Icon } from '@iconify/react';
import { useRef, useState } from 'react';
import editFill from '@iconify/icons-eva/edit-fill';
import { Link as RouterLink } from 'react-router-dom';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import moreVerticalFill from '@iconify/icons-eva/more-vertical-fill';
// material
import { Menu, MenuItem, IconButton, ListItemIcon, ListItemText } from '@mui/material';
import ConfirmDialog from '../../ConfirmDialog';
import {api} from '../../../services';
import { withSnackbar } from '../../../hooks/withSnackbar';

// ----------------------------------------------------------------------

const BenchmarkMoreMenu = (props) => {
  const { row, id_benchmark, getData } = props;
  const ref = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const remove = async () => {
    setDeleting(true);
    try {
      const res = await api.remove(`benchmark/${id_benchmark}`);
      if (res) {
        props.props.showMessageWarning('The benchmark was removed!');
        setConfirmOpen(false);
        if (getData) getData();
      } else {
        props.props.showMessageError('Failed to remove this benchmark! - Firstly remove related executions');
      }
    } catch (e) {
      props.showMessageError(`Request failed ${e}`);
    } finally {
      setDeleting(false);
    }
  };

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

        <MenuItem component={RouterLink} to={`${id_benchmark}`} onClick={() => setIsOpen(false)} sx={{ color: 'primary.main' }}>
          <ListItemIcon sx={{ color: 'primary.main' }}>
            <Icon icon={editFill} width={22} height={22} />
          </ListItemIcon>
          <ListItemText primary="Edit" primaryTypographyProps={{ variant: 'body2' }} />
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
        title="Delete Benchmark"
        description={`Are you sure you want to delete "${row?.name || ''}"?`}
        confirmLabel="Delete"
        color="error"
        loading={deleting}
        onClose={() => setConfirmOpen(false)}
        onConfirm={remove}
      />
    </>
  );
}

export default withSnackbar(BenchmarkMoreMenu)