import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import eyeFill from '@iconify/icons-eva/eye-fill';
import eyeOffFill from '@iconify/icons-eva/eye-off-fill';
// material
import { styled } from '@mui/material/styles';
import {
  Box,
  Card,
  Stack,
  Alert,
  Button,
  Container,
  TextField,
  Typography,
  IconButton,
  InputAdornment
} from '@mui/material';
// components
import Page from '../../components/Page';
import Logo from '../../components/Logo';
import { useAuth } from '../../context/AuthContext';

// ----------------------------------------------------------------------

const RootStyle = styled(Page)(({ theme }) => ({
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#ffffff',
  padding: theme.spacing(2)
}));

const CardStyle = styled(Card)(({ theme }) => ({
  width: '100%',
  maxWidth: 440,
  padding: theme.spacing(4.5),
  boxShadow: theme.customShadows?.z16 || theme.shadows[8]
}));

// ----------------------------------------------------------------------

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
      navigate('/dashboard/app', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid username or password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RootStyle title="Login | Orama++">
      <Container maxWidth="sm" sx={{ display: 'flex', justifyContent: 'center' }}>
        <CardStyle>
          <Stack spacing={3}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 1 }}>
              <Logo sx={{ height: 52, width: 'auto' }} />
            </Box>

            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="h4" gutterBottom>
                Sign in
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Enter your credentials
              </Typography>
            </Box>

            {error && <Alert severity="error">{error}</Alert>}

            <form onSubmit={handleSubmit}>
              <Stack spacing={2.5}>
                <TextField
                  fullWidth
                  label="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoFocus
                />

                <TextField
                  fullWidth
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={() => setShowPassword((prev) => !prev)}
                          edge="end"
                        >
                          <Icon icon={showPassword ? eyeFill : eyeOffFill} />
                        </IconButton>
                      </InputAdornment>
                    )
                  }}
                />

                <Button
                  fullWidth
                  size="large"
                  type="submit"
                  variant="contained"
                  disabled={submitting}
                  sx={{
                    bgcolor: '#ff6600',
                    '&:hover': { bgcolor: '#e65c00' }
                  }}
                >
                  {submitting ? 'Signing in...' : 'Login'}
                </Button>
              </Stack>
            </form>
          </Stack>
        </CardStyle>
      </Container>
    </RootStyle>
  );
}
