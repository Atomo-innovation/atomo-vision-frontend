import { userName, email, randomUuid, password } from '@ngneat/falso';

const generateUser = () => ({
  id: randomUuid() + Math.random(),
  firstName: userName(),
  lastName: userName(),
  email: email(),
  password: password(),
  createdAt: Date.now(),
});

export const createUser = <T extends Partial<ReturnType<typeof generateUser>>>(
  overrides?: T,
) => {
  return { ...generateUser(), ...overrides };
};
