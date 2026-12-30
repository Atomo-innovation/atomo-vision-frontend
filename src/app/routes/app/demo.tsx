import { Head } from '@/components/seo';
import { DemoPage } from '@/features/demo/components/demo-page';

const DemoRoute = () => {
  return (
    <>
      <Head title="DEMO" />
      <DemoPage />
    </>
  );
};

export default DemoRoute;
