import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { EMRLinkService } from './emrlink.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';

describe('EMRlinkService', () => {
  let service: EMRLinkService;
  let http: HttpClient;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule],
      providers: [ApiCoreService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(EMRLinkService);
    http = TestBed.inject(HttpClient);
  });

  it('should be created', () => {
    const service: EMRLinkService = TestBed.inject(EMRLinkService);
    expect(service).toBeTruthy();
  });
});
