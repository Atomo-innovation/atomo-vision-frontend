const fs = require('fs');
const path = '/home/ohm-vyas/Downloads/atomo-vision-frontend-feat-onboardingflow/src/features/device/components/current-device.tsx';

let content = fs.readFileSync(path, 'utf8');

const oldCode = `    resetRoleMutation.mutate(undefined, {
      onSuccess: () => {
        if (device?.id) {
          updateDeviceMutation.mutate({
            deviceId: device.id,
            data: { status: 'Inactive' },
          });
        }

        addNotification({
          type: 'success',
          title: 'Role Reset',
          message: 'The device role has been cleared.',
        });
        navigate(paths.setup.deviceRole.getHref());
      },
    });`;

const newCode = `    resetRoleMutation.mutate(undefined, {
      onSuccess: () => {
        addNotification({
          type: 'success',
          title: 'Role Reset',
          message: 'The device role has been cleared.',
        });
        
        if (device?.id) {
          updateDeviceMutation.mutate({
            deviceId: device.id,
            data: { status: 'Inactive' },
          }, {
            onSettled: () => {
              navigate(paths.setup.deviceRole.getHref());
            }
          });
        } else {
          navigate(paths.setup.deviceRole.getHref());
        }
      },
    });`;

if (content.includes(oldCode)) {
  content = content.replace(oldCode, newCode);
  fs.writeFileSync(path, content);
  console.log('Patched current-device.tsx');
} else {
  console.log('Could not find old code in current-device.tsx');
}
