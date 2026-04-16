import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

import { ConcurrentReviewHistoryComponent } from './concurrent-review-history.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { EpisodeLUResults } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService,
} from 'projects/cm-midas-api';
import * as testData from 'src/cm-app/app/test-data/variables';

import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { Directive, Injectable } from '@angular/core';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }
    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('ConcurrentReviewHistoryComponent', () => {
  let component: ConcurrentReviewHistoryComponent;
  let fixture: ComponentFixture<ConcurrentReviewHistoryComponent>;
  let coreService: CoreService;
  let authService: AuthenticationService;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ConcurrentReviewHistoryComponent,
        CmCoreModule,
        CommonModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        CoreService,
        ApiCoreService,
        AuthenticationService,
        ApiAuthService,
        ToastrService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        HomeService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: 1,
                FunctionCode: 'CR',
              }),
            },
          },
        },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(ConcurrentReviewHistoryComponent);
    authService = fixture.debugElement.injector.get(AuthenticationService);
    coreService = TestBed.inject(CoreService);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController); // must be before detectChanges to track ngOnInit() HTTP requests
    fixture.detectChanges();
    await fixture.whenStable(); // wait for async ngOnInit() to complete
    httpMock.match(() => true); // drain the getEpisodes() HTTP request from ngOnInit
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  // ─── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('Initial state', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have disableStatus as false initially', () => {
      expect(component.disableStatus).toBe(false);
    });

    it('should have reviews as a defined array', () => {
      expect(component.reviews).toBeDefined();
      expect(Array.isArray(component.reviews)).toBe(true);
    });

    it('should have listReviews defined', () => {
      expect(component.listReviews).toBeDefined();
    });

    it('should have getEpisode as an EventEmitter', () => {
      expect(component.getEpisode).toBeDefined();
    });
  });

  // ─── ngOnInit – getEpisodes invocation ────────────────────────────────────

  describe('ngOnInit – getEpisodes invocation', () => {
    it('should call getEpisodes on init', () => {
      const spy = spyOn(coreService, 'getEpisodes').and.returnValue(
        of({} as EpisodeLUResults)
      );
      component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });

    it('should call getEpisodes with FunctionCode from route', () => {
      const spy = spyOn(coreService, 'getEpisodes').and.returnValue(
        of({} as EpisodeLUResults)
      );
      component.ngOnInit();
      expect(spy.calls.mostRecent().args[0]).toBe('CR');
    });

    it('should call getEpisodes with EncounterOID and PatientOID from route', () => {
      const spy = spyOn(coreService, 'getEpisodes').and.returnValue(
        of({} as EpisodeLUResults)
      );
      component.ngOnInit();
      const args = spy.calls.mostRecent().args;
      expect(args[1]).toBe(1); // EncounterOID
      expect(args[2]).toBe(1); // PatientOID
    });

    it('should call getEpisodes with last two args as 0 and null', () => {
      const spy = spyOn(coreService, 'getEpisodes').and.returnValue(
        of({} as EpisodeLUResults)
      );
      component.ngOnInit();
      const args = spy.calls.mostRecent().args;
      expect(args[4]).toBe(0);
      expect(args[5]).toBeNull();
    });
  });

  // ─── ngOnInit – episodes present (truthy branch) ──────────────────────────

  describe('ngOnInit – episodes present', () => {
    it('should populate reviews array when Episodes are returned', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 1,
              FocusOID: 0,
              IsSecured: false,
              Fields: ['10/20/2022', '3:11 AM', '10/20/2022', 'Alexander,JoAnn', 'CMP', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.reviews).toEqual([
        { date: '10/20/2022', time: '3:11 AM', reviewBy: 'Alexander,JoAnn', status: 'CMP', OID: 1 },
      ]);
    });

    it('should populate listReviews via getReviews when Episodes are returned', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 1,
              FocusOID: 0,
              IsSecured: false,
              Fields: ['10/20/2022', '3:11 AM', '10/20/2022', 'Alexander,JoAnn', ' ', ' ', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.listReviews).toEqual([
        {
          key: 1,
          text: '10/20/2022 | 3:11 AM',
          secondaryText: 'Alexander,JoAnn',
          icon: 'si-party-popper',
        },
      ]);
    });

    it('should keep disableStatus false when Episodes are present', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 1, FocusOID: 0, IsSecured: false,
              Fields: ['10/20/2022', '3:11 AM', '10/20/2022', 'User A', 'PND', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.disableStatus = false;
      component.reviews = [];
      component.ngOnInit();

      expect(component.disableStatus).toBe(false);
    });

    it('should accumulate all episodes into reviews array', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 1, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '9:00 AM', '01/01/2023', 'User A', 'PND', '', ''],
            },
            {
              OID: 2, FocusOID: 0, IsSecured: false,
              Fields: ['02/01/2023', '10:00 AM', '02/01/2023', 'User B', 'CMP', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews.length).toBe(2);
    });

    it('should map OID correctly from episode', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 42, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '9:00 AM', '01/01/2023', 'User A', 'CMP', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews[0].OID).toBe(42);
    });
  });

  // ─── ngOnInit – Fields fallback handling ──────────────────────────────────

  describe('ngOnInit – Fields fallback handling', () => {
    it('should default time to space when Fields[1] is empty string', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 5, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '', '01/01/2023', 'User A', 'PND', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews[0].time).toBe(' ');
    });

    it('should keep time value when Fields[1] is not empty', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 7, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '5:45 PM', '01/01/2023', 'User B', 'PND', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews[0].time).toBe('5:45 PM');
    });

    it('should default reviewBy to space when Fields[3] is empty string', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 6, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '10:00 AM', '01/01/2023', '', 'CMP', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews[0].reviewBy).toBe(' ');
    });

    it('should keep reviewBy value when Fields[3] is not empty', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 8, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '10:00 AM', '01/01/2023', 'Smith,John', 'CMP', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews[0].reviewBy).toBe('Smith,John');
    });

    it('should default both time and reviewBy to space when both Fields are empty', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 9, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '', '01/01/2023', '', 'PND', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews[0].time).toBe(' ');
      expect(component.reviews[0].reviewBy).toBe(' ');
    });
  });

  // ─── ngOnInit – no episodes (else branch) ─────────────────────────────────

  describe('ngOnInit – no episodes (else branch)', () => {
    it('should set disableStatus to true when Episodes is null', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({ Episodes: null } as EpisodeLUResults)
      );

      component.reviews = [];
      component.disableStatus = false;
      component.ngOnInit();

      expect(component.disableStatus).toBe(true);
    });

    it('should set listReviews to fallback message when Episodes is null', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({ Episodes: null } as EpisodeLUResults)
      );

      component.listReviews = [];
      component.ngOnInit();

      expect(component.listReviews).toEqual([
        { key: 1, text: 'There are no other concurrent reviews for this encounter' },
      ]);
    });

    it('should set disableStatus to true when Episodes is undefined', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({} as EpisodeLUResults)
      );

      component.reviews = [];
      component.disableStatus = false;
      component.ngOnInit();

      expect(component.disableStatus).toBe(true);
    });

    it('should set listReviews to fallback message when Episodes is undefined', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({} as EpisodeLUResults)
      );

      component.listReviews = [];
      component.ngOnInit();

      expect(component.listReviews).toEqual([
        { key: 1, text: 'There are no other concurrent reviews for this encounter' },
      ]);
    });

    it('should not modify reviews array when there are no episodes', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({ Episodes: null } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews).toEqual([]);
    });
  });

  // ─── ngOnInit – sorting by status ─────────────────────────────────────────

  describe('ngOnInit – sorting by status', () => {
    it('should sort reviews: empty status first, then PND, then CMP', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 1, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '10:00 AM', '01/01/2023', 'User A', 'CMP', '', ''],
            },
            {
              OID: 2, FocusOID: 0, IsSecured: false,
              Fields: ['02/15/2023', '2:30 PM', '02/15/2023', 'User B', '', '', ''],
            },
            {
              OID: 3, FocusOID: 0, IsSecured: false,
              Fields: ['03/20/2023', '11:00 AM', '03/20/2023', 'User C', 'PND', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews.length).toBe(3);
      expect(component.reviews[0].status).toBe('');
      expect(component.reviews[1].status).toBe('PND');
      expect(component.reviews[2].status).toBe('CMP');
    });

    it('should maintain order when all reviews have the same status', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({
          Episodes: [
            {
              OID: 1, FocusOID: 0, IsSecured: false,
              Fields: ['01/01/2023', '10:00 AM', '01/01/2023', 'User A', 'PND', '', ''],
            },
            {
              OID: 2, FocusOID: 0, IsSecured: false,
              Fields: ['02/15/2023', '2:30 PM', '02/15/2023', 'User B', 'PND', '', ''],
            },
          ],
        } as EpisodeLUResults)
      );

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews.length).toBe(2);
      expect(component.reviews[0].status).toBe('PND');
      expect(component.reviews[1].status).toBe('PND');
    });
  });

  // ─── getReviews() – icon mapping ──────────────────────────────────────────

  describe('getReviews() – icon mapping', () => {
    it('should return si-timer-reset icon for PND status', () => {
      const result = component.getReviews([
        { date: '01/01/2023', time: '10:00 AM', reviewBy: 'User A', status: 'PND', OID: 1 },
      ]);
      expect(result[0].icon).toBe('si-timer-reset');
    });

    it('should return si-check-circle icon for CMP status', () => {
      const result = component.getReviews([
        { date: '01/01/2023', time: '10:00 AM', reviewBy: 'User B', status: 'CMP', OID: 2 },
      ]);
      expect(result[0].icon).toBe('si-check-circle');
    });

    it('should return si-party-popper icon for empty string status', () => {
      const result = component.getReviews([
        { date: '01/01/2023', time: '10:00 AM', reviewBy: 'User C', status: '', OID: 3 },
      ]);
      expect(result[0].icon).toBe('si-party-popper');
    });

    it('should return si-party-popper icon for any non-PND/non-CMP status', () => {
      const result = component.getReviews([
        { date: '01/01/2023', time: '10:00 AM', reviewBy: 'User D', status: 'OTHER', OID: 4 },
      ]);
      expect(result[0].icon).toBe('si-party-popper');
    });
  });

  // ─── getReviews() – field mapping ─────────────────────────────────────────

  describe('getReviews() – field mapping', () => {
    it('should map key to element OID', () => {
      const result = component.getReviews([
        { date: '01/01/2023', time: '9:00 AM', reviewBy: 'User A', status: 'PND', OID: 99 },
      ]);
      expect(result[0].key).toBe(99);
    });

    it('should format text as "date | time"', () => {
      const result = component.getReviews([
        { date: '01/01/2023', time: '9:00 AM', reviewBy: 'User A', status: 'PND', OID: 1 },
      ]);
      expect(result[0].text).toBe('01/01/2023 | 9:00 AM');
    });

    it('should map secondaryText to reviewBy', () => {
      const result = component.getReviews([
        { date: '01/01/2023', time: '9:00 AM', reviewBy: 'Smith,John', status: 'CMP', OID: 1 },
      ]);
      expect(result[0].secondaryText).toBe('Smith,John');
    });

    it('should correctly map multiple reviews', () => {
      const reviews = [
        { date: '01/01/2023', time: '9:00 AM', reviewBy: 'User A', status: 'PND', OID: 10 },
        { date: '02/15/2023', time: '2:30 PM', reviewBy: 'User B', status: 'CMP', OID: 20 },
        { date: '03/20/2023', time: '11:00 AM', reviewBy: 'User C', status: '', OID: 30 },
      ];
      const result = component.getReviews(reviews);

      expect(result.length).toBe(3);
      expect(result[0]).toEqual({ key: 10, text: '01/01/2023 | 9:00 AM', secondaryText: 'User A', icon: 'si-timer-reset' });
      expect(result[1]).toEqual({ key: 20, text: '02/15/2023 | 2:30 PM', secondaryText: 'User B', icon: 'si-check-circle' });
      expect(result[2]).toEqual({ key: 30, text: '03/20/2023 | 11:00 AM', secondaryText: 'User C', icon: 'si-party-popper' });
    });
  });

  // ─── getReviews() – null/empty input ──────────────────────────────────────

  describe('getReviews() – null/empty input', () => {
    it('should return undefined when called with null', () => {
      expect(component.getReviews(null)).toBeUndefined();
    });

    it('should return undefined when called with undefined', () => {
      expect(component.getReviews(undefined)).toBeUndefined();
    });

    it('should return empty array when called with empty array', () => {
      expect(component.getReviews([])).toEqual([]);
    });
  });

  // ─── loadReview() ─────────────────────────────────────────────────────────

  describe('loadReview()', () => {
    beforeEach(() => {
      component.listReviews = [
        { key: 1, text: '01/01/2023 | 10:00 AM', secondaryText: 'User A', icon: 'si-timer-reset' },
        { key: 2, text: '02/15/2023 | 2:30 PM', secondaryText: 'User B', icon: 'si-check-circle' },
      ] as any;
    });

    it('should find the matching review by key and emit it', () => {
      const emitSpy = spyOn(component.getEpisode, 'emit');
      (component as any).loadReview({ detail: 1 });

      expect(emitSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({ key: 1, text: '01/01/2023 | 10:00 AM' })
      );
    });

    it('should emit the second review when detail matches its key', () => {
      const emitSpy = spyOn(component.getEpisode, 'emit');
      (component as any).loadReview({ detail: 2 });

      expect(emitSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({ key: 2, secondaryText: 'User B', icon: 'si-check-circle' })
      );
    });

    it('should emit undefined when event detail does not match any key', () => {
      const emitSpy = spyOn(component.getEpisode, 'emit');
      (component as any).loadReview({ detail: 999 });

      expect(emitSpy).toHaveBeenCalledWith(undefined);
    });

    it('should emit undefined when listReviews is empty', () => {
      component.listReviews = [];
      const emitSpy = spyOn(component.getEpisode, 'emit');
      (component as any).loadReview({ detail: 1 });

      expect(emitSpy).toHaveBeenCalledWith(undefined);
    });

    it('should call getEpisode.emit exactly once per loadReview call', () => {
      const emitSpy = spyOn(component.getEpisode, 'emit');
      (component as any).loadReview({ detail: 1 });

      expect(emitSpy).toHaveBeenCalledTimes(1);
    });
  });

  // ─── Template – disableStatus binding ────────────────────────────────────

  describe('Template – disableStatus binding', () => {
    it('should have disableStatus false before loading', () => {
      expect(component.disableStatus).toBeFalse();
    });

    it('should set disableStatus true when no episodes returned', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(
        of({ Episodes: null } as EpisodeLUResults)
      );
      component.disableStatus = false;
      component.ngOnInit();

      expect(component.disableStatus).toBeTrue();
    });
  });
});
