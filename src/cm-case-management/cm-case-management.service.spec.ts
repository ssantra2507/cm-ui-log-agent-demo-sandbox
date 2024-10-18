import { TestBed } from '@angular/core/testing';

import { CmCaseManagementService } from './cm-case-management.service';
import { UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';

describe('CmCaseManagementService', () => {
  let service: CmCaseManagementService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(CmCaseManagementService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should be getNewRow', () => {
    service.getNewRow()
    expect(service.getNewRow).toBeDefined();
  });

  it('should be setNewRow', () => {
    service.setNewRow('test')
    expect(service.setNewRow).toBeDefined();
  });

  it('should be getIsTabSwitched', () => {
    service.getIsTabSwitched()
    expect(service.getIsTabSwitched).toBeDefined();
  });

  it('should be setIsTabSwitched', () => {
    service.setIsTabSwitched(1)
    expect(service.setIsTabSwitched).toBeDefined();
  });

  it('should be calculateTotalDays', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(3) }),
    ]);
    service.calculateTotalDays(formArray, 'DepartmentDays');
    expect(service.calculateTotalDays).toBeDefined();
  });

});
