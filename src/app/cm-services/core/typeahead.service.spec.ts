import { TestBed } from '@angular/core/testing';

import { TypeaheadService } from './typeahead.service';

xdescribe('TypeaheadService', () => {
  let service: TypeaheadService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TypeaheadService);
  });

  xit('should be created', () => {
    expect(service).toBeTruthy();
  });
});
