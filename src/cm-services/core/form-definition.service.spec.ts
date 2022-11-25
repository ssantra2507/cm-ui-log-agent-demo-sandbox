import { TestBed } from '@angular/core/testing';
import { FocusService } from './focus.service';
import { FormDefinitionService } from './form-definition.service';

describe('RdeDefinitionService', () => {
  let service: FormDefinitionService;
  let serviceFocus: FocusService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FormDefinitionService);
    serviceFocus = TestBed.inject(FocusService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
