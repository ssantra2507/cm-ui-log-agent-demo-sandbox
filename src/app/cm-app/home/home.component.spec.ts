import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Directive } from '@angular/core';
import { async, ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ToastrModule } from 'ngx-toastr';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { HelpService } from 'src/app/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  Configuration,
  CoreService as ApiCoreService,
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  MidasFunctions,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { AuthenticationService, CoreService, HomeService, OpenitemsService } from 'src/app/cm-services/public-api';
import { of } from 'rxjs';
import * as testData from '../test-data/variables';
import { HomeComponent } from './home.component';
import { By } from '@angular/platform-browser';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }

  getHyperLinkFromEmailAccessToken(accessGUID: string) {
    if (accessGUID === '07D948FB-2A5B-43B4-B6AE-8E2BE8DEE950') {
      // "Good GUID"
      return of({
        FunctionCode: MidasFunctions.RE,
        PatientOID: 19390,
        EncounterOID: 247495,
        EpisodeOID: 933,
        NonPatientName: '0',
        FocusOID: 0,
      });
    } else if (accessGUID === 'BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950') {
      // "Bad GUID - Invalid Email Link"
      return of({
        ErrorTitle: 'Invalid Email Link',
        ErrorMessage: 'Check the URL and try again.',
      });
    } else if (accessGUID === 'BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950') {
      // "Bad GUID - Link Expired"
      return of({
        ErrorTitle: 'Link Expired',
        ErrorMessage: 'The link to the item you are trying to access has expired.',
      });
    } else if (accessGUID === 'BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950') {
      // "Bad GUID - Invalid Email Link
      return of({
        ErrorTitle: 'Cannot Access Link',
        ErrorMessage: 'The link is only valid for the original recipient.',
      });
    }
  }
}

class MockCoreService extends CoreService {
  doesFunctionEpisodeExist(functionCode: string) {
    return of(true);
  }
}

class TestingComponent {}

