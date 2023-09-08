import { TestBed } from '@angular/core/testing';

import { FieldTabService } from './field-tab.service';

describe('FieldTabService', () => {
  let service: FieldTabService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FieldTabService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
