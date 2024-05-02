import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConcurrentReviewHistoryComponent } from './concurrent-review-history.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { NgxSpinnerModule } from 'ngx-spinner';
import { FooterComponent } from '../footer/footer.component';
import { HeaderComponent } from '../header/header.component';
import { GeneralTabComponent } from '../general-tab/general-tab.component';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import {  AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { EpisodeLUResults } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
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
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        GeneralTabComponent,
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

  describe('should filterNewReview ', () => {

    it('should set filterReviews ', () => {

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
      expect(component.filterReviews).toEqual([{ date:  "10/20/2022", time:  "3:11 AM", reviewBy: "Alexander,JoAnn", status: " " }]);
      expect(component.listReviews).toEqual([{
        key: 0,
        text: "10/20/2022| 3:11 AM",
        secondaryText: "Alexander,JoAnn",
        icon:'si-party-popper',
      }])
  });
 });

 describe('should filterCompletedReview ', () => {

  it('should set filterReviews ', () => {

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
                    'CMP',
                    " ",
                    ""
                ],
                IsSecured: false
            }
        ] 
         } as EpisodeLUResults ))  ;
    component.ngOnInit();
    expect(spygetEpisodes).toHaveBeenCalled();
    expect(component.filterReviews).toEqual([{ date:  "10/20/2022", time:  "3:11 AM", reviewBy: "Alexander,JoAnn", status: "CMP" }]);
    expect(component.listReviews).toEqual([{
      key: 0,
      text: "10/20/2022| 3:11 AM",
      secondaryText: "Alexander,JoAnn",
      icon:'si-check-circle',
    }])
});
});

describe('should filterPendingReview ', () => {

  it('should set filterReviews ', () => {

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
                    'PND',
                    " ",
                    ""
                ],
                IsSecured: false
            }
        ] 
         } as EpisodeLUResults ))  ;
    component.ngOnInit();
    expect(spygetEpisodes).toHaveBeenCalled();
    expect(component.filterReviews).toEqual([{ date:  "10/20/2022", time:  "3:11 AM", reviewBy: "Alexander,JoAnn", status: "PND" }]);
    expect(component.listReviews).toEqual([{
      key: 0,
      text: "10/20/2022| 3:11 AM",
      secondaryText: "Alexander,JoAnn",
      icon:'si-timer-reset',
    }])
});
});
});
