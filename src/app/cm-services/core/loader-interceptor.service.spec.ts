import { TestBed } from '@angular/core/testing';

import { LoaderInterceptor } from './loader-interceptor.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

describe('LoaderInterceptor', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule, NgIdleKeepaliveModule.forRoot()],
      providers: [LoaderInterceptor],
    })
  );

  it('should be created', () => {
    const service: LoaderInterceptor = TestBed.inject(LoaderInterceptor);
    expect(service).toBeTruthy();
  });
});
