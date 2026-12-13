import { loginSchema } from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/auth/AuthShell.jsx';
import {
  AlertBanner,
  Button,
  FormField,
  Input,
  PasswordInput,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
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
    <AuthShell
      panelLines={['Welcome', 'back.']}
      kicker="Console access"
      title="Sign in to your console"
      description="Authenticate with your organization credentials to manage scans, findings and incidents."
      footer={
        <>
          New to DataLeak Radar?{' '}
          <Link
            to="/register"
            className="font-semibold text-accent-primary underline-offset-4 hover:underline"
          >
            Create an organization workspace
          </Link>
        </>
      }
    >
      {serverError ? (
        <AlertBanner variant="error" title="Authentication failed" className="mb-5">
          {serverError}
        </AlertBanner>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <FormField label="Work Email" htmlFor="login-email" error={errors.email?.message} required>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="security@company.com"
            className="h-11"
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
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            className="h-11"
            hasError={Boolean(errors.password)}
            {...register('password')}
          />
        </FormField>

        <Button type="submit" size="lg" className="group w-full" loading={isSubmitting}>
          Sign In
          {!isSubmitting ? (
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          ) : null}
        </Button>
      </form>
    </AuthShell>
  );
}
