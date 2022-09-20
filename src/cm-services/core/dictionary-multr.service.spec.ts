import { TestBed } from '@angular/core/testing';

import { DictionaryMultrService } from './dictionary-multr.service';

describe('DictionaryMultrService', () => {
  let service: DictionaryMultrService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DictionaryMultrService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
