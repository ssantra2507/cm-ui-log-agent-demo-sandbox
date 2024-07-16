import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { DatePipe } from '@angular/common';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { DateComponent } from 'src/app/cm-core/controls/date/date.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { EncounterModel } from '../../classes/encounter-model';
import { DictionaryLocalComponent } from 'src/app/cm-core/controls/dictionarylocal/dictionarylocal.component';

import { ProceduresDrgsComponent } from './procedures-drgs.component';
import { DictionaryMultRComponent } from 'src/app/cm-core/controls/dictionarymultr/dictionarymultr.component';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Utilities } from 'src/app/cm-core/classes/utilities';

// describe('ProceduresDrgsComponent', () => {
//   let component: ProceduresDrgsComponent;
//   let fixture: ComponentFixture<ProceduresDrgsComponent>;
//   const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
//   const customValidators = new CMValidators();

//   beforeEach(async(() => {
//     TestBed.configureTestingModule({
//       declarations: [
//         ProceduresDrgsComponent,
//         DictionaryComponent,
//         DictionaryLocalComponent,
//         DateComponent,
//         TimeComponent,
//         TextComponent,
//         DictionaryMultRComponent,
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
//         TooltipModule.forRoot(),
//       ],
//       schemas: [NO_ERRORS_SCHEMA],
//       providers: [
//         { provide: UntypedFormBuilder, useValue: formBuilder },
//         BsModalService,
//         DatePipe,
//         ApiRegistrationService,
//         ApiPatientService,
//         ApiCoreService,
//         ApiAuthService,
//         ApiHelpService,
//         Utilities,
//       ],
//     }).compileComponents();
//   }));

//   beforeEach(() => {
//     fixture = TestBed.createComponent(ProceduresDrgsComponent);
//     component = fixture.componentInstance;
//     const customValidators = new CMValidators();
//     const emptyDictEntry = { OID: 0, Code: '', Name: '' };
//     component = fixture.componentInstance;
//     component.theModel = new EncounterModel();
//     component.theForm = formBuilder.group({
//       APC: formBuilder.array([
//         formBuilder.group({
//           APC: emptyDictEntry,
//           APCMinimumUnadjCoinsurance: '',
//           APCNationalUnadjCoinsurance: '',
//           APCPaymentRate: '',
//           APCRelativeWeight: '',
//           APCStatusIndicator: '',
//         }),
//       ]),
//       Charge: ['', customValidators.currency()],
//       DateOfFollowUp: ['', [customValidators.dateSyntaxValidator(), customValidators.noFutureDateValidator()]],
//       DRG: emptyDictEntry,
//       EndDate: '',
//       PrincipalPayer: emptyDictEntry,
//       StateDRG: emptyDictEntry,
//       Procedures: formBuilder.array([
//         formBuilder.group({
//           AnesthesiaRisk: emptyDictEntry,
//           AnesthesiaType: emptyDictEntry,
//           Anesthesiologist: emptyDictEntry,
//           DateOfProcedure: '',
//           Procedure: emptyDictEntry,
//           ProcedureProvider: emptyDictEntry,
//           ProcPrincipal: '',
//           SourceOfProcedure: '',
//           SurgeryLink: emptyDictEntry,
//           SurgicalClass: emptyDictEntry,
//           CPTModifierDetails: formBuilder.array([
//             {
//               CPTModifier: emptyDictEntry,
//             },
//           ]),
//         }),
//       ]),
//     });
//     fixture.detectChanges();
//   });
// });
