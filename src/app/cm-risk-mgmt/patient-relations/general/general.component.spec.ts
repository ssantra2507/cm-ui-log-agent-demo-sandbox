import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, UntypedFormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DateComponent } from 'src/app/cm-core/controls/date/date.component';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { DictionaryLocalComponent } from 'src/app/cm-core/controls/dictionarylocal/dictionarylocal.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import { AuthService, CoreService, PatientService as ApiPatientService, RiskService } from 'projects/cm-midas-api';
import { PatientService, RiskEventService } from 'src/app/cm-services/public-api';
import { of } from 'rxjs';
import { PatientRelationsGeneralComponent } from './general.component';

// xdescribe('PatientRelationsGeneralComponent', () => {
//   let component: PatientRelationsGeneralComponent;
//   let fixture: ComponentFixture<PatientRelationsGeneralComponent>;
//   let patientRelationsService: RiskEventService;
//   const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
//   const customValidators = new CMValidators();

//   beforeEach(async(() => {
//     TestBed.configureTestingModule({
//       declarations: [
//         PatientRelationsGeneralComponent,
//         DictionaryComponent,
//         DictionaryLocalComponent,
//         DateComponent,
//         TimeComponent,
//         TextComponent,
//       ],
//       imports: [
//         ReactiveFormsModule,
//         HttpClientTestingModule,
//         BsDatepickerModule.forRoot(),
//         RouterTestingModule,
//         NgIdleKeepaliveModule.forRoot(),
//         ToastrModule.forRoot({
//           positionClass: 'toast-bottom-center',
//           preventDuplicates: true,
//           timeOut: 4000,
//           closeButton: true,
//           tapToDismiss: true,
//         }),
//         FormsModule,
//         TypeaheadModule.forRoot(),
//       ],
//       schemas: [NO_ERRORS_SCHEMA],
//       providers: [
//         { provide: UntypedFormBuilder, useValue: formBuilder },
//         BsModalService,
//         DatePipe,
//         RiskService,
//         PatientService,
//         ApiPatientService,
//         AuthService,
//         CoreService,
//       ],
//     }).compileComponents();
//   }));

