import PropTypes from 'prop-types';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Icon } from '@iconify/react';
import chevronLeftFill from '@iconify/icons-eva/chevron-left-fill';
import chevronRightFill from '@iconify/icons-eva/chevron-right-fill';
// material
import { styled } from '@mui/material/styles';
import { Box, Drawer, IconButton, Tooltip } from '@mui/material';
// components
import Scrollbar from '../../components/Scrollbar';
import NavSection from '../../components/NavSection';
import { MHidden } from '../../components/@material-extend';
//
import sidebarConfig from './SidebarConfig';

// ----------------------------------------------------------------------

const DRAWER_WIDTH = 280;
const COLLAPSED_DRAWER_WIDTH = 76;
const APPBAR_DESKTOP = 72;

const RootStyle = styled('div', {
  shouldForwardProp: (prop) => prop !== 'collapsed'
})(({ theme, collapsed }) => ({
  [theme.breakpoints.up('lg')]: {
    flexShrink: 0,
    width: collapsed ? COLLAPSED_DRAWER_WIDTH : DRAWER_WIDTH,
    transition: theme.transitions.create('width', {
      duration: theme.transitions.duration.shorter
    })
  }
}));

// ----------------------------------------------------------------------

DashboardSidebar.propTypes = {
  isOpenSidebar: PropTypes.bool,
  onCloseSidebar: PropTypes.func,
  isCollapsed: PropTypes.bool,
  onToggleCollapse: PropTypes.func
};

export default function DashboardSidebar({
  isOpenSidebar,
  onCloseSidebar,
  isCollapsed = false,
  onToggleCollapse
}) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (isOpenSidebar) {
      onCloseSidebar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const renderContent = (collapsed = false) => (
    <Scrollbar
      sx={{
        height: '100%',
        '& .simplebar-content': { height: '100%', display: 'flex', flexDirection: 'column' }
      }}
    >
      <Box
        sx={{
          px: collapsed ? 1 : 2,
          py: 1.5,
          display: 'flex',
          justifyContent: collapsed ? 'center' : 'flex-end',
          alignItems: 'center'
        }}
      >
        {onToggleCollapse && (
          <Tooltip title={collapsed ? 'Expand menu' : 'Collapse menu'} placement="right" arrow>
            <IconButton
              onClick={onToggleCollapse}
              size="small"
              sx={{
                border: (theme) => `1px solid ${theme.palette.divider}`,
                bgcolor: 'background.paper'
              }}
            >
              <Icon icon={collapsed ? chevronRightFill : chevronLeftFill} width={20} height={20} />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      <NavSection navConfig={sidebarConfig} collapsed={collapsed} />

      <Box sx={{ flexGrow: 1 }} />
    </Scrollbar>
  );

  return (
    <RootStyle collapsed={isCollapsed}>
      <MHidden width="lgUp">
        <Drawer
          open={isOpenSidebar}
          onClose={onCloseSidebar}
          PaperProps={{
            sx: { width: DRAWER_WIDTH, pt: 1 }
          }}
        >
          {renderContent(false)}
        </Drawer>
      </MHidden>

      <MHidden width="lgDown">
        <Drawer
          open
          variant="persistent"
          PaperProps={{
            sx: {
              width: isCollapsed ? COLLAPSED_DRAWER_WIDTH : DRAWER_WIDTH,
              top: APPBAR_DESKTOP,
              height: `calc(100% - ${APPBAR_DESKTOP}px)`,
              bgcolor: 'background.default',
              overflowX: 'hidden',
              transition: (theme) =>
                theme.transitions.create('width', {
                  duration: theme.transitions.duration.shorter
                })
            }
          }}
        >
          {renderContent(isCollapsed)}
        </Drawer>
      </MHidden>
    </RootStyle>
  );
}
