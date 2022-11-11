import { CareManagementFunctions } from './care-management-functions';

describe('CareManagementFunctions', () => {
  it('Function Codes', () => {
    const instance = new CareManagementFunctions();
    expect(instance.isInList('STW')).toBeTruthy();
    expect(instance.isInList('ESD')).toBeTruthy();
    expect(instance.isInList('bogus')).toBeFalsy();
  });

  it('should create an instance', () => {
    expect(new CareManagementFunctions()).toBeTruthy();
  });
});
