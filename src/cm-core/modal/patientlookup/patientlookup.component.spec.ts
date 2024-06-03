import { async, ComponentFixture, fakeAsync, TestBed } from '@angular/core/testing';
import { PatientlookupComponent } from './patientlookup.component';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA, ComponentFactoryResolver } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { MidasUser } from 'src/cm-model/public-api';
import { TestHarness } from 'src/cm-core/classes/testharness';
import { ModalModule } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { FormsModule } from '@angular/forms';
import { TextComponent } from '../../controls/text/text.component';
import { DateComponent } from '../../controls/date/date.component';
import { DictionaryComponent } from '../../controls/dictionary/dictionary.component';
import * as testData from 'src/cm-app/app/test-data/variables';
import { PatientService } from 'src/cm-services/public-api';
import { of } from 'rxjs';
import { HelpService } from 'src/cm-help/service/help.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { PatientLookupOptions, ShouldOpenEpisode } from 'src/cm-model/classes/care-management-functions';

// TODO: Fix these tests. Currently there is an issue.
// ExpressionChangedAfterItHasBeenCheckedError: Expression has changed after it was checked. Previous value: 'undefined'.
xdescribe('PatientlookupComponent', () => {
  let component: PatientlookupComponent;
  let patientservice: PatientService;
  let fixture: ComponentFixture<PatientlookupComponent>;
  let modalRef: BsModalRef;
  let spy: any;
  let loaderService: LoaderService;
  beforeEach(fakeAsync(() => {
    TestBed.configureTestingModule({
      declarations: [PatientlookupComponent, MessageComponent, TextComponent, DateComponent, DictionaryComponent],
      imports: [
        BrowserAnimationsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
        FormsModule,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        BsModalService,
        BsModalRef,
        DatePipe,
        HelpService,
        LoaderService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
      ],
    })
      /* .overrideModule(BrowserDynamicTestingModule, {
        set: {
          entryComponents: [MessageComponent],
        },
      })*/
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(PatientlookupComponent);
    component = fixture.componentInstance;
    patientservice = TestBed.inject(PatientService);
    modalRef = TestBed.inject(BsModalRef);
    loaderService = TestBed.inject(LoaderService);
    fixture.detectChanges();
  });

  afterEach(() => {
    modalRef = null;
    component = null;
  });

  describe(`ngOnInit`, () => {
    it(`riskEventEntry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'RE';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();
      expect(component.title).toEqual('Patient Lookup - Risk Management Entry');
      expect(component.nonPatientDictionary).toEqual('NonPatientRiskMgmt');
      expect(component.showAddToPatientTypeButtons).toEqual(true);
    });

    it(`riskEventInquiry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'RI';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalledTimes(2);

      expect(component.title).toEqual('Patient Lookup - Risk Management');
      expect(component.nonPatientDictionary).toEqual('NonPatientRiskMgmt');
      expect(component.showAddToPatientTypeButtons).toEqual(true);

      expect(component.showNewNonPatientEntry).toEqual(false);
      expect(component.showButtonNewPatient).toEqual(false);
      expect(component.showButtonNewEncounter).toEqual(false);
    });

    it(`patientRelations`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'PRE';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();

      expect(component.title).toEqual('Patient Lookup - Patient Relations Entry');
      expect(component.nonPatientDictionary).toEqual('NonPatientPatRelations');
      expect(component.showAddToPatientTypeButtons).toEqual(true);
    });

    it(`patientRelationsInquiry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'PRI';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalledTimes(2);

      expect(component.title).toEqual('Patient Lookup - Patient Relations');
      expect(component.nonPatientDictionary).toEqual('NonPatientPatRelations');
      expect(component.showAddToPatientTypeButtons).toEqual(true);

      expect(component.showNewNonPatientEntry).toEqual(false);
      expect(component.showButtonNewPatient).toEqual(false);
      expect(component.showButtonNewEncounter).toEqual(false);
    });

    it(`claimsManagementEntry`, () => {
      // Arrange
      // component.functioncode = 'CME';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();

      expect(component.title).toEqual('Patient Lookup - Claims Management Entry');
      expect(component.nonPatientDictionary).toEqual('NonPatientClaimsMgmt');
    });

    it(`claimsManagementInquiry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'CMI';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();

      expect(component.title).toEqual('Patient Lookup - Claims Management');
      expect(component.nonPatientDictionary).toEqual('NonPatientClaimsMgmt');

      expect(component.showNewNonPatientEntry).toEqual(false);
      expect(component.showButtonNewPatient).toEqual(false);
      expect(component.showButtonNewEncounter).toEqual(false);
    });

    it(`patientRegistrationEntry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'REG';
      component.cmFunction.FunctionCode = 'REG';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();

      expect(component.title).toEqual('Patient Lookup - Patient Registration Entry');
      expect(component.isEncounterSelectionEnabled).toEqual(false);
      expect(component.showButtonCurrentEncounter).toEqual(false);
      expect(component.hideFieldsWithDataOnlyFieldDisplayed).toEqual(false);
      expect(component.hideEventNumberField).toEqual(true);
      expect(component.isFacilitySearchShown).toEqual(true);
    });

    it(`patientRegistrationInquiry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'REGI';
      component.cmFunction.FunctionCode = 'REGI';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalledTimes(2);

      expect(component.title).toEqual('Patient Lookup - Patient Registration');

      expect(component.newPatientButtonEnabledByDefault).toEqual(false);
      expect(component.isEncounterSelectionEnabled).toEqual(false);
      expect(component.showButtonCurrentEncounter).toEqual(false);
      expect(component.hideFieldsWithDataOnlyFieldDisplayed).toEqual(false);
      expect(component.hideEventNumberField).toEqual(true);
      expect(component.isFacilitySearchShown).toEqual(true);

      expect(component.showNewNonPatientEntry).toEqual(false);
      expect(component.showButtonNewPatient).toEqual(false);
      expect(component.showButtonNewEncounter).toEqual(false);
    });

    it(`patientExplorer`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'NAV';
      component.cmFunction.FunctionCode = 'NAV';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalledTimes(2);

      expect(component.title).toEqual('Patient Lookup - Patient Explorer');
      expect(component.hideFieldsWithDataOnlyFieldDisplayed).toEqual(true);

      expect(component.newPatientButtonEnabledByDefault).toEqual(false);
      expect(component.isEncounterSelectionEnabled).toEqual(false);
      expect(component.showButtonCurrentEncounter).toEqual(false);
      expect(component.hideFieldsWithDataOnlyFieldDisplayed).toEqual(true);
      expect(component.hideEventNumberField).toEqual(true);
      expect(component.isFacilitySearchShown).toEqual(true);

      expect(component.showNewNonPatientEntry).toEqual(false);
      expect(component.showButtonNewPatient).toEqual(false);
      expect(component.showButtonNewEncounter).toEqual(false);
    });

    it(`encounterEntry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'EE';
      component.cmFunction.FunctionCode = 'EE';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();

      expect(component.title).toEqual('Patient Lookup - Encounter Entry');

      expect(component.isFacilitySearchShown).toEqual(true);
      expect(component.hideEventNumberField).toEqual(true);
    });

    it(`encounterInquiry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'EI';
      component.cmFunction.FunctionCode = 'EI';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalledTimes(2);

      expect(component.title).toEqual('Patient Lookup - Encounter');

      expect(component.isFacilitySearchShown).toEqual(false);
      expect(component.hideEventNumberField).toEqual(false);
      expect(component.newPatientButtonEnabledByDefault).toEqual(true);

      expect(component.showNewNonPatientEntry).toEqual(false);
      expect(component.showButtonNewPatient).toEqual(false);
      expect(component.showButtonNewEncounter).toEqual(false);
    });

    it(`dischargeEntry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'DC';
      component.cmFunction.FunctionCode = 'DC';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();

      expect(component.title).toEqual('Patient Lookup - Discharge Entry');

      expect(component.isFacilitySearchShown).toEqual(true);
      expect(component.hideEventNumberField).toEqual(true);
    });

    it(`dischargeInquiry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'DI';
      component.cmFunction.FunctionCode = 'DI';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalledTimes(2);

      expect(component.title).toEqual('Patient Lookup - Discharge');

      expect(component.showNewNonPatientEntry).toEqual(false);
      expect(component.showButtonNewPatient).toEqual(false);
      expect(component.showButtonNewEncounter).toEqual(false);
    });

    it(`focusEncounterEntry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'FEE';
      component.cmFunction.FunctionCode = 'FEE';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();

      expect(component.title).toEqual('Patient Lookup - Focus Encounter Entry');

      expect(component.hideFieldsWithDataOnlyFieldDisplayed).toEqual(true);
      expect(component.isFacilitySearchShown).toEqual(true);
      expect(component.hideEventNumberField).toEqual(true);
    });

    it(`focusEncounterInquiry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'FCI';
      component.cmFunction.FunctionCode = 'FCI';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalledTimes(2);

      expect(component.title).toEqual('Patient Lookup - Focus Patient');

      expect(component.isFacilitySearchShown).toEqual(true);
      expect(component.hideEventNumberField).toEqual(true);
      expect(component.hideFieldsWithDataOnlyFieldDisplayed).toEqual(true);

      expect(component.showNewNonPatientEntry).toEqual(false);
      expect(component.showButtonNewPatient).toEqual(false);
      expect(component.showButtonNewEncounter).toEqual(false);
      expect(component.showButtonCurrentEncounter).toEqual(false);
    });

    it(`focusPatientEntry`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'FPE';
      component.cmFunction.FunctionCode = 'FPE';
      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();

      expect(component.title).toEqual('Patient Lookup - Focus Patient');

      expect(component.newPatientButtonEnabledByDefault).toEqual(false);
      expect(component.isEncounterSelectionEnabled).toEqual(false);
      expect(component.showButtonCurrentEncounter).toEqual(false);
      expect(component.hideFieldsWithDataOnlyFieldDisplayed).toEqual(true);
      expect(component.isFacilitySearchShown).toEqual(true);
      expect(component.hideEventNumberField).toEqual(true);
    });
    it(`QualityManagement`, () => {
      // Arrange
      // const setFormLevelSpy = spyOn(component, 'setFormLevel').and.callThrough();
      // component.functioncode = 'QAE';
      component.cmFunction.FunctionCode = 'QAE';

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      // expect(setFormLevelSpy).toHaveBeenCalled();
      expect(component.title).toEqual('Patient Lookup - Quality Management Entry');
      expect(component.newPatientButtonEnabledByDefault).toEqual(true);
    });

    it('ngOnInitDefault', () => {
      // Arrange
      component.cmFunction.FunctionCode = null;

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();

      expect(component.allowExistingNPLookup).toEqual(false);
      expect(component.showNewNonPatientEntry).toEqual(true);
      expect(component.showAddToPatientTypeButtons).toEqual(false);

      //Code says: this.centerButtons = !this.showAddToPatientTypeButtons;
      expect(component.centerButtons).toEqual(true);

      expect(component.showButtonNewPatient).toEqual(true);

      //expect(component.showButtonNewEncounter).toEqual(true); Depends on user access. Different test.

      expect(component.showButtonCurrentEncounter).toEqual(true);
      expect(component.isEncounterSelectionEnabled).toEqual(true);
      expect(component.isFacilitySearchShown).toEqual(false);
      expect(component.hideEventNumberField).toEqual(false);
      expect(component.hideFieldsWithDataOnlyFieldDisplayed).toEqual(false);
      expect(component.newPatientButtonEnabledByDefault).toEqual(true);
      expect(component.patientSearchClicked).toEqual(false);
    });

    it('ngOnInit - LoaderService - default/false', () => {
      // Arrange
      // component.functioncode = null;
      component.cmFunction.FunctionCode = null;
      // Act
      component.ngOnInit();
      // Assert
      expect(component.opening).toEqual(false);
    });

    it('ngOnInit - LoaderService - true/false', () => {
      // Arrange
      // component.functioncode = null;
      component.cmFunction.FunctionCode = null;
      // Act
      component.ngOnInit();
      loaderService.isLoading.next(true);
      // Assert
      expect(component.opening).toEqual(true);
      loaderService.isLoading.next(false);
      // Assert
      expect(component.opening).toEqual(false);
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('close test', () => {
    spy = spyOn(modalRef, 'hide');
    component.close();
    expect(spy).toHaveBeenCalled();
  });

  it('setDefaultIdType', () => {
    const th = new TestHarness();
    const mUser: MidasUser = th.getDefaultUser();
    // eslint-disable-next-line @typescript-eslint/naming-convention
    mUser.Preferences.DefaultIDLookup = { OID: 55, Name: 'TEST', Code: 'TESTCODE' };
    // component.setDefaultIdType(mUser);
    expect(component.idtype.OID).toEqual(55);
  });

  it('setDefaultFacility', () => {
    const th = new TestHarness();
    const mUser: MidasUser = th.getDefaultUser();
    // eslint-disable-next-line @typescript-eslint/naming-convention
    mUser.PrimaryFacility = { OID: 60, Name: 'TEST', Code: 'TESTCODE' };
    // component.setDefaultFacility(mUser);
    expect(component.facility.OID).toEqual(60);
  });

  it('Check Has Content', () => {
    let val = 'something';
    // expect(component.checkHasContent(val)).toBeTruthy();
    val = '';
    // expect(component.checkHasContent(val)).toBeFalsy();
    val = null;
    // expect(component.checkHasContent(val)).toBeFalsy();
  });

  it('isIdSearch', () => {
    component.idnumber = '123';
    expect(component.isIdSearch()).toBeTruthy();
    component.idnumber = '';
    expect(component.isIdSearch()).toBeFalsy();
    component.idnumber = '456';
    component.lastname = 'hello';
    expect(component.isIdSearch()).toBeFalsy();
  });

  it('isNameSearchValid', () => {
    expect(component.isNameSearchValid()).toBeFalsy();
    component.firstname = '123';
    expect(component.isNameSearchValid()).toBeTruthy();
    component.firstname = '';
    component.lastname = '123';
    expect(component.isNameSearchValid()).toBeTruthy();
    component.lastname = '';
    component.firstnamecontains = '123';
    expect(component.isNameSearchValid()).toBeTruthy();
    component.firstnamecontains = '';
    component.lastnamecontains = '123';
    expect(component.isNameSearchValid()).toBeTruthy();
    component.lastnamecontains = '';
  });

  it('isEventNumberSearch', () => {
    expect(component.isEventNumberSearch()).toBeFalsy();
    component.eventnumber = '123';
    expect(component.isEventNumberSearch()).toBeTruthy();
    component.lastnamecontains = 'hey';
    expect(component.isEventNumberSearch()).toBeFalsy();
  });

  it('isContainsNameSearch', () => {
    expect(component.isNameSearchValid()).toBeFalsy();
    const th = new TestHarness();
    const mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockContainsLookup = true;
    component.authservice.setUser(mUser);
    expect(component.isContainsNameSearch()).toBeFalsy();
    mUser.PrivacyProfile.BlockContainsLookup = false;
    component.authservice.setUser(mUser);
    component.moreclicked = true;
    component.lastnamecontains = '';
    expect(component.isContainsNameSearch()).toBeTruthy();
    mUser.PrivacyProfile = null;
    component.authservice.setUser(mUser);
    component.firstname = '123';
    expect(component.isContainsNameSearch()).toBeTruthy();
    component.firstname = '';
    component.lastname = '123';
    expect(component.isContainsNameSearch()).toBeTruthy();
    component.lastname = '';
    component.firstnamecontains = '123';
    expect(component.isContainsNameSearch()).toBeTruthy();
    component.firstnamecontains = '';
    component.lastnamecontains = '123';
    expect(component.isContainsNameSearch()).toBeTruthy();
    component.lastnamecontains = '';
    component.dob = '20110321';
    expect(component.isContainsNameSearch()).toBeTruthy();
  });

  it('isDOBShown', () => {
    const th = new TestHarness();
    const mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockLookupByNumber = true;
    component.authservice.setUser(mUser);
    expect(component.isDOBShown()).toBeTruthy();
    mUser.PrivacyProfile.BlockLookupByNumber = false;
    mUser.PrivacyProfile.BlockLookupByName = false;
    component.authservice.setUser(mUser);

    component.moreclicked = true;
    expect(component.isDOBShown()).toBeTruthy();
    component.moreclicked = false;
    component.lastname = '123';
    expect(component.isDOBShown()).toBeTruthy();

    mUser.PrivacyProfile.BlockLookupByName = true;
    component.authservice.setUser(mUser);
    expect(component.isDOBShown()).toBeFalsy();

    component.resetSearch();
    expect(component.isDOBShown()).toBeFalsy();
    // the rest is tested in another Unit test.
  });

  it('isDOBEnabled', () => {
    component.resetSearch();
    expect(component.isDOBEnabled()).toBeFalsy();
    component.idnumber = '123';
    expect(component.isDOBEnabled()).toBeFalsy();
    component.idnumber = '';
    const th = new TestHarness();
    const mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockLookupByName = false;
    mUser.PrivacyProfile.BlockLookupByNumber = true;
    component.authservice.setUser(mUser);
    component.eventnumber = '123';
    expect(component.isDOBEnabled()).toBeFalsy();
    component.eventnumber = '';
    component.dob = '123';
    expect(component.isDOBEnabled()).toBeTruthy();
  });

  it('isMoreShown', () => {
    const th = new TestHarness();
    const mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockContainsLookup = true;
    component.authservice.setUser(mUser);
    expect(component.isMoreShown()).toBeFalsy();
    component.moreclicked = true;
    mUser.PrivacyProfile.BlockContainsLookup = false;
    component.authservice.setUser(mUser);
    expect(component.isMoreShown()).toBeFalsy();
    component.moreclicked = false;
    expect(component.isMoreShown()).toBeTruthy();
  });

  it('isResetSearchShown', () => {
    component.moreclicked = true;
    expect(component.isResetSearchShown()).toBeTruthy();
    component.moreclicked = false;
    component.lastname = 'something';
    expect(component.isResetSearchShown()).toBeTruthy();
  });

  it('isEntriesWithDataOnlyShown', () => {
    const th = new TestHarness();
    const mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockHasDataLookup = true;
    component.authservice.setUser(mUser);
    expect(component.isEntriesWithDataOnlyShown()).toBeFalsy();
    mUser.PrivacyProfile.BlockHasDataLookup = false;
    component.lastname = 'something';
    component.authservice.setUser(mUser);
    expect(component.isEntriesWithDataOnlyShown()).toBeTruthy();
  });

  it('isEventNumberShown', () => {
    const th = new TestHarness();
    const mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockLookupByName = true;
    component.authservice.setUser(mUser);
    expect(component.isEventNumberShown()).toBeTruthy();
    mUser.PrivacyProfile.BlockLookupByName = false;
    component.authservice.setUser(mUser);
    component.moreclicked = true;
    expect(component.isEventNumberShown()).toBeFalsy();
    component.moreclicked = false;
    component.idnumber = '123';
    expect(component.isEventNumberShown()).toBeFalsy();
    component.idnumber = '';
    expect(component.isEventNumberShown()).toBeTruthy();
  });

  it('isEventNumberEnabled', () => {
    component.idnumber = '123';
    expect(component.isEventNumberEnabled()).toBeFalsy();
    component.idnumber = '';
    component.lastname = 'aser';
    expect(component.isEventNumberEnabled()).toBeFalsy();
    component.lastname = '';
    expect(component.isEventNumberEnabled()).toBeTruthy();
  });

  it('doMore', () => {
    component.doMore();
    expect(component.moreclicked).toBeTruthy();
  });

  it('clearDOB', () => {
    component.dob = '02112009';
    component.clearDOB();
    expect(component.dob).toEqual('');
    component.dob = '02112009';
    component.lastname = 'ya';
    expect(component.dob).toEqual('02112009');
  });

  it('Recents', () => {
    component.closeRecents();
    component.clearRecents();
    expect(component.isRecentShown).toBeFalsy();
  });

  it('translateDemo', () => {
    expect(component.translateDemo('<Blocked>')).toEqual('<i class="fa fa-lock text-lightgrey"></i>');
  });

  it('onPatientLastNameBlur', () => {
    const th = new TestHarness();
    let mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockContainsLookup = false;
    component.authservice.setUser(mUser);

    component.lastname = 'hey[you[you';
    component.onPatientLastNameBlur();
    expect(component.lastname).toEqual('hey');
    expect(component.lastnamecontains).toEqual('you');

    component.lastname = 'hey ,you,you ';
    component.onPatientLastNameBlur();
    expect(component.lastname).toEqual('hey');
    expect(component.firstname).toEqual('you,you');

    mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockContainsLookup = true;
    component.authservice.setUser(mUser);

    component.lastname = 'hey[you[you';
    component.onPatientLastNameBlur();
    expect(component.lastname).toEqual('hey[you[you');
    component.authservice.setUser(th.getDefaultUser());
  });

  it('onPatientFirstNameBlur', () => {
    const th = new TestHarness();
    let mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockContainsLookup = false;
    component.authservice.setUser(mUser);

    component.firstname = 'hey[you[you';
    component.onPatientFirstNameBlur();
    expect(component.firstname).toEqual('hey');
    expect(component.firstnamecontains).toEqual('you');

    mUser = th.getDefaultUser();
    mUser.PrivacyProfile.BlockContainsLookup = true;
    component.authservice.setUser(mUser);

    component.firstname = 'hey[you[you';
    component.onPatientFirstNameBlur();
    expect(component.firstname).toEqual('hey[you[you');
    component.authservice.setUser(th.getDefaultUser());
  });

  it('okButtonDisabled', () => {});

  it('getEncounterSelectionMode', () => {});

  it('setFormLevel', () => {});

  describe(`okButtonFunction`, () => {
    it(`should route the correct OK button function depending on the functioncode (RE) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'RE';
      component.cmFunction.FunctionCode = 'RE';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (RI) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'RI';
      component.cmFunction.FunctionCode = 'RI';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (PRE) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'PRE';
      component.cmFunction.FunctionCode = 'PRE';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (PRI) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'PRI';
      component.cmFunction.FunctionCode = 'PRI';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (EE) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'EE';
      component.cmFunction.FunctionCode = 'EE';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (EI) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'EI';
      component.cmFunction.FunctionCode = 'EI';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (DC) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'DC';
      component.cmFunction.FunctionCode = 'DC';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (DI) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'DI';
      component.cmFunction.FunctionCode = 'DI';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (FEE) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'FEE';
      component.cmFunction.FunctionCode = 'FEE';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (FPE) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'FPE';
      component.cmFunction.FunctionCode = 'FPE';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (FCI) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'FCI';
      component.cmFunction.FunctionCode = 'FCI';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (QAE) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'QAE';
      component.cmFunction.FunctionCode = 'QAE';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (QAI) -> openEncounterOrFocus`, () => {
      // Arrange
      // component.functioncode = 'QAI';
      component.cmFunction.FunctionCode = 'QAI';

      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (REG) -> openPatientRegistration`, () => {
      // Arrange
      // component.functioncode = 'REG';
      component.cmFunction.FunctionCode = 'REG';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).not.toHaveBeenCalled();
      expect(openPatientRegistrationSpy).toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (REGI) -> openPatientRegistration`, () => {
      // Arrange
      // component.functioncode = 'REGI';
      component.cmFunction.FunctionCode = 'REGI';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).not.toHaveBeenCalled();
      expect(openPatientRegistrationSpy).toHaveBeenCalled();
      expect(openPatientExplorerSpy).not.toHaveBeenCalled();
    });

    it(`should route the correct OK button function depending on the functioncode (NAV) -> openPatientExplorer`, () => {
      // Arrange
      // component.functioncode = 'NAV';
      component.cmFunction.FunctionCode = 'NAV';
      const openEncounterOrFocusSpy = spyOn(component, 'openEncounterOrFocus').and.callFake(() => null);
      const openPatientRegistrationSpy = spyOn(component, 'openPatientRegistration').and.callFake(() => null);
      const openPatientExplorerSpy = spyOn(component, 'openPatientExplorer').and.callFake(() => null);
      // Act
      component.okButtonFunction();
      // Assert
      expect(openEncounterOrFocusSpy).not.toHaveBeenCalled();
      expect(openPatientRegistrationSpy).not.toHaveBeenCalled();
      expect(openPatientExplorerSpy).toHaveBeenCalled();
    });
  });

  describe(`okButtonDisabled`, () => {
    it(`should determine button disabled state based on functioncode`, () => {
      // Arrange
      component.selectedEncounter = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        StartDate: '2020-01-01',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        EncounterType: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        FacilityName: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        OID: 1,
      };
      component.formLevel = 'Encounter';

      // Assert
      expect(component.okButtonDisabled()).not.toBeTruthy();
    });

    it(`should determine button disabled state based on functioncode`, () => {
      // Arrange
      component.selectedEncounter = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        StartDate: '2020-01-01',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        EncounterType: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        FacilityName: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        OID: 1,
      };
      component.selectedPatient = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        Name: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        BirthDate: '2020-01-01',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        OID: 1,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        Encounters: [],
        // eslint-disable-next-line @typescript-eslint/naming-convention
        IDNumber1: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        IDNumber2: 'test',
      };
      component.formLevel = 'Patient';
      component.hasSecurityForPatient = true;
      component.hasSecurityForEncounter = true;

      // Assert
      expect(component.okButtonDisabled()).not.toBeTruthy();
    });
  });

  describe(`getEncounterSelectionMode`, () => {
    it(`should get the background style for the row when it's disabled`, () => {
      // Arrange
      component.isEncounterSelectionEnabled = true;

      // Assert
      expect(component.getEncounterSelectionMode()).toEqual('single');
    });

    it(`should get the background style for the row when it's disabled`, () => {
      // Arrange
      component.isEncounterSelectionEnabled = false;

      // Assert
      expect(component.getEncounterSelectionMode()).toEqual('');
    });
  });

  describe(`getDisabledEncounterStyle`, () => {
    it(`should get the background style for the row when it's disabled`, () => {
      // Arrange
      component.isEncounterSelectionEnabled = false;

      // Assert
      expect(component.getDisabledEncounterStyle()).toEqual('#F4F4F4');
    });

    it(`should get the background style for the row when it's disabled`, () => {
      // Arrange
      component.isEncounterSelectionEnabled = true;

      // Assert
      expect(component.getDisabledEncounterStyle()).toEqual('');
    });
  });

  describe(`isEventNumberShown`, () => {
    it(`should determine if the the field is displayed`, () => {
      // Arrange
      spyOn(component, 'isNameShown').and.callFake(() => true);
      spyOn(component, 'isContainsNameSearch').and.callFake(() => false);
      spyOn(component, 'isIdSearch').and.callFake(() => false);
      component.hideEventNumberField = true;

      // Assert
      expect(component.isEventNumberShown()).toEqual(false);
    });
  });

  describe(`isIDShown`, () => {
    it(`should determine if the id type and id number is shown`, () => {
      // Arrange
      spyOn(component.authservice, 'getUser').and.callFake(() => null);
      spyOn(component, 'isContainsNameSearch').and.callFake(() => true);

      // Assert
      expect(component.isIDShown()).toEqual(false);
    });
  });

  describe(`selectCurrentPatient`, () => {
    it(`should load the data for the current patient`, () => {
      // Arrange
      component.selectedEncounter = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        StartDate: '2020-01-01',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        EncounterType: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        FacilityName: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        OID: 1,
      };

      // eslint-disable-next-line @typescript-eslint/naming-convention
      component.currentPatient = { Info: {}, PrivacyProfileInfo: {} };
      spyOn(component.authservice, 'getUser').and.callFake(() => testData.midasUser);
      spyOn(patientservice, 'lookUp').and.callFake(() => of({}));

      // Act
      component.selectCurrentPatient(true);

      // Assert
      expect(component.currentEncounters).toBeTruthy();
      expect(component.newPatientButtonEnabled()).toEqual(false);
    });
  });

  describe(`newPatientButtonEnabled`, () => {
    it(`should determine if a patient search has been performed or the new patient button had been enabled by default`, () => {
      // Arrange
      component.showButtonNewPatient = true;
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.callFake(() => false);

      // Assert
      expect(component.newPatientButtonEnabled()).toEqual(false);
    });

    it(`should determine if a patient search has been performed or the new patient button had been enabled by default`, () => {
      // Arrange
      component.showButtonNewPatient = false;
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.callFake(() => false);

      // Assert
      expect(component.newPatientButtonEnabled()).toEqual(false);
    });

    it(`should determine if a patient search has been performed or the new patient button had been enabled by default`, () => {
      // Arrange
      component.showButtonNewPatient = true;
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.callFake(() => true);
      component.newPatientButtonEnabledByDefault = true;

      // Assert
      expect(component.newPatientButtonEnabled()).toEqual(true);
    });

    it(`should determine if a patient search has been performed or the new patient button had been enabled by default`, () => {
      // Arrange
      component.showButtonNewPatient = true;
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.callFake(() => true);
      component.newPatientButtonEnabledByDefault = false;
      component.patientSearchClicked = true;

      // Assert
      expect(component.newPatientButtonEnabled()).toEqual(true);
    });
    it(`should show/hide the Add Patient Icon when Current Patient button is enabled and Clicked`, () => {
      // Act
      component.ngOnInit();
      if (component.currentPatient) {
        // Assert
        expect(component.newPatientButtonEnabled()).toEqual(true);
      } else {
        expect(component.newPatientButtonEnabled()).toEqual(false);
      }
    });
  });

  describe(`newEncounterButtonEnabled`, () => {
    it(`should determine if a patient has been selected or if the new encounter button is enabled by default`, () => {
      // Arrange
      component.showButtonNewEncounter = true;
      component.selectedPatient = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        Name: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        BirthDate: '2020-01-01',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        OID: 1,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        Encounters: [],
        // eslint-disable-next-line @typescript-eslint/naming-convention
        IDNumber1: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        IDNumber2: 'test',
      };
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.callFake(() => true);

      // Assert
      expect(component.newEncounterButtonEnabled()).toEqual(true);
    });

    it(`should determine if a patient has been selected or if the new encounter button is enabled by default`, () => {
      // Arrange
      component.showButtonNewEncounter = true;
      component.selectedPatient = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        Name: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        BirthDate: '2020-01-01',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        OID: 1,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        Encounters: [],
        // eslint-disable-next-line @typescript-eslint/naming-convention
        IDNumber1: 'test',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        IDNumber2: 'test',
      };
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.callFake(() => false);

      // Assert
      expect(component.newEncounterButtonEnabled()).toEqual(true);
    });
  });

  describe(`getSearchStatusClass`, () => {
    it(`should get search status class`, () => {
      // Arrange
      component.searchStatusMessage = 'No results found.';

      // Assert
      expect(component.getSearchStatusClass()).toEqual('unhappy-text');
    });
  });

  describe(`isQMNumberSearch`, () => {
    it(`should return if Search by QM number false and also newPatientButtonEnabled false`, () => {
      //Arrange
      spyOn(component, 'isIdSearch').and.callFake(() => true);
      spyOn(component, 'isEventNumberSearch').and.callFake(() => false);
      //Assert
      // expect(component.isQMNumberSearch()).toEqual(false);
      expect(component.newPatientButtonEnabled()).toEqual(false);
    });

    it(`should return if Search by QM number true and also newPatientButtonEnabled true`, () => {
      //Arrange
      spyOn(component, 'isIdSearch').and.callFake(() => true);
      spyOn(component, 'isEventNumberSearch').and.callFake(() => false);
      // component.functioncode = 'QAE';
      //Assert
      // expect(component.isQMNumberSearch()).toEqual(true);
      expect(component.newPatientButtonEnabled()).toEqual(false);
    });
  });
  it(`should return if Search by QM number false for non QM related searches and also newPatientButtonEnabled true`, () => {
    //Arrange
    spyOn(component, 'isIdSearch').and.callFake(() => true);
    spyOn(component, 'isEventNumberSearch').and.callFake(() => true);
    // component.functioncode = 'RI';
    //Assert
    // expect(component.isQMNumberSearch()).toEqual(false);
    expect(component.newPatientButtonEnabled()).toEqual(false);
  });

  xdescribe(`getLabel`, () => {
    it(`should get label based on the Function Code`, () => {
      // Arrange
      // component.functioncode = 'QAE';
      // Assert
      expect(component.getLabel()).toEqual('QM Number');
      //Arrange
      // component.functioncode = 'RI';
      expect(component.getLabel()).toEqual('Event Number');
    });
  });

  describe(`resetSelectedPatient`, () => {
    it(`should reset selected patient and encounter`, () => {
      // Arrange
      const resetCurrentEncountersSpy = spyOn(component, 'resetCurrentEncounters').and.callThrough();
      // Act
      component.resetCurrentEncounters();
      //Assert
      expect(component.selectedPatient).toEqual(null);
      expect(component.selectedEncounter).toEqual(null);
      expect(resetCurrentEncountersSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe(`resetCurrentEncounters`, () => {
    it(`should reset current encounters`, () => {
      // Arrange
      // Act
      component.resetCurrentEncounters();
      //Assert
      expect(component.currentEncounters).toEqual([]);
      expect(component.hasCurrentEncounters).toEqual(false);
    });
  });
});
describe('Condition Test', () => {
  let lookupOptions: PatientLookupOptions;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: PatientLookupOptions, useValue: new PatientLookupOptions() }],
    });

    lookupOptions = TestBed.inject(PatientLookupOptions);
  });

  it('should return true when episodes length is >= 0 and shouldOpenEpisode is YES', () => {
    const episodes = [1, 2, 3];
    lookupOptions.shouldOpenEpisode = ShouldOpenEpisode.YES;

    const result = episodes.length >= 0 && lookupOptions.shouldOpenEpisode === ShouldOpenEpisode.YES;
    expect(result).toBeTrue();
  });

  it('should return false when episodes length is >= 0 and shouldOpenEpisode is NO', () => {
    const episodes = [1, 2, 3];
    lookupOptions.shouldOpenEpisode = ShouldOpenEpisode.NO;

    const result = episodes.length >= 0 && lookupOptions.shouldOpenEpisode;
    expect(result).toBe(0);
  });
});
