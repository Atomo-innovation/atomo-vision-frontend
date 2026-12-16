import { Head } from '@/components/seo';
import { ModelsPage } from '@/features/models/components/models-page';

const ModelsRoute = () => {
  return (
    <>
      <Head title="Models" />
      <ModelsPage />
    </>
  );
};

export default ModelsRoute;
