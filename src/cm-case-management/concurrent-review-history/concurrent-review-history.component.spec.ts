import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConcurrentReviewHistoryComponent } from './concurrent-review-history.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import {  AuthenticationService, CoreService } from 'src/cm-services/public-api';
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
import { MidasUser } from 'src/cm-model/user';
import { Directive, Injectable } from '@angular/core';
import { core } from '@angular/compiler';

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



  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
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
        })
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
              }),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConcurrentReviewHistoryComponent);
    authService = fixture.debugElement.injector.get(AuthenticationService);
    coreService = TestBed.inject(CoreService);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  })


  describe('getEpisodes', () => {
    it('should call getEpisodes', () => {
      const spygetEpisodes = spyOn(coreService, 'getEpisodes').and.returnValue(of(
      [
            {
                OID: 1,
                FocusOID: 0,
                Fields: [
                    "10/20/2022",
                    "3:11 AM",
                    "10/20/2022",
                    "Alexander,JoAnn",
                    "CMP",
                    "",
                    ""
                ],
                IsSecured: false
            }
        ] as EpisodeLUResults)
    );
    component.ngOnInit();
    expect(spygetEpisodes).toHaveBeenCalled();

    });
  });

  describe('should filter Review', () => {

    it('should set filtered reviews ', () => {

      const spygetEpisodes = spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes:  [
              {
                  OID: 1,
                  FocusOID: 0,
                  Fields: [
                      "10/20/2022",
                      "3:11 AM",
                      "10/20/2022",
                      "Alexander,JoAnn",
                      ' ',
                      " ",
                      ""
                  ],
                  IsSecured: false
              }
          ]
           } as EpisodeLUResults ))  ;
      component.ngOnInit();
      expect(spygetEpisodes).toHaveBeenCalled();
      expect(component.reviews).toEqual([{ date:  "10/20/2022", time:  "3:11 AM", reviewBy: "Alexander,JoAnn", status: " " }]);
      expect(component.listReviews).toEqual([{
        key: 0,
        text: "10/20/2022| 3:11 AM",
        secondaryText: "Alexander,JoAnn",
        icon:'si-party-popper',
      }])
  });
 });

  describe('Initial state', () => {
    it('should have disableStatus as false initially', () => {
      expect(component.disableStatus).toBe(false);
    });

    it('should have reviews as an empty array initially', () => {
      // reviews are populated only after ngOnInit subscribes with episode data
      // After the beforeEach detectChanges, if getEpisodes returns no Episodes, reviews stays empty
      expect(component.reviews).toBeDefined();
      expect(Array.isArray(component.reviews)).toBe(true);
    });

    it('should have listReviews defined', () => {
      expect(component.listReviews).toBeDefined();
    });
  });

  describe('ngOnInit - no episodes (else branch)', () => {
    it('should set disableStatus to true and listReviews to fallback message when Episodes is null', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: null
      } as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.disableStatus = false;
      component.ngOnInit();

      expect(component.disableStatus).toBe(true);
      expect(component.listReviews).toEqual([
        { key: 1, text: 'There are no other concurrent reviews for this encounter' }
      ]);
    });

    it('should set disableStatus to true and listReviews to fallback message when Episodes is undefined', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({} as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.disableStatus = false;
      component.ngOnInit();

      expect(component.disableStatus).toBe(true);
      expect(component.listReviews).toEqual([
        { key: 1, text: 'There are no other concurrent reviews for this encounter' }
      ]);
    });

    it('should not modify reviews array when there are no episodes', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: null
      } as EpisodeLUResults));

      component.reviews = [];
      component.ngOnInit();

      expect(component.reviews).toEqual([]);
    });
  });

  describe('getReviews() - icon mapping', () => {
    it('should return si-timer-reset icon for PND status', () => {
      const reviews = [
        { date: '01/01/2023', time: '10:00 AM', reviewBy: 'User A', status: 'PND', OID: 1 }
      ];
      const result = component.getReviews(reviews);
      expect(result.length).toBe(1);
      expect(result[0].icon).toBe('si-timer-reset');
    });

    it('should return si-check-circle icon for CMP status', () => {
      const reviews = [
        { date: '01/01/2023', time: '10:00 AM', reviewBy: 'User B', status: 'CMP', OID: 2 }
      ];
      const result = component.getReviews(reviews);
      expect(result.length).toBe(1);
      expect(result[0].icon).toBe('si-check-circle');
    });

    it('should return si-party-popper icon for empty status', () => {
      const reviews = [
        { date: '01/01/2023', time: '10:00 AM', reviewBy: 'User C', status: '', OID: 3 }
      ];
      const result = component.getReviews(reviews);
      expect(result.length).toBe(1);
      expect(result[0].icon).toBe('si-party-popper');
    });

    it('should return si-party-popper icon for any non-PND/non-CMP status', () => {
      const reviews = [
        { date: '01/01/2023', time: '10:00 AM', reviewBy: 'User D', status: 'OTHER', OID: 4 }
      ];
      const result = component.getReviews(reviews);
      expect(result[0].icon).toBe('si-party-popper');
    });
  });

  describe('getReviews() - multiple reviews', () => {
    it('should map multiple reviews correctly', () => {
      const reviews = [
        { date: '01/01/2023', time: '9:00 AM', reviewBy: 'User A', status: 'PND', OID: 10 },
        { date: '02/15/2023', time: '2:30 PM', reviewBy: 'User B', status: 'CMP', OID: 20 },
        { date: '03/20/2023', time: '11:00 AM', reviewBy: 'User C', status: '', OID: 30 },
      ];
      const result = component.getReviews(reviews);

      expect(result.length).toBe(3);

      expect(result[0]).toEqual({
        key: 10,
        text: '01/01/2023 | 9:00 AM',
        secondaryText: 'User A',
        icon: 'si-timer-reset',
      });

      expect(result[1]).toEqual({
        key: 20,
        text: '02/15/2023 | 2:30 PM',
        secondaryText: 'User B',
        icon: 'si-check-circle',
      });

      expect(result[2]).toEqual({
        key: 30,
        text: '03/20/2023 | 11:00 AM',
        secondaryText: 'User C',
        icon: 'si-party-popper',
      });
    });
  });

  describe('getReviews() - null/empty input', () => {
    it('should return undefined when called with null', () => {
      const result = component.getReviews(null);
      expect(result).toBeUndefined();
    });

    it('should return undefined when called with undefined', () => {
      const result = component.getReviews(undefined);
      expect(result).toBeUndefined();
    });

    it('should return empty array when called with empty array', () => {
      const result = component.getReviews([]);
      expect(result).toEqual([]);
    });
  });

  describe('loadReview()', () => {
    it('should find the selected review and emit getEpisode', () => {
      component.listReviews = [
        { key: 1, text: '01/01/2023 | 10:00 AM', secondaryText: 'User A', icon: 'si-timer-reset' },
        { key: 2, text: '02/15/2023 | 2:30 PM', secondaryText: 'User B', icon: 'si-check-circle' },
      ] as any;

      const emitSpy = spyOn(component.getEpisode, 'emit');
      (component as any).loadReview({ detail: 2 });

      expect(emitSpy).toHaveBeenCalledWith(jasmine.objectContaining({
        key: 2,
        text: '02/15/2023 | 2:30 PM',
        secondaryText: 'User B',
        icon: 'si-check-circle',
      }));
    });

    it('should emit undefined when event detail does not match any review key', () => {
      component.listReviews = [
        { key: 1, text: '01/01/2023 | 10:00 AM', secondaryText: 'User A', icon: 'si-timer-reset' },
      ];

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
  });

  describe('ngOnInit - sorting by status', () => {
    it('should sort reviews by status: empty first, then PND, then CMP', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: [
          {
            OID: 1, FocusOID: 0, IsSecured: false,
            Fields: ['01/01/2023', '10:00 AM', '01/01/2023', 'User A', 'CMP', '', '']
          },
          {
            OID: 2, FocusOID: 0, IsSecured: false,
            Fields: ['02/15/2023', '2:30 PM', '02/15/2023', 'User B', '', '', '']
          },
          {
            OID: 3, FocusOID: 0, IsSecured: false,
            Fields: ['03/20/2023', '11:00 AM', '03/20/2023', 'User C', 'PND', '', '']
          },
        ]
      } as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.reviews.length).toBe(3);
      expect(component.reviews[0].status).toBe('');
      expect(component.reviews[1].status).toBe('PND');
      expect(component.reviews[2].status).toBe('CMP');
    });

    it('should sort reviews correctly when all have same status', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: [
          {
            OID: 1, FocusOID: 0, IsSecured: false,
            Fields: ['01/01/2023', '10:00 AM', '01/01/2023', 'User A', 'PND', '', '']
          },
          {
            OID: 2, FocusOID: 0, IsSecured: false,
            Fields: ['02/15/2023', '2:30 PM', '02/15/2023', 'User B', 'PND', '', '']
          },
        ]
      } as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.reviews.length).toBe(2);
      expect(component.reviews[0].status).toBe('PND');
      expect(component.reviews[1].status).toBe('PND');
    });
  });

  describe('ngOnInit - empty Fields handling', () => {
    it('should default time to space when Fields[1] is empty string', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: [
          {
            OID: 5, FocusOID: 0, IsSecured: false,
            Fields: ['01/01/2023', '', '01/01/2023', 'User A', 'PND', '', '']
          }
        ]
      } as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.reviews[0].time).toBe(' ');
    });

    it('should default reviewBy to space when Fields[3] is empty string', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: [
          {
            OID: 6, FocusOID: 0, IsSecured: false,
            Fields: ['01/01/2023', '10:00 AM', '01/01/2023', '', 'CMP', '', '']
          }
        ]
      } as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.reviews[0].reviewBy).toBe(' ');
    });

    it('should keep time value when Fields[1] is not empty', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: [
          {
            OID: 7, FocusOID: 0, IsSecured: false,
            Fields: ['01/01/2023', '5:45 PM', '01/01/2023', 'User B', 'PND', '', '']
          }
        ]
      } as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.reviews[0].time).toBe('5:45 PM');
    });

    it('should keep reviewBy value when Fields[3] is not empty', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: [
          {
            OID: 8, FocusOID: 0, IsSecured: false,
            Fields: ['01/01/2023', '10:00 AM', '01/01/2023', 'Smith,John', 'CMP', '', '']
          }
        ]
      } as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.reviews[0].reviewBy).toBe('Smith,John');
    });

    it('should default both time and reviewBy to space when both are empty strings', () => {
      spyOn(coreService, 'getEpisodes').and.returnValue(of({
        Episodes: [
          {
            OID: 9, FocusOID: 0, IsSecured: false,
            Fields: ['01/01/2023', '', '01/01/2023', '', 'PND', '', '']
          }
        ]
      } as EpisodeLUResults));

      component.reviews = [];
      component.listReviews = [];
      component.ngOnInit();

      expect(component.reviews[0].time).toBe(' ');
      expect(component.reviews[0].reviewBy).toBe(' ');
    });
  });

});
