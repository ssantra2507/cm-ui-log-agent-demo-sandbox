import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LoaderService } from './loader.service';
import { HttpClient } from '@angular/common/http';

describe('LoaderService', () => {
  let service: LoaderService;
  let http: HttpClient;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(LoaderService);
    http = TestBed.inject(HttpClient);
  });

  it('should be created', () => {
    const service: LoaderService = TestBed.inject(LoaderService);
    expect(service).toBeTruthy();
  });
});