//   beforeEach(() => {
//     fixture = TestBed.createComponent(PatientRelationsGeneralComponent);
//     component = fixture.componentInstance;
//     patientRelationsService = TestBed.get(RiskEventService);
//     component.theModel = {};
//     component.theForm = formBuilder.group({
//       OID: ['', Validators.required],
//       PatientOID: ['', Validators.required],
//       EncounterOID: ['', Validators.required],
//       Facility: '', // Required, but always set to read only, so validation is not necessary.
//       /*Facility: ['', [Validators.required,customValidators.dictionaryRequiredValidator()]], ---- WILL BE NECESSARY FOR NON PATIENT*/
//       DateReceived: [
//         '',
//         [
//           Validators.required,
//           customValidators.noFutureDateValidator(),
//           customValidators.notBeforeOtherDateValidator('DateOfEvent'),
//           customValidators.dateSyntaxValidator(),
//         ],
//       ],
//       DateOfEvent: [
//         '',
//         [Validators.required, customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator()],
//       ],
//       EventNo: [
//         '',
//         { validators: [Validators.required, customValidators.noInvalidCacheCharacters()], updateOn: 'blur' },
//       ],
//       FollowUpDate: ['', [Validators.required, customValidators.dateSyntaxValidator()]],
//       // event number needs an async validator but it isn't working with the overall form validation:
//       //  [customValidators.eventNumberDuplicate(this.patientRelationsService)]]
//       // May need to make this run on form field changed, and on the subscription set a local variable that can be checked synchronously.
//       Loc: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
//       Types: formBuilder.array([
//         formBuilder.group({
//           Type: { OID: 0, Code: '', Name: '' },
//           Quantity: '',
//         }),
//       ]),
//       EnteredBy: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
//       PatientRelationsParameters: [formBuilder.array([]), customValidators.noDuplicateValidator('Parameter')], // Validator requires the dict key field. (Name of Dict object)
//       InfoSource: [''],
//       Time: ['', customValidators.validateTime()],
//       Shift: ['', customValidators.noInvalidCacheCharacters()],
//       Significance: null,
//       Room: ['', customValidators.noInvalidCacheCharacters()],
//       PhysNotified: '',
//       // booleans are returned as Y / N so we need a true false representation of this.
//       physiciannotified: null,
//       NotifiedPhysician: { OID: 0, Code: '', Name: '' },
//       Status: null,
//       // is this needed still?
//       statusObject: null,
//       DateClosed: [
//         '',
//         [customValidators.notBeforeOtherDateValidator('DateOfEvent'), customValidators.dateSyntaxValidator()],
//       ],
//       Employees: [formBuilder.array([]), customValidators.noDuplicateValidator('Employee')], // Validator requires the dict key field. (Name of Dict object)
//       Departments: [formBuilder.array([]), customValidators.noDuplicateValidator('AttrDepartment')], // Validator requires the dict key field. (Name of Dict object)
//       AttributionPhysicians: [formBuilder.array([]), customValidators.noDuplicateValidator('AttributionPhysician')], // Validator requires the dict key field. (Name of Dict object)
//       Comment: ['', customValidators.noInvalidCacheCharacters()],
//       Outcome: [formBuilder.array([]), customValidators.noDuplicateValidator('Outcome')], // Validator requires the dict key field. (Name of Dict object)
//       Treatment: ['', customValidators.noInvalidCacheCharacters()],
//       Interviews: formBuilder.array([
//         formBuilder.group({
//           DateOfInterview: '',
//           InterviewNotes: '',
//           LocationOfInterview: { OID: 0, Code: '', Name: '' },
//           PersonInterviewed: '',
//           TimeOfInterview: '',
//         }),
//       ]),
//       Referrals: formBuilder.array([
//         formBuilder.group({
//           Comments: ['', customValidators.noInvalidCacheCharacters()],
//           DateReferred: ['', [customValidators.dateSyntaxValidator()]],
//           DateResponseExpected: ['', [customValidators.dateSyntaxValidator()]],
//           DateResponseReceived: ['', [customValidators.dateSyntaxValidator()]],
//           Disposition: { OID: 0, Code: '', Name: '' },
//           Person: ['', customValidators.noInvalidCacheCharacters()],
//           Reason: ['', customValidators.noInvalidCacheCharacters()],
//           RefToDepartment: { OID: 0, Code: '', Name: '' },
//           RefFromDepartment: { OID: 0, Code: '', Name: '' },
//           RefFromEmployee: { OID: 0, Code: '', Name: '' },
//           RefToEmployee: { OID: 0, Code: '', Name: '' },
//           // Actions: [formBuilder.array([{Action: {OID: 0, Code: '', Name: ''}}]), customValidators.noDuplicateValidator('Action')],
//           Actions: [formBuilder.array([]), customValidators.noDuplicateValidator('Action')],
//           Files: formBuilder.array([{ File: { OID: 0, Code: '', Name: '' } }]),
//         }),
//       ]),
//       Abstract: ['', customValidators.noInvalidCacheCharacters()],
//       NonPTName: ['', Validators.required],
//       NonPTID: ['', Validators.required],
//       NonPTDOB: null,
//       CurrentAge: null,
//       NonPTAge: null,
//       NonPTOccupation: null,
//       NonPTSex: null,
//       NonPTAddress1: null,
//       NonPTAddress2: null,
//       NonPTCity: null,
//       NonPTState: null,
//       NonPTZIP: null,
//       NonPTHomePhone: null,
//       NonPTWorkPhone: null,
//       NonPTCellPhone: null,
//       OriginalSource: '',
//       LastUpdate: '',
//       Reviewer: { OID: 0, Code: '', Name: '' },
//       RiskMgmt: '',
//       // boolean values are represented as Y / N so we need a true / false variable to track.
//       riskmanagement: null,
//       UpdateBy: { OID: 0, Code: '', Name: '' },
//       Files: formBuilder.array([{ File: { OID: 0, Code: '', Name: '' } }]),
//       Extended: { OID: 0, Code: '', Name: '' },
//       Physicians: formBuilder.array([{ Physician: { OID: 0, Code: '', Name: '' } }]),
//       OriginallyReportedData: formBuilder.array([{ OriginallyReportedData: '' }]),
//     });

//     fixture.detectChanges();
//   });
// });
