import { Head } from '@/components/seo';
import { FaceRecognitionPage } from '@/features/face-recognition/components/face-recognition-page';

const FaceRecognitionRoute = () => (
  <>
    <Head title="Face Recognition" />
    <FaceRecognitionPage />
  </>
);

export default FaceRecognitionRoute;
