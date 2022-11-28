import { TestBed } from '@angular/core/testing';

import { FormDefinitionService } from './form-definition.service';

describe('RdeDefinitionService', () => {
  let service: FormDefinitionService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FormDefinitionService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
