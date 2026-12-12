import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import pieChart2Fill from '@iconify/icons-eva/pie-chart-2-fill';
import cloudFilled from '@iconify/icons-ant-design/cloud-filled';
import toolsIcon from '@iconify/icons-bi/tools';
import testIcon from '@iconify/icons-grommet-icons/test';
import percentIcon from '@iconify/icons-bi/percent';
import hammerIcon from '@iconify/icons-bi/hammer';
import dingtalkIcon from '@iconify/icons-ant-design/dingtalk';
// material
import { alpha } from '@mui/material/styles';
import { Box, Stack, Typography } from '@mui/material';

// ----------------------------------------------------------------------

const SECTION_ICONS = {
  dashboard: pieChart2Fill,
  workers: hammerIcon,
  providers: cloudFilled,
  usecases: toolsIcon,
  benchmarks: testIcon,
  factorialDesigns: percentIcon,
  codeprediction: dingtalkIcon
};

PageTitle.propTypes = {
  section: PropTypes.oneOf(Object.keys(SECTION_ICONS)).isRequired,
  children: PropTypes.node.isRequired,
  sx: PropTypes.object
};

export default function PageTitle({ section, children, sx }) {
  const icon = SECTION_ICONS[section];

  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={sx}>
      {icon && (
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 38,
            height: 38,
            borderRadius: 1,
            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
            color: 'primary.main',
            flexShrink: 0
          }}
        >
          <Icon icon={icon} width={22} height={22} />
        </Box>
      )}
      <Typography variant="h4">{children}</Typography>
    </Stack>
  );
}
