/**
 * App router — setup wizard (device → company → user → login) + post-setup app.
 */

import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { paths } from '@/config/paths';

import { RootErrorBoundary } from '@/components/errors/root-error-boundary';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const convert = (queryClient: QueryClient) => (m: any) => {
  const { clientLoader, clientAction, default: Component, ...rest } = m;
  return {
    ...rest,
    loader: clientLoader?.(queryClient),
    action: clientAction?.(queryClient),
    Component,
  };
};

export const createAppRouter = (queryClient: QueryClient) =>
  createBrowserRouter([
    {
      errorElement: <RootErrorBoundary />,
      children: [
        {
          path: paths.setup.login.path,
          lazy: () => import('./routes/setup/login').then(convert(queryClient)),
        },
        {
          path: paths.setup.deviceRole.path,
          lazy: () =>
            import('./routes/setup/device-role').then(convert(queryClient)),
        },
        {
          path: paths.setup.company.path,
          lazy: () => import('./routes/setup/company').then(convert(queryClient)),
        },
        {
          path: paths.setup.companyBranch.path,
          lazy: () =>
            import('./routes/setup/company-branch').then(convert(queryClient)),
        },
        {
          path: paths.setup.companyAddress.path,
          lazy: () =>
            import('./routes/setup/company-address').then(convert(queryClient)),
        },
        {
          path: paths.setup.device.path,
          lazy: () => import('./routes/setup/device').then(convert(queryClient)),
        },
        {
          path: paths.setup.user.path,
          lazy: () => import('./routes/setup/user').then(convert(queryClient)),
        },
        {
          path: paths.app.path,
          lazy: () => import('./routes/app/root').then(convert(queryClient)),
          children: [
            {
              index: true,
              element: <Navigate to={paths.app.dashboard.getHref()} replace />,
            },
            {
              path: paths.app.home.path,
              lazy: () => import('./routes/app/home').then(convert(queryClient)),
            },
            {
              path: paths.app.cameras.path,
              lazy: () => import('./routes/app/cameras').then(convert(queryClient)),
            },
            {
              path: paths.app.gisTracking.path,
              lazy: () => import('./routes/app/gis-tracking').then(convert(queryClient)),
            },
            {
              path: paths.app.faceRecognition.path,
              lazy: () => import('./routes/app/face-recognition').then(convert(queryClient)),
            },
            {
              path: paths.app.cameraLive.path,
              lazy: () =>
                import('./routes/app/camera-live').then(convert(queryClient)),
            },
            {
              path: paths.app.devices.path,
              lazy: () => import('./routes/app/devices').then(convert(queryClient)),
            },
            {
              path: paths.app.deviceDetail.path,
              lazy: () =>
                import('./routes/app/device-detail').then(convert(queryClient)),
            },
            {
              path: paths.app.settings.path,
              lazy: () =>
                import('./routes/app/settings').then(convert(queryClient)),
            },
            {
              path: paths.app.users.path,
              lazy: () => import('./routes/app/users').then(convert(queryClient)),
            },
            {
              path: paths.app.models.path,
              lazy: () => import('./routes/app/models').then(convert(queryClient)),
            },
            {
              path: paths.app.alertRules.path,
              lazy: () => import('./routes/app/alert-rules').then(convert(queryClient)),
            },
            {
              path: paths.app.incidents.path,
              lazy: () => import('./routes/app/incidents').then(convert(queryClient)),
            },
            {
              path: paths.app.demo.path,
              lazy: () => import('./routes/app/demo').then(convert(queryClient)),
            },
            {
              path: paths.app.dashboard.path,
              lazy: () => import('./routes/app/dashboard').then(convert(queryClient)),
            },
            {
              path: paths.app.personAnalytics.path,
              lazy: () =>
                import('./routes/app/person-analytics').then(convert(queryClient)),
            },
            {
              path: 'attendance',
              element: <Navigate to={paths.app.attendanceDashboard.getHref()} replace />,
            },
            {
              path: paths.app.attendanceDashboard.path,
              lazy: () => import('./routes/app/attendance').then(convert(queryClient)),
            },
          ],
        },
        {
          path: '*',
          element: <Navigate to={paths.app.dashboard.getHref()} replace />,
        },
      ],
    },
  ]);

export const AppRouter = () => {
  const queryClient = useQueryClient();
  const router = useMemo(() => createAppRouter(queryClient), [queryClient]);
  return <RouterProvider router={router} />;
};
