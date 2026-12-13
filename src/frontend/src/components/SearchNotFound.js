import PropTypes from 'prop-types';
// material
import { Paper, Typography } from '@mui/material';

// ----------------------------------------------------------------------

SearchNotFound.propTypes = {
  searchQuery: PropTypes.string,
  hasFilters: PropTypes.bool
};

export default function SearchNotFound({ searchQuery = '', hasFilters = false, ...other }) {
  const trimmedQuery = typeof searchQuery === 'string' ? searchQuery.trim() : '';

  return (
    <Paper {...other}>
      <Typography gutterBottom align="center" variant="subtitle1">
        No results found
      </Typography>
      <Typography variant="body2" align="center" color="text.secondary">
        {trimmedQuery ? (
          <>
            No results found for <strong>&quot;{trimmedQuery}&quot;</strong>. Try checking for
            typos or adjusting your filters.
          </>
        ) : hasFilters ? (
          'No results found matching the applied filters.'
        ) : (
          'No records found.'
        )}
      </Typography>
    </Paper>
  );
}
