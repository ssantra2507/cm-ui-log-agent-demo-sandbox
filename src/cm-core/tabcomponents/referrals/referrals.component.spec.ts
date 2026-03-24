import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';
import { AuthService as ApiAuthService, CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { Utilities } from '../../classes/utilities';
import { DateComponent } from '../../controls/date/date.component';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { DictionaryLocalComponent } from '../../controls/dictionarylocal/dictionarylocal.component';
import { TextComponent } from '../../controls/text/text.component';
import { ReferralsComponent } from './referrals.component';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

xdescribe('ReferralsComponent', () => {
  let component: ReferralsComponent;
  let fixture: ComponentFixture<ReferralsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [
        ReferralsComponent,
        DateComponent,
        TextComponent,
        DictionaryComponent,
        DictionaryLocalComponent,
        CommentComponent,
      ],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TypeaheadModule.forRoot(),
        FormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        DatePipe,
        BsModalRef,
        CMValidators,
        ApiCoreService,
        ApiAuthService,
        Utilities,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ReferralsComponent);
    component = fixture.componentInstance;
    component.theModel = {};
    const referral = formBuilder.group({
      Comments: '',
      DateReferred: '',
      DateResponseExpected: '',
      DateResponseReceived: '',
      Disposition: { OID: 0, Name: '', Code: '' },
      Person: '',
      Reason: '',
      RefToDepartment: { OID: 0, Name: '', Code: '' },
      RefFromDepartment: { OID: 0, Name: '', Code: '' },
      RefFromEmployee: { OID: 0, Name: '', Code: '' },
      RefToEmployee: { OID: 0, Name: '', Code: '' },
      Actions: new UntypedFormArray([]),
      Files: new UntypedFormArray([]),
    });

    component.theForm = formBuilder.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      EncounterOID: ['', Validators.required],
      Facility: [''],
      DateReceived: ['', Validators.required],
      DateOfEvent: ['', Validators.required],
      EventNo: ['', Validators.required],
      Location: ['', Validators.required],
      Type: ['', Validators.required],
      EnteredBy: ['', Validators.required],
      RiskParameters: new UntypedFormArray([]),
      InfoSource: ['', Validators.required],
      Time: '',
      Shift: '',
      Significance: null,
      significanceName: '',
      Room: '',
      Quantity: '',
      PhysNotified: false,
      physiciannotified: false,
      NotifiedPhysician: null,
      Status: null,
      statusObject: null,
      Liability: false,
      potentialliability: false,
      DateClosed: '',
      PhysicianWitnesses: new UntypedFormArray([]),
      EmployeeWitnesses: new UntypedFormArray([]),
      OtherWitnesses: new UntypedFormArray([]),
      Employees: new UntypedFormArray([]),
      Departments: new UntypedFormArray([]),
      AttributionPhysicians: new UntypedFormArray([]),
      outcome: '',
      outcomesTreatment: '',
      outcomesComment: '',
      Comment: '',
      Outcomes: new UntypedFormArray([]),
      Treatment: '',
      Referrals: new UntypedFormArray([referral]),
      Abstract: '',
    });
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xit('should toggle the referrals tab button to false when true', () => {
    //Arrange
    component.isReferralsTabBtnClicked = true;

    //Act
    component.toggleViewMoreLessButton();

    //Assert
    expect(component.isReferralsTabBtnClicked).toBeFalsy();
  });

  xit('should toggle the referrals tab button to true when false', () => {
    //Arrange
    component.isReferralsTabBtnClicked = false;

    //Act
    component.toggleViewMoreLessButton();

    //Assert
    expect(component.isReferralsTabBtnClicked).toBeTruthy();
  });

  xit('should toggle the referrals tab dependent field to false when true', () => {
    //Arrange
    component.isReferralsDependentFieldExpanded = true;

    //Act
    component.toggleExpandCollapseBtn();

    //Assert
    expect(component.isReferralsDependentFieldExpanded).toBeFalsy();
  });

  xit('should toggle the referrals tab dependent field to true when false', () => {
    //Arrange
    component.isReferralsDependentFieldExpanded = false;

    //Act
    component.toggleExpandCollapseBtn();

    //Assert
    expect(component.isReferralsDependentFieldExpanded).toBeTruthy();
  });

  xit('should get resizeRows from utilities getResizeInitialRows method and its return defaultInitialNumofRows when isReferralsDependentFieldExpanded is true', () => {
    //Arrange
    component.isReferralsDependentFieldExpanded = true;
    const defaultInitialNumofRows = 4;
    const referralsGridLength = 10;

    //Act
    const resizeRows = Utilities.getResizeInitialRows(
      component.isReferralsDependentFieldExpanded,
      defaultInitialNumofRows,
      referralsGridLength
    );

    //Assert
    expect(resizeRows).toBe(defaultInitialNumofRows);
  });

  xit('should get resizeRows from utilities getResizeInitialRows method and its return intialNumofRows when isReferralsDependentFieldExpanded is false', () => {
    //Arrange
    component.isReferralsDependentFieldExpanded = false;
    const defaultInitialNumofRows = 4;
    const referralsGridLength = 10;
    const intialNumofRows = 7;

    //Act
    const resizeRows = Utilities.getResizeInitialRows(
      component.isReferralsDependentFieldExpanded,
      defaultInitialNumofRows,
      referralsGridLength
    );

    //Assert
    expect(resizeRows).toBe(intialNumofRows);
  });
});
