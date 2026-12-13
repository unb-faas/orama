import { useState } from 'react';
import PropTypes from 'prop-types';
import { Icon } from '@iconify/react';
import pieChart2Fill from '@iconify/icons-eva/pie-chart-2-fill';
import cloudFilled from '@iconify/icons-ant-design/cloud-filled';
import toolsIcon from '@iconify/icons-bi/tools';
import testIcon from '@iconify/icons-grommet-icons/test';
import percentIcon from '@iconify/icons-bi/percent';
import hammerIcon from '@iconify/icons-bi/hammer';
import dingtalkIcon from '@iconify/icons-ant-design/dingtalk';
import layersFill from '@iconify/icons-eva/layers-fill';
import autoFixHighIcon from '@iconify/icons-ic/baseline-auto-fix-high';
import infoOutline from '@iconify/icons-eva/info-outline';
// material
import { alpha } from '@mui/material/styles';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography
} from '@mui/material';

// ----------------------------------------------------------------------

const SECTION_ICONS = {
  dashboard: pieChart2Fill,
  workers: hammerIcon,
  providers: cloudFilled,
  usecases: toolsIcon,
  benchmarks: testIcon,
  experiments: layersFill,
  factorialDesigns: percentIcon,
  training: autoFixHighIcon,
  codeprediction: dingtalkIcon
};

PageTitle.propTypes = {
  section: PropTypes.oneOf(Object.keys(SECTION_ICONS)).isRequired,
  children: PropTypes.node.isRequired,
  sx: PropTypes.object,
  info: PropTypes.shape({
    title: PropTypes.string.isRequired,
    purpose: PropTypes.string.isRequired,
    operations: PropTypes.arrayOf(
      PropTypes.shape({
        name: PropTypes.string.isRequired,
        description: PropTypes.string.isRequired
      })
    ),
    tip: PropTypes.string
  })
};

export default function PageTitle({ section, children, sx, info }) {
  const icon = SECTION_ICONS[section];
  const [openInfo, setOpenInfo] = useState(false);

  return (
    <>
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
        {info && (
          <Tooltip title="About this section" arrow>
            <IconButton
              size="small"
              color="primary"
              aria-label="About this section"
              onClick={() => setOpenInfo(true)}
            >
              <Icon icon={infoOutline} width={22} height={22} />
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      {info && (
        <Dialog
          open={openInfo}
          onClose={() => setOpenInfo(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>
            <Stack direction="row" alignItems="center" spacing={1.5}>
              {icon && (
                <Box
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 32,
                    height: 32,
                    borderRadius: 1,
                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                    color: 'primary.main',
                    flexShrink: 0
                  }}
                >
                  <Icon icon={icon} width={18} height={18} />
                </Box>
              )}
              <Typography variant="h6">{info.title}</Typography>
            </Stack>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="subtitle2" color="text.primary" gutterBottom>
                  What is it for?
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {info.purpose}
                </Typography>
              </Box>

              {info.operations && info.operations.length > 0 && (
                <Box>
                  <Typography variant="subtitle2" color="text.primary" gutterBottom>
                    Available Operations
                  </Typography>
                  <Stack spacing={1}>
                    {info.operations.map((op) => (
                      <Box key={op.name}>
                        <Typography variant="body2" color="text.secondary">
                          <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
                            {op.name}:{' '}
                          </Box>
                          {op.description}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              )}

              {info.tip && <Alert severity="info">{info.tip}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button variant="contained" onClick={() => setOpenInfo(false)}>
              Close
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
