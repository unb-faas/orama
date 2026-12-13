import { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import plusFill from '@iconify/icons-eva/plus-fill';
import editOutline from '@iconify/icons-eva/edit-outline';
import trash2Outline from '@iconify/icons-eva/trash-2-outline';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { api } from '../services';

export default function InputLevelsDialog({ open, onClose, onChanged }) {
  const [levels, setLevels] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', slug: '', description: '', active: 1 });

  const loadLevels = useCallback(async () => {
    try {
      const res = await api.backendClient.get('inputLevel', { params: { size: 100 } });
      setLevels(res.data?.data || []);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to load input levels');
    }
  }, []);

  useEffect(() => {
    if (open) {
      setError('');
      setEditing(null);
      setForm({ name: '', slug: '', description: '', active: 1 });
      loadLevels();
    }
  }, [open, loadLevels]);

  const handleSave = async () => {
    if (!form.name.trim()) {
      setError('Name is required.');
      return;
    }
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        description: form.description.trim(),
        active: form.active
      };
      if (editing) {
        await api.backendClient.put(`inputLevel/${editing.id}`, payload);
      } else {
        await api.backendClient.post('inputLevel', payload);
      }
      setEditing(null);
      setForm({ name: '', slug: '', description: '', active: 1 });
      await loadLevels();
      if (onChanged) onChanged();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to save input level');
    }
  };

  const handleToggleActive = async (item) => {
    try {
      await api.backendClient.put(`inputLevel/${item.id}`, { active: item.active ? 0 : 1 });
      await loadLevels();
      if (onChanged) onChanged();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to update status');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.backendClient.delete(`inputLevel/${id}`);
      await loadLevels();
      if (onChanged) onChanged();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to delete input level');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Manage Input Levels</DialogTitle>
      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box sx={{ p: 2, mb: 2.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
          <Typography variant="subtitle2" gutterBottom>
            {editing ? `Edit Input Level: ${editing.name}` : 'Add New Input Level'}
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} mb={1.5}>
            <TextField
              size="small"
              label="Name"
              fullWidth
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <TextField
              size="small"
              label="Slug (optional)"
              fullWidth
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="e.g. default, low, medium, high"
            />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
            <TextField
              size="small"
              label="Description"
              fullWidth
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            {editing && (
              <Button
                size="small"
                color="inherit"
                onClick={() => {
                  setEditing(null);
                  setForm({ name: '', slug: '', description: '', active: 1 });
                }}
              >
                Cancel
              </Button>
            )}
            <Button
              variant="contained"
              startIcon={<Icon icon={plusFill} />}
              onClick={handleSave}
              sx={{ whiteSpace: 'nowrap' }}
            >
              {editing ? 'Update' : 'Add Level'}
            </Button>
          </Stack>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Slug</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Active</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {levels.map((item) => (
                <TableRow key={item.id} hover>
                  <TableCell>
                    <strong>{item.name}</strong>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" variant="outlined" label={item.slug} />
                  </TableCell>
                  <TableCell>{item.description || '-'}</TableCell>
                  <TableCell>
                    <Switch
                      size="small"
                      checked={Boolean(item.active)}
                      onChange={() => handleToggleActive(item)}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      onClick={() => {
                        setEditing(item);
                        setForm({
                          name: item.name || '',
                          slug: item.slug || '',
                          description: item.description || '',
                          active: item.active
                        });
                      }}
                    >
                      <Icon icon={editOutline} />
                    </IconButton>
                    <IconButton size="small" color="error" onClick={() => handleDelete(item.id)}>
                      <Icon icon={trash2Outline} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

InputLevelsDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onChanged: PropTypes.func
};
