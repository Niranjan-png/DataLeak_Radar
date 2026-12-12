import { acceptInvitationSchema, createOrganizationSchema } from '@dataleak/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  acceptOrganizationInvitation,
  createOrganization,
} from '../../services/organization.service.js';
import { AlertBanner, Button, FormField, Input, Modal, Textarea } from '../ui/index.js';

export function CreateOrganizationModal({ open, onClose }) {
  const { reloadProfile, switchOrganization } = useAuth();
  const { pushToast } = useToast();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: { name: '', slug: '', description: '' },
  });

  const handleClose = () => {
    setServerError('');
    reset();
    onClose();
  };

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const payload = {
        name: values.name,
        ...(values.slug?.trim() ? { slug: values.slug.trim().toLowerCase() } : {}),
        ...(values.description?.trim() ? { description: values.description.trim() } : {}),
      };
      const result = await createOrganization(payload);
      await reloadProfile();
      await switchOrganization(result.organization.id);
      pushToast({
        variant: 'success',
        title: 'Organization created',
        description: `Switched active workspace to ${result.organization.name}.`,
      });
      handleClose();
    } catch (err) {
      setServerError(err.message ?? 'Unable to create organization');
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create organization"
      description="Provision an isolated multi-tenant workspace with you as initial ADMIN."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-org-form"
            size="sm"
            loading={isSubmitting}
          >
            <Building2 className="h-3.5 w-3.5" />
            Create Organization
          </Button>
        </>
      }
    >
      {serverError ? (
        <AlertBanner variant="error" title="Creation failed" className="mb-4">
          {serverError}
        </AlertBanner>
      ) : null}

      <form id="create-org-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          label="Organization Name"
          htmlFor="create-org-name"
          error={errors.name?.message}
          required
        >
          <Input
            id="create-org-name"
            placeholder="Acme Cloud Security"
            hasError={Boolean(errors.name)}
            {...register('name')}
          />
        </FormField>

        <FormField
          label="Custom Slug (Optional)"
          htmlFor="create-org-slug"
          error={errors.slug?.message}
          hint="Lowercase letters, numbers, and hyphens only. Generated automatically if omitted."
        >
          <Input
            id="create-org-slug"
            placeholder="acme-cloud-security"
            hasError={Boolean(errors.slug)}
            {...register('slug')}
          />
        </FormField>

        <FormField
          label="Description (Optional)"
          htmlFor="create-org-desc"
          error={errors.description?.message}
        >
          <Textarea
            id="create-org-desc"
            placeholder="Primary production security workspace"
            hasError={Boolean(errors.description)}
            {...register('description')}
          />
        </FormField>
      </form>
    </Modal>
  );
}

export function AcceptInvitationModal({ open, onClose }) {
  const { reloadProfile, switchOrganization } = useAuth();
  const { pushToast } = useToast();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: { token: '' },
  });

  const handleClose = () => {
    setServerError('');
    reset();
    onClose();
  };

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const result = await acceptOrganizationInvitation(values.token);
      await reloadProfile();
      await switchOrganization(result.organization.id);
      pushToast({
        variant: 'success',
        title: 'Invitation accepted',
        description: `Joined ${result.organization.name} as ${result.organization.role}.`,
      });
      handleClose();
    } catch (err) {
      setServerError(err.message ?? 'Unable to accept invitation');
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Accept organization invitation"
      description="Enter the invitation token issued for your authenticated email address."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="accept-invite-form"
            size="sm"
            loading={isSubmitting}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Join Organization
          </Button>
        </>
      }
    >
      {serverError ? (
        <AlertBanner variant="error" title="Verification failed" className="mb-4">
          {serverError}
        </AlertBanner>
      ) : null}

      <form id="accept-invite-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          label="Invitation Token"
          htmlFor="invite-token-input"
          error={errors.token?.message}
          required
        >
          <Input
            id="invite-token-input"
            className="font-mono text-xs"
            placeholder="Paste 64-character invitation token"
            hasError={Boolean(errors.token)}
            {...register('token')}
          />
        </FormField>
      </form>
    </Modal>
  );
}
