let idCounter = 1;

const generateUser = () => {
  idCounter += 1;
  return {
    id: `usr_${Date.now()}_${idCounter}`,
    firstName: `User${idCounter}`,
    lastName: `Test`,
    email: `user${idCounter}@example.com`,
    password: `Password123!`,
    createdAt: Date.now(),
  };
};

export const createUser = <T extends Partial<ReturnType<typeof generateUser>>>(
  overrides?: T,
) => {
  return { ...generateUser(), ...overrides };
};
