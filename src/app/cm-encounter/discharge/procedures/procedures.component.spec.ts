import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { DischargeProceduresComponent } from './procedures.component';
import { UntypedFormBuilder, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { DictionaryLocalComponent } from 'src/app/cm-core/controls/dictionarylocal/dictionarylocal.component';
import { DateComponent } from 'src/app/cm-core/controls/date/date.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EncounterModel } from '../../classes/encounter-model';

// describe('DischargeProceduresComponent', () => {
//   let component: DischargeProceduresComponent;
//   let fixture: ComponentFixture<DischargeProceduresComponent>;
//   const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
//   const customValidators = new CMValidators();

//   beforeEach(async(() => {
//     TestBed.configureTestingModule({
//       declarations: [
//         DischargeProceduresComponent,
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
//       providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }, BsModalService, DatePipe],
//     }).compileComponents();
//   }));

//   beforeEach(() => {
//     fixture = TestBed.createComponent(DischargeProceduresComponent);
//     const customValidators = new CMValidators();
//     component = fixture.componentInstance;
//     component.theModel = new EncounterModel();
//     component.theForm = formBuilder.group({
//       Procedures: formBuilder.array([
//         formBuilder.group({
//           Procedure: [{ OID: 0, Code: '', Name: '' }, customValidators.conditionallyRequired()],
//           ProcedureProvider: { OID: 0, Code: '', Name: '' },
//           DateOfProcedure: ['', customValidators.dateSyntaxValidator()],
//           Anesthesiologist: { OID: 0, Code: '', Name: '' },
//           AnesthesiaType: { OID: 0, Code: '', Name: '' },
//           AnesthesiaRisk: { OID: 0, Code: '', Name: '' },
//           SurgicalClass: { OID: 0, Code: '', Name: '' },
//           SourceOfProcedure: '',
//           CPTModifierDetails: formBuilder.array([
//             formBuilder.group({
//               CPTModifier: [{ OID: 0, Code: '', Name: '' }, customValidators.noDuplicateValidator('CPTModifier')],
//             }),
//           ]),
//         }),
//       ]),
//       Consultants: formBuilder.array([
//         formBuilder.group({
//           Consultant: { OID: 0, Code: '', Name: '' },
//         }),
//       ]),
//     });
//   });
// });
