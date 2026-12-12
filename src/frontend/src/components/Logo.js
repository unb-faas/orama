import PropTypes from 'prop-types';
import { Box } from '@mui/material';

// ----------------------------------------------------------------------

Logo.propTypes = {
  sx: PropTypes.object
};

export default function Logo({ sx }) {
  return (
    <Box
      component="img"
      src="/static/orama-logo.png"
      alt="Orama++"
      sx={{
        height: 40,
        width: 'auto',
        objectFit: 'contain',
        display: 'block',
        ...sx
      }}
    />
  );
}
