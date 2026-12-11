import { zodResolver } from '@hookform/resolvers/zod';
import { Server, X } from 'lucide-react';
import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import {
  useCreateMediaServer,
  useUpdateMediaServer,
} from '@/features/media-servers/api/manage-media-servers';
import {
  mediaServerFormSchema,
  type MediaServerFormValues,
} from '@/features/media-servers/schemas/media-server-schema';
import {
  MEDIA_SERVER_PORT_DEFAULTS,
  type MediaServerDTO,
  type MediaServerType,
} from '@/features/media-servers/types/media-server';

type MediaServerFormDialogProps = {
  open: boolean;
  server?: MediaServerDTO | null;
  onClose: () => void;
  onSuccess?: (server: MediaServerDTO) => void;
};

export const MediaServerFormDialog: React.FC<MediaServerFormDialogProps> = ({
  open,
  server,
  onClose,
  onSuccess,
}) => {
  const { addNotification } = useNotifications();
  const createMutation = useCreateMediaServer();
  const updateMutation = useUpdateMediaServer();
  const isEditing = Boolean(server);

  const form = useForm<MediaServerFormValues>({
    resolver: zodResolver(mediaServerFormSchema),
    defaultValues: {
      name: '',
      type: 'mediamtx',
      host: '',
      rtsp_port: MEDIA_SERVER_PORT_DEFAULTS.mediamtx.rtsp_port,
      http_port: MEDIA_SERVER_PORT_DEFAULTS.mediamtx.http_port,
      webrtc_port: MEDIA_SERVER_PORT_DEFAULTS.mediamtx.webrtc_port,
      username: '',
      password: '',
    },
  });

  const previousTypeRef = useRef<MediaServerType>('mediamtx');

  useEffect(() => {
    if (!open) return;

    if (server) {
      previousTypeRef.current = server.type;
      form.reset({
        name: server.name,
        type: server.type,
        host: server.host,
        rtsp_port: server.rtsp_port ?? null,
        http_port: server.http_port ?? null,
        webrtc_port: server.webrtc_port ?? null,
        username: server.username ?? '',
        password: '',
      });
    } else {
      previousTypeRef.current = 'mediamtx';
      form.reset({
        name: '',
        type: 'mediamtx',
        host: '',
        rtsp_port: MEDIA_SERVER_PORT_DEFAULTS.mediamtx.rtsp_port,
        http_port: MEDIA_SERVER_PORT_DEFAULTS.mediamtx.http_port,
        webrtc_port: MEDIA_SERVER_PORT_DEFAULTS.mediamtx.webrtc_port,
        username: '',
        password: '',
      });
    }
  }, [open, server, form]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const selectedType = form.watch('type') ?? 'mediamtx';

  useEffect(() => {
    if (!open || isEditing) return;
    if (previousTypeRef.current === selectedType) return;

    const prevDefaults = MEDIA_SERVER_PORT_DEFAULTS[previousTypeRef.current];
    const nextDefaults = MEDIA_SERVER_PORT_DEFAULTS[selectedType];
    const currentValues = form.getValues();

    if (
      currentValues.rtsp_port === prevDefaults.rtsp_port ||
      currentValues.rtsp_port == null
    ) {
      form.setValue('rtsp_port', nextDefaults.rtsp_port);
    }
    if (
      currentValues.http_port === prevDefaults.http_port ||
      currentValues.http_port == null
    ) {
      form.setValue('http_port', nextDefaults.http_port);
    }
    if (
      currentValues.webrtc_port === prevDefaults.webrtc_port ||
      currentValues.webrtc_port == null
    ) {
      form.setValue('webrtc_port', nextDefaults.webrtc_port);
    }

    previousTypeRef.current = selectedType;
  }, [selectedType, open, isEditing, form]);

  if (!open) return null;

  const hints = MEDIA_SERVER_PORT_DEFAULTS[selectedType].hints;
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = form.handleSubmit(async (values) => {
    const basePayload = {
      name: values.name.trim(),
      type: values.type,
      host: values.host.trim(),
      rtsp_port: values.rtsp_port ?? null,
      http_port: values.http_port ?? null,
      webrtc_port: values.webrtc_port ?? null,
      username: values.username?.trim() ? values.username.trim() : null,
    };

    try {
      if (server) {
        const updatePayload = values.password?.length
          ? { ...basePayload, password: values.password }
          : basePayload;

        const updated = await updateMutation.mutateAsync({
          mediaServerId: server.media_server_id,
          data: updatePayload,
        });

        addNotification({
          type: 'success',
          title: 'Media Server updated',
          message: `${updated.name} configuration has been saved.`,
        });
        onSuccess?.(updated);
        onClose();
      } else {
        const created = await createMutation.mutateAsync({
          ...basePayload,
          password: values.password?.length ? values.password : null,
        });

        addNotification({
          type: 'success',
          title: 'Media Server registered',
          message: `${created.name} is ready for camera stream assignments.`,
        });
        onSuccess?.(created);
        onClose();
      }
    } catch (error) {
      const detail = (error as { response?: { data?: { detail?: string } } })
        ?.response?.data?.detail;
      addNotification({
        type: 'error',
        title: isEditing
          ? 'Failed to update media server'
          : 'Failed to register media server',
        message:
          typeof detail === 'string' && detail.trim()
            ? detail
            : error instanceof Error
              ? error.message
              : 'Please check the fields and try again.',
      });
    }
  });

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close media server dialog"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="media-server-dialog-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#111724]"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-4 dark:border-white/10 sm:px-6">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1b55f5] dark:bg-blue-500/10 dark:text-blue-400">
            <Server className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="media-server-dialog-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              {isEditing ? 'Edit Media Server' : 'Add Media Server'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isEditing
                ? 'Update host, port bindings, or credentials for this streaming gateway.'
                : 'Register a MediaMTX or go2rtc server to ingest RTSP cameras and serve WebRTC feeds.'}
            </p>
          </div>
          <button
            type="button"
            title="Close"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="size-4" />
          </button>
        </header>

        <form
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <div className="space-y-4 p-5 sm:px-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Server Name *"
                placeholder="Edge MediaMTX #1"
                error={form.formState.errors.name}
                registration={form.register('name')}
              />

              <Select
                label="Engine Type *"
                error={form.formState.errors.type}
                registration={form.register('type')}
                options={[
                  { label: 'MediaMTX', value: 'mediamtx' },
                  { label: 'go2rtc', value: 'go2rtc' },
                ]}
              />
            </div>

            <Input
              label="Host / IP Address *"
              placeholder="192.168.1.28 or http://192.168.1.28"
              error={form.formState.errors.host}
              registration={form.register('host')}
            />

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Input
                  label="RTSP Port"
                  type="number"
                  min={1}
                  max={65535}
                  placeholder="8554"
                  error={form.formState.errors.rtsp_port}
                  registration={form.register('rtsp_port')}
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {hints.rtsp}
                </p>
              </div>

              <div>
                <Input
                  label="HTTP API Port"
                  type="number"
                  min={1}
                  max={65535}
                  placeholder={selectedType === 'go2rtc' ? '1984' : '9997'}
                  error={form.formState.errors.http_port}
                  registration={form.register('http_port')}
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {hints.http}
                </p>
              </div>

              <div>
                <Input
                  label="WebRTC Port"
                  type="number"
                  min={1}
                  max={65535}
                  placeholder={
                    selectedType === 'mediamtx' ? '8889' : 'Optional'
                  }
                  error={form.formState.errors.webrtc_port}
                  registration={form.register('webrtc_port')}
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {hints.webrtc}
                </p>
              </div>
            </div>

            <div className="grid gap-4 border-t border-slate-100 pt-4 dark:border-white/10 sm:grid-cols-2">
              <Input
                label="Username"
                placeholder="Optional auth username"
                autoComplete="off"
                error={form.formState.errors.username}
                registration={form.register('username')}
              />

              <Input
                label={isEditing ? 'New Password (optional)' : 'Password'}
                type="password"
                placeholder={
                  isEditing
                    ? 'Leave blank to keep current password'
                    : 'Optional auth password'
                }
                autoComplete="new-password"
                error={form.formState.errors.password}
                registration={form.register('password')}
              />
            </div>
          </div>

          <footer className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-white/10 dark:bg-[#0c121e] sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {isEditing ? 'Save Changes' : 'Register Server'}
            </Button>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
};
