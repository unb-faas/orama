import PropTypes from 'prop-types';
import { Navigate, useRoutes } from 'react-router-dom';
// layouts
import DashboardLayout from './layouts/dashboard';
import LogoOnlyLayout from './layouts/LogoOnlyLayout';
// context
import { useAuth } from './context/AuthContext';
// pages
import Login from './pages/Auth/Login';
import DashboardApp from './pages/Dashboard/DashboardApp';
import Worker from './pages/Worker/Index';
import Provider from './pages/Provider/Index';
import ProviderForm from './pages/Provider/Form';
import UseCases from './pages/UseCase/Index';
import UseCasesForm from './pages/UseCase/Form';
import Benchmarks from './pages/Benchmark/Index';
import BenchmarksForm from './pages/Benchmark/Form';
import BenchmarksCompare from './pages/Benchmark/Compare';
import BenchmarkExecutions from './pages/BenchmarkExecutions/Index';
import Experiments from './pages/Experiment/Index';
import ExperimentForm from './pages/Experiment/Form';
import ExperimentDetail from './pages/Experiment/Detail';
import FactorialDesign from './pages/FactorialDesign/Index';
import FactorialDesignForm from './pages/FactorialDesign/Form';
import FactorialDesignAnalysis from './pages/FactorialDesign/Analysis';
import TrainingIndex from './pages/Training/Index';
import TrainingDetail from './pages/Training/Detail';
import PredictionIndex from './pages/Prediction/Index';
import NotFound from './pages/Common/Page404';

// ----------------------------------------------------------------------

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

ProtectedRoute.propTypes = {
  children: PropTypes.node
};

function GuestRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  return isAuthenticated ? <Navigate to="/dashboard/app" replace /> : children;
}

GuestRoute.propTypes = {
  children: PropTypes.node
};

export default function Router() {
  return useRoutes([
    {
      path: '/login',
      element: (
        <GuestRoute>
          <Login />
        </GuestRoute>
      )
    },
    {
      path: '/dashboard',
      element: (
        <ProtectedRoute>
          <DashboardLayout />
        </ProtectedRoute>
      ),
      children: [
        { path: 'app', element: <DashboardApp /> },
        { path: 'workers', element: <Worker /> },
        { path: 'providers', element: <Provider /> },
        { path: 'providers/create', element: <ProviderForm /> },
        { path: 'providers/:id', element: <ProviderForm /> },
        { path: 'benchmarks', element: <Benchmarks /> },
        { path: 'benchmarks/create', element: <BenchmarksForm /> },
        { path: 'benchmarks/:id', element: <BenchmarksForm /> },
        { path: 'benchmarks/executions/:id', element: <BenchmarkExecutions /> },
        { path: 'benchmarks/compare/:ids', element: <BenchmarksCompare /> },
        { path: 'experiments', element: <Experiments /> },
        { path: 'experiments/create', element: <ExperimentForm /> },
        { path: 'experiments/:id', element: <ExperimentForm /> },
        { path: 'experiments/:id/view', element: <ExperimentDetail /> },
        { path: 'factorialDesigns/create', element: <FactorialDesignForm /> },
        { path: 'factorialDesigns/:id/analysis', element: <FactorialDesignAnalysis /> },
        { path: 'factorialDesigns/:id', element: <FactorialDesignForm /> },
        { path: 'factorialDesigns', element: <FactorialDesign /> },
        { path: 'usecases/create', element: <UseCasesForm /> },
        { path: 'usecases/:id', element: <UseCasesForm /> },
        { path: 'usecases', element: <UseCases /> },
        { path: 'training', element: <TrainingIndex /> },
        { path: 'training/:id', element: <TrainingDetail /> },
        { path: 'codeprediction', element: <PredictionIndex /> }
      ]
    },
    {
      path: '/',
      element: <LogoOnlyLayout />,
      children: [
        { path: '404', element: <NotFound /> },
        { path: '/', element: <Navigate to="/dashboard/app" /> },
        { path: '*', element: <Navigate to="/404" /> }
      ]
    },

    { path: '*', element: <Navigate to="/404" replace /> }
  ]);
}
