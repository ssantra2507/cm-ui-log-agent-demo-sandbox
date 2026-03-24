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
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { CMValidators } from '../../classes/validators';
import { DateComponent } from '../../controls/date/date.component';
import { DictionaryLocalComponent } from '../../controls/dictionarylocal/dictionarylocal.component';
import { TextComponent } from '../../controls/text/text.component';
import { TimeComponent } from '../../controls/time/time.component';
import { InterviewsComponent } from './interviews.component';

// TODO: Fix these tests. Currently there is an issue.
// ExpressionChangedAfterItHasBeenCheckedError: Expression has changed after it was checked. Previous value: 'undefined'.
xdescribe('InterviewsComponent', () => {
  let component: InterviewsComponent;
  let fixture: ComponentFixture<InterviewsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [
        InterviewsComponent,
        DateComponent,
        TextComponent,
        DictionaryLocalComponent,
        TimeComponent,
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
        ApiHelpService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(InterviewsComponent);
    component = fixture.componentInstance;
    component.theModel = {};

    const interview = formBuilder.group({
      DateOfInterview: ['', [customValidators.dateSyntaxValidator()]],
      TimeOfInterview: [''],
      PersonInterviewed: ['', [customValidators.noInvalidCacheCharacters()]],
      LocationOfInterview: { OID: 0, Name: '', Code: '' },
      InterviewNotes: ['', [customValidators.noInvalidCacheCharacters()]],
      Files: [{ File: { OID: 0, Name: '', Code: '' } }],
    });

    component.theForm = formBuilder.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      EncounterOID: ['', Validators.required],
      Facility: [''],
      Interviews: new UntypedFormArray([interview]),
    });
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle the interviews tab button to false when true', () => {
    //Arrange
    component.isInterviewsTabBtnClicked = true;

    //Act
    component.toggleViewMoreLessButton();

    //Assert
    expect(component.isInterviewsTabBtnClicked).toBeFalsy();
  });

  it('should toggle the interviews tab button to true when false', () => {
    //Arrange
    component.isInterviewsTabBtnClicked = false;

    //Act
    component.toggleViewMoreLessButton();

    //Assert
    expect(component.isInterviewsTabBtnClicked).toBeTruthy();
  });

  it('should toggle the interviews tab dependent field to false when true', () => {
    //Arrange
    component.isInterviewsDependentFieldExpanded = true;

    //Act
    component.toggleExpandCollapseBtn();

    //Assert
    expect(component.isInterviewsDependentFieldExpanded).toBeFalsy();
  });

  it('should toggle the interviews tab dependent field to true when false', () => {
    //Arrange
    component.isInterviewsDependentFieldExpanded = false;

    //Act
    component.toggleExpandCollapseBtn();

    //Assert
    expect(component.isInterviewsDependentFieldExpanded).toBeTruthy();
  });
});