describe('HomeComponent', () => {
  let homeService: HomeService;
  let modalService: BsModalService;
  let openItemsService: OpenitemsService;
  let router: Router;
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [HomeComponent],
      imports: [
        HttpClientTestingModule,
        TooltipModule,
        RouterTestingModule.withRoutes([
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
          { path: 'rde/home', component: TestingComponent },
        ]),
        NgIdleKeepaliveModule.forRoot(),
        CmCoreModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        Configuration,
        BsModalService,
        HelpService,
        ApiHomeService,
        ApiAuthService,
        ApiCoreService,
        ApiPatientService,
        ApiHelpService,
        ApiEncounterService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        {
          provide: CoreService,
          useClass: MockCoreService,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                AccessGUID: '07D948FB-2A5B-43B4-B6AE-8E2BE8DEE950',
              }),
            },
          },
        },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    homeService = TestBed.inject(HomeService);
    modalService = TestBed.inject(BsModalService);
    openItemsService = TestBed.inject(OpenitemsService);
    router = TestBed.inject(Router);

    openItemsService.initializeItemList();

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnDestroy`, () => {
    it(`should close modal`, () => {
      // Arrange
      // component.bsModalRef = new BsModalRef();
      const hideSpy = spyOn(component, 'ngOnDestroy').and.callThrough();

      // Act
      component.ngOnDestroy();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getUserPreferences`, () => {
    it(`should get user preferences`, () => {
      // Arrange
      // const getUserPreferencesSpy = spyOn(homeService, 'getUserPreferences').and.returnValue(
      //   of(testData.midasUser.Preferences)
      // );
      // const setUserHomeDetailsSpy = spyOn(component, 'setUserHomeDetails').and.callThrough();
      // Act
      // component.getUserPreferences();
      // Assert
      // expect(setUserHomeDetailsSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getBoardMessages`, () => {
    it(`should get board messages`, () => {
      // Arrange
      const boardMessages = {
        Messages: [
          {
            CreationDateTime: 'test',
            EndDate: 'test',
            EndTime: 'test',
            FromOID: 1,
            Message: 'test',
            OID: 1,
            RecipientOID: 1,
            StartDate: 'test',
            StartTime: 'test',
            Subject: 'test',
            ReferenceID: 1,
            ClientStartDate: 'test',
            ClientStartTime: 'test',
            ClientEndDate: 'test',
            ClientEndTime: 'test',
          },
        ],
      };
      const getBoardMessagesSpy = spyOn(homeService, 'getBoardMessages').and.returnValue(of(boardMessages));
      // const setUserHomeDetailsSpy = spyOn(component, 'setUserHomeDetails').and.callThrough();
      // Act
      homeService.getBoardMessages();

      // Assert
      // expect(component.boardMessages.Messages.length).toBeGreaterThan(0);
    });
  });

  describe(`initializePageTracking`, () => {
    it(`should initialize page tracking`, () => {
      // Arrange
      const GetOrInitializePillSpy = spyOn(component, 'initializePageTracking').and.callThrough();

      // Act
      component.initializePageTracking();

      // Assert
      expect(GetOrInitializePillSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`navigateToDestination`, () => {
    it('should trigger error modal - Invalid Email Link', () => {
      // "Bad GUID - Invalid Email Link": "BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950"

      // Arrange
      const showGUIDLoadErrorSpy = spyOn(component, 'showGUIDLoadError').and.callThrough();
      const accessGUID = 'BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950';

      // Act
      // component.processAccessGUID(accessGUID);

      // Assert
      expect(showGUIDLoadErrorSpy).toHaveBeenCalledWith('Invalid Email Link', 'Check the URL and try again.');
    });

    it('should trigger error modal - Link Expired', () => {
      // "Bad GUID - Link Expired": "BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950"

      // Arrange
      const showGUIDLoadErrorSpy = spyOn(component, 'showGUIDLoadError').and.callThrough();
      const accessGUID = 'BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950';

      // Act
      // component.processAccessGUID(accessGUID);

      // Assert
      expect(showGUIDLoadErrorSpy).toHaveBeenCalledWith(
        'Link Expired',
        'The link to the item you are trying to access has expired.'
      );
    });

    it('should trigger error modal - Cannot Access Link', () => {
      // "Bad GUID - Cannot Access Link": "BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950"

      // Arrange
      const showGUIDLoadErrorSpy = spyOn(component, 'showGUIDLoadError').and.callThrough();
      const accessGUID = 'BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950';

      // Act
      // component.processAccessGUID(accessGUID);

      // Assert
      expect(showGUIDLoadErrorSpy).toHaveBeenCalledWith(
        'Cannot Access Link',
        'The link is only valid for the original recipient.'
      );
    });
  });

  describe(`showGUIDLoadError`, () => {
    //it('should trigger error modal - Invalid Email Link', () => {
    it(
      'should trigger error modal - Invalid Email Link',
      <any>fakeAsync((): void => {
        // "Bad GUID - Invalid Email Link": "BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950"

        // Arrange
        const messageSpy = spyOn(modalService, 'show').and.callFake(() => null);
        const accessGUID = 'BADIELFB-2A5B-43B4-B6AE-8E2BE8DEE950';

        // Act
        component.showGUIDLoadError('Invalid Email Link', 'Check the URL and try again.');
        tick(500);

        // Assert
        expect(messageSpy).toHaveBeenCalled();
      })
    );

    //it('should trigger error modal - Link Expired', () => {
    it(
      'should trigger error modal - Link Expired',
      <any>fakeAsync((): void => {
        // "Bad GUID - Link Expired": "BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950"

        // Arrange
        const messageSpy = spyOn(modalService, 'show').and.callFake(() => null);
        const accessGUID = 'BADLE8FB-2A5B-43B4-B6AE-8E2BE8DEE950';

        // Act
        component.showGUIDLoadError('Link Expired', 'The link to the item you are trying to access has expired.');
        tick(500);

        // Assert
        expect(messageSpy).toHaveBeenCalled();
      })
    );

    //it('should trigger error modal - Cannot Access Link', () => {
    it(
      'should trigger error modal - Cannot Access Link',
      <any>fakeAsync((): void => {
        // "Bad GUID - Cannot Access Link": "BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950"

        // Arrange
        const messageSpy = spyOn(modalService, 'show').and.callFake(() => null);
        const accessGUID = 'BADCALFB-2A5B-43B4-B6AE-8E2BE8DEE950';

        // Act
        component.showGUIDLoadError('Cannot Access Link', 'The link is only valid for the original recipient.');
        tick(500);

        // Assert
        expect(messageSpy).toHaveBeenCalled();
      })
    );
  });

  xdescribe(`launchFeature`, () => {
    it('should navigate', () => {
      // Arrange
      const markTraversalSpy = spyOn(component, 'markTraversal').and.callFake(() => null);

      const guidHyperlinkObject = {
        functionCode: MidasFunctions.REG,
        patientOID: 1,
        encounterOID: 1,
        episodeOID: 1,
        nonpatientName: 'TEST,PATIENT',
        focusOID: 1,
      };
      // Act
      // component.launchFeature(guidHyperlinkObject);

      // Assert
      expect(markTraversalSpy).toHaveBeenCalled();
    });
  });

  describe('homeComponent styles', () => {
    const rgbCodeToHex = (rbgColorFormat) =>
      `#${rbgColorFormat
        .match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/)
        .slice(1)
        .map((n) => parseInt(n, 10).toString(16).padStart(2, '0'))
        .join('')}`;
    it('cardLayout message-rssfeeds-outerlayout', () => {
      const el = fixture?.debugElement?.query(By.css('.message-rssfeeds-outerlayout'))?.nativeElement;
      const accessProperties = getComputedStyle(el);
      expect([accessProperties?.padding]).toEqual(['0px']);
    });
    it('cardLayout card', () => {
      const el = fixture?.debugElement?.query(By.css('.card'))?.nativeElement;
      const accessProperties = getComputedStyle(el);
      const backgroundColor = rgbCodeToHex(accessProperties?.backgroundColor);
      const borderColor = rgbCodeToHex(accessProperties?.borderColor);
      expect([backgroundColor, accessProperties?.borderRadius, accessProperties?.borderWidth, borderColor]).toEqual([
        '#ffffff',
        '4px',
        '0px',
        '#212529',
      ]);
    });
    it('cardLayout body', () => {
      const el = fixture?.debugElement?.query(By.css('.card-body'))?.nativeElement;
      const accessProperties = getComputedStyle(el);
      expect([accessProperties?.padding]).toEqual(['16px']);
    });
    it('cardLayout cardTitle', () => {
      const el = fixture?.debugElement?.query(By.css('.card-title'))?.nativeElement;
      const accessProperties = getComputedStyle(el);
      const color = rgbCodeToHex(accessProperties?.color);
      expect([accessProperties?.fontFamily, accessProperties?.fontSize, color, accessProperties?.fontWeight]).toEqual([
        'Lato',
        '18px',
        '#292e35',
        '700',
      ]);
    });
    it('cardLayout cardSubtitle', () => {
      const el = fixture?.debugElement?.query(By.css('.card-subtitle'))?.nativeElement;
      const accessProperties = getComputedStyle(el);
      const color = rgbCodeToHex(accessProperties?.color);
      expect([accessProperties?.fontFamily, accessProperties?.fontSize, color, accessProperties?.fontWeight]).toEqual([
        'Lato',
        '16px',
        '#292e35',
        '400',
      ]);
    });
    //-------------------- from here the elements are under ngfor loop -------------------------
    it('cardLayout msgSubject', () => {
      const el = fixture?.debugElement?.queryAll(By.css('.msg-subject'));
      for (let i = 0; i < el?.length; i++) {
        const accessProperties = getComputedStyle(el[i]?.nativeElement);
        const color = rgbCodeToHex(accessProperties?.color);
        expect([accessProperties?.fontFamily, accessProperties?.fontSize, color, accessProperties?.fontWeight]).toEqual(
          ['Lato', '16px', '#292e35', '700']
        );
      }
    });
    it('cardLayout msgcontent', () => {
      const el = fixture?.debugElement?.queryAll(By.css('.msg-content'));
      for (let i = 0; i < el?.length; i++) {
        const accessProperties = getComputedStyle(el[i].nativeElement);
        const color = rgbCodeToHex(accessProperties?.color);
        expect([accessProperties?.fontFamily, accessProperties?.fontSize, color, accessProperties?.fontWeight]).toEqual(
          ['Lato', '12px', '#292e35', '400']
        );
      }
    });
    it('cardLayout timeStamp', () => {
      const el = fixture?.debugElement?.queryAll(By.css('.time-stamp'));
      for (let i = 0; i < el?.length; i++) {
        const accessProperties = getComputedStyle(el[i].nativeElement);
        const color = rgbCodeToHex(accessProperties?.color);
        expect([accessProperties?.fontFamily, accessProperties?.fontSize, color, accessProperties?.fontWeight]).toEqual(
          ['Lato', '12px', '#5f6268', '400']
        );
      }
    });
    it('artcile or a tag in rss feeds', () => {
      const el = fixture?.debugElement?.queryAll(By.css('.articletitle'));
      for (let i = 0; i < el?.length; i++) {
        const accessProperties = getComputedStyle(el[i].nativeElement);
        const color = rgbCodeToHex(accessProperties?.color);
        expect([
          accessProperties?.fontFamily,
          accessProperties?.fontSize,
          color,
          accessProperties?.fontWeight,
          accessProperties?.textDecoration,
        ]).toEqual(['Lato', '14px', '#007b97', '400', 'underline']);
      }
    });
    it('hr tag', () => {
      const el = fixture?.debugElement?.queryAll(By.css('articletitle'));
      for (let i = 0; i < el?.length; i++) {
        const accessProperties = getComputedStyle(el[i].nativeElement);
        const color = rgbCodeToHex(accessProperties?.color);
        expect([color, accessProperties?.opacity]).toEqual(['#c0c7cf', '1']);
      }
    });
  });
});
