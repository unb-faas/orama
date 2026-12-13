import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { Stack, Typography, Button, Box, Alert, Chip } from '@mui/material';
import AceEditor from 'react-ace';
import 'ace-builds/src-noconflict/mode-json';
import 'ace-builds/src-noconflict/theme-github';

const JsonParametersEditor = ({
  value,
  onChange,
  onBlur,
  error,
  name = 'parameters-editor',
  label = 'Parameters (JSON)',
  height = '220px'
}) => {
  const jsonError = useMemo(() => {
    if (!value || !String(value).trim()) {
      return null;
    }
    try {
      JSON.parse(value);
      return null;
    } catch (err) {
      return err.message;
    }
  }, [value]);

  const handleFormat = () => {
    try {
      const formatted = JSON.stringify(JSON.parse(value || '{}'), null, 2);
      onChange(formatted);
    } catch {
      // ignored when invalid
    }
  };

  const displayError = jsonError || error;

  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Typography variant="subtitle2">{label}</Typography>
          <Chip
            size="small"
            label={jsonError ? 'Invalid JSON' : 'Valid JSON'}
            color={jsonError ? 'error' : 'success'}
            variant="outlined"
          />
        </Stack>
        <Button size="small" variant="outlined" disabled={Boolean(jsonError)} onClick={handleFormat}>
          Format JSON
        </Button>
      </Stack>
      <Box
        sx={{
          border: (theme) =>
            `1px solid ${displayError ? theme.palette.error.main : theme.palette.divider}`,
          borderRadius: 1,
          overflow: 'hidden'
        }}
      >
        <AceEditor
          mode="json"
          theme="github"
          name={name}
          width="100%"
          height={height}
          fontSize={14}
          value={value || ''}
          onChange={onChange}
          onBlur={onBlur}
          setOptions={{
            useWorker: false,
            showLineNumbers: true,
            tabSize: 2,
            showPrintMargin: false
          }}
        />
      </Box>
      {displayError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {displayError}
        </Alert>
      )}
    </Box>
  );
};

JsonParametersEditor.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  onBlur: PropTypes.func,
  error: PropTypes.string,
  name: PropTypes.string,
  label: PropTypes.string,
  height: PropTypes.string
};

export default JsonParametersEditor;
