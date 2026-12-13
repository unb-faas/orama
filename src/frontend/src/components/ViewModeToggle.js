import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import listOutline from '@iconify/icons-eva/list-outline';
import gridOutline from '@iconify/icons-eva/grid-outline';
import { ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';

export function useViewMode(storageKey, defaultMode = 'cards') {
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved === 'cards' || saved === 'table' ? saved : defaultMode;
    } catch {
      return defaultMode;
    }
  });

  const handleViewModeChange = useCallback(
    (_, nextMode) => {
      if (!nextMode) return;
      setViewMode(nextMode);
      try {
        localStorage.setItem(storageKey, nextMode);
      } catch {
        // ignore storage errors
      }
    },
    [storageKey]
  );

  return [viewMode, handleViewModeChange];
}

ViewModeToggle.propTypes = {
  value: PropTypes.oneOf(['table', 'cards']).isRequired,
  onChange: PropTypes.func.isRequired
};

export default function ViewModeToggle({ value, onChange }) {
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={value}
      onChange={onChange}
      aria-label="View mode"
    >
      <ToggleButton value="table" aria-label="Table view">
        <Tooltip title="Table view" arrow>
          <Icon icon={listOutline} width={18} height={18} />
        </Tooltip>
      </ToggleButton>
      <ToggleButton value="cards" aria-label="Cards view">
        <Tooltip title="Cards view" arrow>
          <Icon icon={gridOutline} width={18} height={18} />
        </Tooltip>
      </ToggleButton>
    </ToggleButtonGroup>
  );
}
