import { ConfirmProvider } from 'material-ui-confirm';
// context
import { AuthProvider } from './context/AuthContext';
// routes
import Router from './routes';
// theme
import ThemeConfig from './theme';
// components
import ScrollToTop from './components/ScrollToTop';

// ----------------------------------------------------------------------

export default function App() {
  return (
    <AuthProvider>
      <ConfirmProvider>
        <ThemeConfig>
          <ScrollToTop />
          <Router />
        </ThemeConfig>
      </ConfirmProvider>
    </AuthProvider>
  );
}
