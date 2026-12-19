import type { OnboardingBrief } from '../types/onboarding';

export function createInitialBrief(): OnboardingBrief {
  return {
    firstName: '',
    role: '',
    department: '',
    managerName: '',
    contractType: '',
    workMode: '',
    offerAcceptedDate: '',
    startDate: '',
    conditions: {
      monitorOver4h: false,
      companyCar: false,
      gdprAccess: false,
      companyCreditCard: false,
    },
  };
}
