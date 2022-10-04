import { TestBed } from '@angular/core/testing';

import { UIControlComponentService } from './UIControlComponent.service';

describe('UIControlComponentService', () => {
  let service: UIControlComponentService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UIControlComponentService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
