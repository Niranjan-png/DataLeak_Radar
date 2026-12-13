import { registerSchema } from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from '../../components/auth/AuthShell.jsx';
import {
  AlertBanner,
  Button,
  FormField,
  Input,
  PasswordInput,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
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
    <AuthShell
      panelLines={['Find it', 'first.']}
      kicker="New workspace"
      title="Create account"
      description="Set up your profile and, optionally, a dedicated organization workspace for your security team."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-accent-primary underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      {serverError ? (
        <AlertBanner variant="error" title="Registration failed" className="mb-5">
          {serverError}
        </AlertBanner>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Full Name" htmlFor="reg-name" error={errors.name?.message} required>
            <Input
              id="reg-name"
              type="text"
              autoComplete="name"
              placeholder="Jane Analyst"
              className="h-11"
              hasError={Boolean(errors.name)}
              {...register('name')}
            />
          </FormField>

          <FormField label="Work Email" htmlFor="reg-email" error={errors.email?.message} required>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="jane@company.com"
              className="h-11"
              hasError={Boolean(errors.email)}
              {...register('email')}
            />
          </FormField>
        </div>

        <FormField
          label="Password"
          htmlFor="reg-password"
          error={errors.password?.message}
          hint="At least 12 characters with uppercase, lowercase, a number and a symbol."
          required
        >
          <PasswordInput
            id="reg-password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            className="h-11"
            hasError={Boolean(errors.password)}
            {...register('password')}
          />
        </FormField>

        <FormField
          label="Organization Name (Optional)"
          htmlFor="reg-org"
          error={errors.organizationName?.message}
          hint="Leave blank if you will accept a team invitation after signing up."
        >
          <Input
            id="reg-org"
            type="text"
            placeholder="Acme Security Operations"
            className="h-11"
            hasError={Boolean(errors.organizationName)}
            {...register('organizationName')}
          />
        </FormField>

        <Button type="submit" size="lg" className="group w-full" loading={isSubmitting}>
          Create Account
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
