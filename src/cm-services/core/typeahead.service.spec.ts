import { TestBed } from '@angular/core/testing';

import { TypeAheadServiceService } from './typeahead.service';

describe('TypeAheadServiceService', () => {
  let service: TypeAheadServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TypeAheadServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});