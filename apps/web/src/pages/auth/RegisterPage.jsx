import { registerSchema } from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Shield, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { AlertBanner, Button, FormField, Input } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      organizationName: '',
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const payload = {
        name: values.name,
        email: values.email,
        password: values.password,
        ...(values.organizationName?.trim()
          ? { organizationName: values.organizationName.trim() }
          : {}),
      };
      await registerAccount(payload);
      navigate('/overview', { replace: true });
    } catch (err) {
      setServerError(err.message ?? 'Registration failed');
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
              Unified Sensitive Data Exposure Detection Platform
            </p>
          </div>
        </div>

        <div className="rounded-md border border-border-subtle bg-surface p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-ink-primary">Create account</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Provision your user profile and optionally initialize a dedicated organization tenant.
            </p>
          </div>

          {serverError ? (
            <AlertBanner variant="error" title="Registration failed" className="mb-4">
              {serverError}
            </AlertBanner>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField label="Full Name" htmlFor="reg-name" error={errors.name?.message} required>
              <Input
                id="reg-name"
                type="text"
                autoComplete="name"
                placeholder="Jane Analyst"
                hasError={Boolean(errors.name)}
                {...register('name')}
              />
            </FormField>

            <FormField
              label="Work Email"
              htmlFor="reg-email"
              error={errors.email?.message}
              required
            >
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="jane@company.com"
                hasError={Boolean(errors.email)}
                {...register('email')}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="reg-password"
              error={errors.password?.message}
              hint="Minimum 12 characters with uppercase, lowercase, number, and symbol."
              required
            >
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Create a strong password"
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

            <FormField
              label="Organization Name (Optional)"
              htmlFor="reg-org"
              error={errors.organizationName?.message}
              hint="Leave blank if accepting an existing team invitation after sign-up."
            >
              <Input
                id="reg-org"
                type="text"
                placeholder="Acme Security Operations"
                hasError={Boolean(errors.organizationName)}
                {...register('organizationName')}
              />
            </FormField>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              <UserPlus className="h-3.5 w-3.5" />
              Create Account
            </Button>
          </form>

          <div className="mt-5 border-t border-border-subtle pt-4 text-center text-xs text-ink-secondary">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-accent-primary hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
