import { AlertCircle, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';
import { useUser } from '@/lib/auth';

import { useCreateModel } from '../api/create-model';
import { useDeleteModel } from '../api/delete-model';
import { useModels } from '../api/get-models';
import { useUpdateModel } from '../api/update-model';
import { extractApiErrorMessage } from '../schemas';
import {
  CreateDetectionModelDTO,
  DetectionModel,
  UpdateDetectionModelDTO,
} from '../types';

import { CreateModelDialog } from './create-model-dialog';
import { ModelDetailsDrawer } from './model-details-drawer';
import { ModelsList } from './models-list';

export const ModelsPage = () => {
  const { data: user } = useUser();
  const { addNotification } = useNotifications();
  const { data: models, isLoading, isError, refetch } = useModels();

  const createModelMutation = useCreateModel();
  const updateModelMutation = useUpdateModel();
  const deleteModelMutation = useDeleteModel();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsModel, setDetailsModel] = useState<DetectionModel | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const normalizedRole = user?.role_name?.toLowerCase();
  const canMutate =
    normalizedRole === 'admin' ||
    normalizedRole === 'owner' ||
    normalizedRole === 'super_admin';

  const handleCreateModel = (values: CreateDetectionModelDTO) => {
    createModelMutation.mutate(values, {
      onSuccess: (newModel) => {
        setAddOpen(false);
        setSelectedId(newModel.model_id);
        addNotification({
          type: 'success',
          title: 'Model created',
          message: `${newModel.model_name} model has been successfully created.`,
        });
      },
      onError: (error) => {
        addNotification({
          type: 'error',
          title: 'Failed to create model',
          message: extractApiErrorMessage(error),
        });
      },
    });
  };

  const handleUpdateModel = (id: string, values: UpdateDetectionModelDTO) => {
    updateModelMutation.mutate(
      { modelId: id, data: values },
      {
        onSuccess: (updatedModel) => {
          setDetailsModel(updatedModel);
          addNotification({
            type: 'success',
            title: 'Model updated',
            message: `${updatedModel.model_name} has been updated.`,
          });
        },
        onError: (error) => {
          addNotification({
            type: 'error',
            title: 'Failed to update model',
            message: extractApiErrorMessage(error),
          });
        },
      },
    );
  };

  const handleDeleteModel = (id: string) => {
    if (!window.confirm('Are you sure you want to delete this model?')) return;

    deleteModelMutation.mutate(id, {
      onSuccess: () => {
        if (selectedId === id) setSelectedId(null);
        if (detailsModel?.model_id === id) setDetailsModel(null);
        addNotification({
          type: 'success',
          title: 'Model deleted',
          message: 'The model has been successfully deleted.',
        });
      },
      onError: (error) => {
        addNotification({
          type: 'error',
          title: 'Failed to delete model',
          message: extractApiErrorMessage(error),
        });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" className="text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-screen-2xl p-4 sm:p-6 lg:p-8">
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-center text-destructive">
          <AlertCircle className="mb-3 size-8 opacity-80" />
          <h3 className="text-lg font-semibold tracking-tight">
            Failed to load detection models
          </h3>
          <p className="mt-1.5 max-w-md text-sm opacity-80">
            There was a problem fetching the models from the server. Please
            check your network connection and try again.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="mt-4"
          >
            <RefreshCw className="mr-1.5 size-4" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const modelList = models || [];

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6 p-4 text-foreground sm:p-6 lg:p-8">
      <ModelsList
        models={modelList}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onOpenDetails={setDetailsModel}
        onAdd={() => setAddOpen(true)}
        onDelete={(model) => handleDeleteModel(model.model_id)}
        canMutate={canMutate}
        isDeleting={deleteModelMutation.isPending}
      />

      <CreateModelDialog
        open={addOpen}
        isSaving={createModelMutation.isPending}
        onClose={() => setAddOpen(false)}
        onSave={handleCreateModel}
      />

      <ModelDetailsDrawer
        model={detailsModel}
        open={!!detailsModel}
        canMutate={canMutate}
        onClose={() => setDetailsModel(null)}
        onUpdate={handleUpdateModel}
        onDelete={handleDeleteModel}
        isUpdating={updateModelMutation.isPending}
        isDeleting={deleteModelMutation.isPending}
      />
    </div>
  );
};
