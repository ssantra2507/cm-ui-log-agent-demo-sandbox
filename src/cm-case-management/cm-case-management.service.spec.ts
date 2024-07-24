import { TestBed } from '@angular/core/testing';

import { CmCaseManagementService } from './cm-case-management.service';

describe('CmCaseManagementService', () => {
  let service: CmCaseManagementService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(CmCaseManagementService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
