import { TestBed } from '@angular/core/testing';
import { OpenitemsService } from 'src/app/cm-services/public-api';
import { Location } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CoreService } from 'projects/cm-midas-api';

describe('OpenitemsService', () => {
  let service: OpenitemsService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule, NgIdleKeepaliveModule.forRoot()],
      providers: [Location, CoreService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(OpenitemsService);
  });

  it('should be created', () => {
    const service: OpenitemsService = TestBed.inject(OpenitemsService);
    expect(service).toBeTruthy();
  });

  it('CheckCountOpenItemsByName', () => {
    const service: OpenitemsService = TestBed.inject(OpenitemsService);
    service.initializeItemList();
    expect(service.countOpenItemsByName('ODDBALL')).toEqual(0);
  });
});
