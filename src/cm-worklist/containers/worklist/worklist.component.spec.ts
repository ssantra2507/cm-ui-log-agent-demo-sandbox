import { HttpClientTestingModule } from '@angular/common/http/testing';
import { async, ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { WorklistComponent } from './worklist.component';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { WorklistConfigComponent } from '../worklist-config/worklist-config.component';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { AuthenticationService, CoreService, OpenitemsService, WorklistService } from 'src/cm-services/public-api';
import { NgxSpinnerModule } from 'ngx-spinner';
import { HelpService } from 'src/cm-help/service/help.service';
import { of } from 'rxjs';
import { Injectable } from '@angular/core';
import * as testData from 'src/cm-app/app/test-data/variables';
import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
} from 'projects/cm-midas-api';

@Injectable()
class MockCoreService extends CoreService {
  doesFunctionEpisodeExist(functionCode: string, episodeOID: number) {
    if (episodeOID === 11) {
      // This means "it does exist"
      return of(true);
    }
    if (episodeOID === 99) {
      // This means "it does not exist"
      return of(false);
    }
  }
}

@Injectable()
class MockAuthenticationService extends AuthenticationService {
  logoutUser() {
    return of(true);
  }
}

describe('WorklistComponent', () => {
  let component: WorklistComponent;
  let authService: AuthenticationService;
  let openItemsService: OpenitemsService;
  let fixture: ComponentFixture<WorklistComponent>;
  let worklistService: WorklistService;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [WorklistComponent, WorklistConfigComponent],
      imports: [
        FormsModule,
        RouterTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        HttpClientTestingModule,
        TypeaheadModule.forRoot(),
        BsDatepickerModule.forRoot(),
        TooltipModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        CmCoreModule,
        PopoverModule.forRoot(),
        TableModule,
        NgxSpinnerModule,
      ],
      providers: [
        BsModalService,
        DatePipe,
        BsModalRef,
        OpenitemsService,
        HelpService,
        {
          provide: CoreService,
          useClass: MockCoreService,
        },
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
      ],
    })
      .overrideModule(BrowserDynamicTestingModule, {
        set: {
          entryComponents: [WorklistConfigComponent],
        },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(WorklistComponent);
    component = fixture.componentInstance;

    authService = TestBed.inject(AuthenticationService);
    authService.setUser(testData.midasUser);

    openItemsService = TestBed.inject(OpenitemsService);
    openItemsService.initializeItemList();

    worklistService = TestBed.inject(WorklistService);

    component.statuses = [
      { Code: '', Name: 'New', OID: 0 },
      { Code: 'PND', Name: 'Pending', OID: 4 },
      { Code: 'CMP', Name: 'Complete', OID: 1 },
      { Code: 'DEL', Name: 'Delete', OID: 2 },
    ];
    component.worklists = [];
    component.selectedReviewer = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
    component.selectedAssignedTo = component.selectedReviewer;
    const dp = new DatePipe('en');
    component.reviewDate = dp.transform(new Date(), 'MM/dd/yyyy');
    component.selectedLocation = null;
    component.specialInstructions = ['Test special instruction text'];
    component.initializePageTracking(0);

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`unloadHandler`, () => {
    it(' should call StoreData', () => {
      // Arrange
      const storeDataSpy = spyOn(component, 'saveDataToSessionStorage').and.callFake(() => null);

      // Act
      component.pagehideHandler();

      // Assert
      expect(storeDataSpy).toHaveBeenCalled();
    });
    it(` should set closeEvent to 'CloseBrowser'`, () => {
      // Arrange
      component.closeEvent = '';

      // Act
      component.pagehideHandler();

      // Assert
      expect(component.closeEvent).toEqual('CloseBrowser');
    });
    it(` should set closeEvent to 'CloseBrowser'`, () => {
      // Arrange
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      // Act
      component.pagehideHandler();

      // Assert
      expect(accessLogAddSpy).toHaveBeenCalled();
    });
  });

  describe(`ngAfterContentInit`, () => {
    it(' should set component.isLoaded to true', fakeAsync(() => {
      // Arrange
      component.isLoaded = false;

      // Act
      component.ngAfterContentInit();
      tick(250);

      // Assert
      expect(component.isLoaded).toEqual(true);
    }));
  });

  describe(`ngAfterContentChecked`, () => {
    it(' should call getWorklistHeight', () => {
      // Arrange
      const getWorklistHeightSpy = spyOn(component, 'getWorklistHeight').and.callFake(() => null);

      // Act
      component.ngAfterContentChecked();

      // Assert
      expect(getWorklistHeightSpy).toHaveBeenCalled();
    });
  });

  describe(`completePageData `, () => {
    it('should return true when selectedReviewer AND selectedAssignedTo AND reviewDate AND selectedLocation AND selectedRules are not null.', () => {
      // Arrange
      component.selectedReviewer = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      component.selectedAssignedTo = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      const dp = new DatePipe('en');
      component.reviewDate = dp.transform(new Date(), 'MM/dd/yyyy');
      component.selectedLocation = { Code: '22E', Name: '2200 East', OID: 32 };
      component.selectedRules = [{ Deselect: false, Name: 'ANS-TRIGGERPTREL-ACCESSPTRELAPPEAR>1', OID: 98535 }];

      // Act / Assert
      expect(component.completePageData()).toBeTruthy();
    });

    it('should return false when selectedReviewer OR selectedAssignedTo OR reviewDate OR selectedLocation OR selectedRules is null (selectedReview is null)', () => {
      // Arrange
      component.selectedReviewer = null;
      // component.selectedReviewer = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      component.selectedAssignedTo = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      const dp = new DatePipe('en');
      component.reviewDate = dp.transform(new Date(), 'MM/dd/yyyy');
      component.selectedLocation = { Code: '22E', Name: '2200 East', OID: 32 };
      component.selectedRules = [{ Deselect: false, Name: 'ANS-TRIGGERPTREL-ACCESSPTRELAPPEAR>1', OID: 98535 }];

      // Act / Assert
      expect(component.completePageData()).toBeFalsy();
    });

    it('should return false when selectedReviewer OR selectedAssignedTo OR reviewDate OR selectedLocation OR selectedRules is null (selectedAssignedTo is null)', () => {
      // Arrange
      component.selectedReviewer = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      component.selectedAssignedTo = null;
      // component.selectedAssignedTo = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      const dp = new DatePipe('en');
      component.reviewDate = dp.transform(new Date(), 'MM/dd/yyyy');
      component.selectedLocation = { Code: '22E', Name: '2200 East', OID: 32 };
      component.selectedRules = [{ Deselect: false, Name: 'ANS-TRIGGERPTREL-ACCESSPTRELAPPEAR>1', OID: 98535 }];

      // Act / Assert
      expect(component.completePageData()).toBeFalsy();
    });

    it('should return false when selectedReviewer OR selectedAssignedTo OR reviewDate OR selectedLocation OR selectedRules is null (reviewDate is null)', () => {
      // Arrange
      component.selectedReviewer = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      component.selectedAssignedTo = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      component.reviewDate = null;
      //const dp = new DatePipe('en');
      // component.reviewDate = dp.transform(new Date(), 'MM/dd/yyyy');
      component.selectedLocation = { Code: '22E', Name: '2200 East', OID: 32 };
      component.selectedRules = [{ Deselect: false, Name: 'ANS-TRIGGERPTREL-ACCESSPTRELAPPEAR>1', OID: 98535 }];

      // Act / Assert
      expect(component.completePageData()).toBeFalsy();
    });

    it('should return false when selectedReviewer OR selectedAssignedTo OR reviewDate OR selectedLocation OR selectedRules is null (selectedLocation is null)', () => {
      // Arrange
      component.selectedReviewer = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      component.selectedAssignedTo = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      const dp = new DatePipe('en');
      component.reviewDate = dp.transform(new Date(), 'MM/dd/yyyy');
      // component.selectedLocation = { Code: '22E', Name: '2200 East', OID: 32 };
      component.selectedLocation = null;
      component.selectedRules = [{ Deselect: false, Name: 'ANS-TRIGGERPTREL-ACCESSPTRELAPPEAR>1', OID: 98535 }];

      // Act / Assert
      expect(component.completePageData()).toBeFalsy();
    });

    it('should return false when selectedReviewer OR selectedAssignedTo OR reviewDate OR selectedLocation OR selectedRules is null (selectedRules is null)', () => {
      // Arrange
      component.selectedReviewer = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      component.selectedAssignedTo = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      const dp = new DatePipe('en');
      component.reviewDate = dp.transform(new Date(), 'MM/dd/yyyy');
      component.selectedLocation = { Code: '22E', Name: '2200 East', OID: 32 };
      // component.selectedRules = [{ Deselect: false, Name: 'ANS-TRIGGERPTREL-ACCESSPTRELAPPEAR>1', OID: 98535 }];
      component.selectedRules = null;

      // Act / Assert
      expect(component.completePageData()).toBeFalsy();
    });
  });

  describe(`completeWorklistData `, () => {
    it('should return true when worklists is truthy AND paging is truthy AND worklistloaderror is falsy', () => {
      // Arrange
      component.worklists = [
        {
          AccountNumber: '12202020',
          AdmSrc: 'Born in other hospital/health setting and recd as xfer',
          AdmitDate: '12/20/2020',
          EncounterOID: 247515,
          EpisodeOID: 579,
          ItemIndex: 1,
          Location: '**SAMC ONCOLOGY MEDICAL (4TH FLOOR)',
          PatientName: 'Test,deepak',
          PatientOID: 19424,
          Rule: 'PRE',
        },
      ];
      component.paging = { BatchNumber: 1, SelectedBatch: null, TotalBatches: 7, TotalCases: 172, WorkID: 8 };
      component.worklistloaderror = null;
      // Act / Assert
      expect(component.completeWorklistData()).toBeTruthy();
    });

    it('should return false when worklists is falsy OR paging is falsy OR worklistloaderror is truthy (worklists is null)', () => {
      // Arrange
      component.worklists = null;
      component.paging = { BatchNumber: 1, SelectedBatch: null, TotalBatches: 7, TotalCases: 172, WorkID: 8 };
      component.worklistloaderror = 'TestError';

      // Act / Assert
      expect(component.completeWorklistData()).toBeFalsy();
    });

    it('should return false when worklists is falsy OR paging is falsy OR worklistloaderror is truthy (paging is null)', () => {
      // Arrange
      component.worklists = [
        {
          AccountNumber: '12202020',
          AdmSrc: 'Born in other hospital/health setting and recd as xfer',
          AdmitDate: '12/20/2020',
          EncounterOID: 247515,
          EpisodeOID: 579,
          ItemIndex: 1,
          Location: '**SAMC ONCOLOGY MEDICAL (4TH FLOOR)',
          PatientName: 'Test,deepak',
          PatientOID: 19424,
          Rule: 'PRE',
        },
      ];
      component.paging = null;
      component.worklistloaderror = 'TestError';

      // Act / Assert
      expect(component.completeWorklistData()).toBeFalsy();
    });

    it('should return false when worklists is falsy OR paging is falsy OR worklistloaderror is truthy (worklistloaderror is truthy)', () => {
      // Arrange
      component.worklists = [
        {
          AccountNumber: '12202020',
          AdmSrc: 'Born in other hospital/health setting and recd as xfer',
          AdmitDate: '12/20/2020',
          EncounterOID: 247515,
          EpisodeOID: 579,
          ItemIndex: 1,
          Location: '**SAMC ONCOLOGY MEDICAL (4TH FLOOR)',
          PatientName: 'Test,deepak',
          PatientOID: 19424,
          Rule: 'PRE',
        },
      ];
      component.paging = { BatchNumber: 1, SelectedBatch: null, TotalBatches: 7, TotalCases: 172, WorkID: 8 };
      component.worklistloaderror = 'TestError';

      // Act / Assert
      expect(component.completeWorklistData()).toBeFalsy();
    });
  });

  describe(`getDefaultReviewer `, () => {
    it('should return false if there is no midasUser', () => {
      // Arrange
      component.midasUser = null;
      // Act / Assert
      expect(component.getDefaultReviewer()).toBeFalsy();
    });

    it(`should query the database if it isn't in the user definition `, () => {
      // Arrange
      component.midasUser.Preferences.DefaultReviewer = null;
      const getDefaultReviewerSpy = spyOn(component.worklistService, 'getDefaultReviewer').and.callThrough();

      // Act
      component.getDefaultReviewer();

      // Assert
      expect(getDefaultReviewerSpy).toHaveBeenCalled();
    });

    it(`should set the default reviewer from the database if there is one in the database and the midas user preferences don't have one.`, () => {
      // Arrange
      component.midasUser.Preferences.DefaultReviewer = null;
      component.defaultReviewer = null;
      const getDefaultReviewerSpy = spyOn(component.worklistService, 'getDefaultReviewer').and.callFake(() =>
        of({ Code: '1083', Name: 'Redford,Ricardo', OID: 47 })
      );

      // Act
      component.getDefaultReviewer();

      // Assert
      expect(getDefaultReviewerSpy).toHaveBeenCalled();
      expect(component.defaultReviewer).toEqual({ Code: '1083', Name: 'Redford,Ricardo', OID: 47 });
    });

    it(`should set the selected reviewer to the default reviewer if the default reviewer OID is not zero without calling the database.`, () => {
      // Arrange
      component.midasUser.Preferences.DefaultReviewer = { Code: '1083', Name: 'Redford,Ricardo', OID: 47 };
      component.defaultReviewer = null;
      component.selectedReviewer = null;
      const getDefaultReviewerSpy = spyOn(component.worklistService, 'getDefaultReviewer').and.callThrough();

      // Act
      component.getDefaultReviewer();

      // Assert
      expect(getDefaultReviewerSpy).not.toHaveBeenCalled();
      expect(component.selectedReviewer).toEqual({ Code: '1083', Name: 'Redford,Ricardo', OID: 47 });
    });

    it(`should set the selected reviewer to the default reviewer if the default reviewer OID is not zero after setting the default reviewer by calling the database.`, fakeAsync(() => {
      // Arrange
      component.midasUser.Preferences.DefaultReviewer = null;
      component.defaultReviewer = null;
      component.selectedReviewer = null;
      const getDefaultReviewerSpy = spyOn(component.worklistService, 'getDefaultReviewer').and.callFake(() =>
        of({ Code: '1083', Name: 'Redford,Ricardo', OID: 47 })
      );

      // Act
      component.getDefaultReviewer();

      // Assert
      expect(getDefaultReviewerSpy).toHaveBeenCalled();
      expect(component.selectedReviewer).toEqual({ Code: '1083', Name: 'Redford,Ricardo', OID: 47 });
    }));
  });

  describe(`isDateModified `, () => {
    it('should return false when reviewDate is not set', () => {
      // Arrange
      const dp = new DatePipe('en');
      component.reviewDate = null;

      // Act
      // Assert
      expect(component.isDateModified()).toBeFalsy();
    });

    it('should return false when reviewDate equals today', () => {
      // Arrange
      // Arranged in Before Each
      // Act
      // Assert
      expect(component.isDateModified()).toBeFalsy(); // date didn't change from today!
    });

    it('should return true when reviewDate does not equal today', () => {
      // Arrange
      const dp = new DatePipe('en');
      component.reviewDate = dp.transform(new Date('01/01/2020'), 'MM/dd/yyyy');

      // Act
      // Assert
      expect(component.isDateModified()).toBeTruthy(); // date didn't change from today!
    });
  });

  describe(`formattedDate `, () => {
    it('should return a formatted date when component.reviewDate is set', () => {
      const dp = new DatePipe('en');
      component.reviewDate = dp.transform(new Date(), 'MM/dd/yyyy');
      let checkDate = component.reviewDate;
      if (checkDate) {
        checkDate = dp.transform(checkDate, 'MM/dd/yyyy');
      }
      expect(component.formattedDate()).toEqual(checkDate);
    });

    it('should return null when component.reviewDate is not set', () => {
      const dp = new DatePipe('en');
      component.reviewDate = null;
      let checkDate = component.reviewDate;
      if (checkDate) {
        checkDate = dp.transform(checkDate, 'MM/dd/yyyy');
      }
      expect(component.formattedDate()).toEqual(null);
    });
  });
});
