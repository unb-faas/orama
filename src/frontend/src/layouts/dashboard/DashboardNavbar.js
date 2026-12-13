import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import menu2Fill from '@iconify/icons-eva/menu-2-fill';
import logOutOutline from '@iconify/icons-eva/log-out-outline';
import settings2Outline from '@iconify/icons-eva/settings-2-outline';
// material
import { alpha, styled } from '@mui/material/styles';
import {
  Box,
  Stack,
  AppBar,
  Toolbar,
  IconButton,
  Avatar,
  Typography,
  Tooltip
} from '@mui/material';
// components
import { MHidden } from '../../components/@material-extend';
import Logo from '../../components/Logo';
import PredictorModelDialog from '../../components/PredictorModelDialog';
import { useAuth } from '../../context/AuthContext';

// ----------------------------------------------------------------------

const APPBAR_MOBILE = 64;
const APPBAR_DESKTOP = 72;

const RootStyle = styled(AppBar)(({ theme }) => ({
  boxShadow: 'none',
  backdropFilter: 'blur(6px)',
  WebkitBackdropFilter: 'blur(6px)',
  backgroundColor: alpha(theme.palette.background.default, 0.92),
  borderBottom: `1px solid ${theme.palette.divider}`,
  zIndex: theme.zIndex.drawer + 1
}));

const ToolbarStyle = styled(Toolbar)(({ theme }) => ({
  minHeight: APPBAR_MOBILE,
  [theme.breakpoints.up('lg')]: {
    minHeight: APPBAR_DESKTOP,
    padding: theme.spacing(0, 3)
  }
}));

const UserCardStyle = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  height: 44,
  gap: theme.spacing(1.25),
  padding: theme.spacing(0, 1.5),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: alpha(theme.palette.grey[500], 0.08),
  border: `1px solid ${alpha(theme.palette.grey[500], 0.16)}`
}));

// ----------------------------------------------------------------------

DashboardNavbar.propTypes = {
  onOpenSidebar: PropTypes.func
};

export default function DashboardNavbar({ onOpenSidebar }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [openPredictorDialog, setOpenPredictorDialog] = useState(false);

  const username = user?.username || 'User';
  const initial = username.charAt(0).toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <RootStyle>
      <ToolbarStyle>
        <MHidden width="lgUp">
          <IconButton onClick={onOpenSidebar} sx={{ mr: 1, color: 'text.primary' }}>
            <Icon icon={menu2Fill} />
          </IconButton>
        </MHidden>

        <Box
          component={RouterLink}
          to="/dashboard/app"
          sx={{ display: 'inline-flex', textDecoration: 'none' }}
        >
          <Logo />
        </Box>

        <Box sx={{ flexGrow: 1 }} />

        <Stack direction="row" alignItems="center" spacing={1.5}>
          <UserCardStyle>
            <Avatar
              sx={{
                width: 28,
                height: 28,
                fontSize: '0.8rem',
                fontWeight: 700,
                bgcolor: '#ff6600',
                color: '#fff'
              }}
            >
              {initial}
            </Avatar>
            <Typography
              variant="subtitle2"
              sx={{ color: 'text.primary', display: { xs: 'none', sm: 'block' } }}
            >
              {username}
            </Typography>
          </UserCardStyle>

          <Tooltip title="Code Prediction Model Settings" arrow>
            <IconButton
              color="primary"
              onClick={() => setOpenPredictorDialog(true)}
              sx={{
                height: 44,
                width: 44,
                borderRadius: 1,
                border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.35)}`
              }}
            >
              <Icon icon={settings2Outline} width={20} height={20} />
            </IconButton>
          </Tooltip>

          <Tooltip title="Logout" arrow>
            <IconButton
              color="error"
              onClick={handleLogout}
              sx={{
                height: 44,
                width: 44,
                borderRadius: 1,
                border: (theme) => `1px solid ${alpha(theme.palette.error.main, 0.5)}`
              }}
            >
              <Icon icon={logOutOutline} width={20} height={20} />
            </IconButton>
          </Tooltip>
        </Stack>
      </ToolbarStyle>
      <PredictorModelDialog
        open={openPredictorDialog}
        onClose={() => setOpenPredictorDialog(false)}
      />
    </RootStyle>
  );
}
