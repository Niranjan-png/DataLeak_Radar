import { loginSchema } from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Shield } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertBanner, Button, FormField, Input } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const redirectTo = location.state?.from?.pathname ?? '/overview';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await login(values);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(err.message ?? 'Unable to sign in');
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-canvas px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border-subtle bg-surface text-accent-primary">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-ink-primary">DataLeak Radar</h1>
            <p className="text-xs text-ink-secondary">
              Enterprise Sensitive Data Exposure Monitoring
            </p>
          </div>
        </div>

        <div className="rounded-md border border-border-subtle bg-surface p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-ink-primary">Sign in to your console</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Authenticate with your organization credentials to manage scans, findings, and
              incidents.
            </p>
          </div>

          {serverError ? (
            <AlertBanner variant="error" title="Authentication failed" className="mb-4">
              {serverError}
            </AlertBanner>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField
              label="Work Email"
              htmlFor="login-email"
              error={errors.email?.message}
              required
            >
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="security@company.com"
                hasError={Boolean(errors.email)}
                {...register('email')}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="login-password"
              error={errors.password?.message}
              required
            >
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="pr-10"
                  hasError={Boolean(errors.password)}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-secondary hover:text-ink-primary"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </FormField>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              <Lock className="h-3.5 w-3.5" />
              Sign In
            </Button>
          </form>

          <div className="mt-5 border-t border-border-subtle pt-4 text-center text-xs text-ink-secondary">
            Need an account?{' '}
            <Link to="/register" className="font-medium text-accent-primary hover:underline">
              Create organization workspace
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
