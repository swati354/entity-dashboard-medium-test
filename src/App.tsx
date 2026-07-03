import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { SystemUsersDashboard } from './components/SystemUsersDashboard';

function SignInGate() {
  const { isAuthenticated, isLoading, login, error } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50">
        <div className="rounded-xl border border-gray-200 bg-white p-8 shadow text-center">
          <h1 className="text-xl font-semibold text-gray-900">System Users Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">Sign in to view and explore your Automation Cloud users</p>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <button
            type="button"
            onClick={login}
            className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Sign in with UiPath
          </button>
        </div>
      </div>
    );
  }

  return <SystemUsersDashboard />;
}

export function App() {
  return (
    <AuthProvider>
      <SignInGate />
    </AuthProvider>
  );
}