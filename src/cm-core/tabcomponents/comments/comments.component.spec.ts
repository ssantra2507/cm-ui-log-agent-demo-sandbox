import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';
import { CommentsComponent } from './comments.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';

xdescribe('CommentsComponent', () => {
  let component: CommentsComponent;
  let fixture: ComponentFixture<CommentsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [CommentsComponent, CommentComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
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
        CMValidators,
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiCoreService,
        ApiAuthService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CommentsComponent);
    component = fixture.componentInstance;
    component.theForm = formBuilder.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      Facility: [''],
      facilityName: '',
      DateReceived: ['', Validators.required],
      DateOfEvent: ['', Validators.required],
      EventNo: ['', Validators.required],
      eventnumber: ['', Validators.required],
      Location: ['', Validators.required],
      locationName: '',
      Type: ['', Validators.required],
      eventtypeName: '',
      EnteredBy: ['', Validators.required],
      enteredbyName: '',
      eventparameters: new UntypedFormArray([]),
      InfoSource: ['', Validators.required],
      infosourceName: '',
      Time: '',
      Shift: '',
      Significance: null,
      significanceName: '',
      Room: '',
      Quantity: '',
      PhysNotified: false,
      physiciannotified: false,
      NotifiedPhysician: null,
      notifiedphysicianName: '',
      Status: null,
      statusName: '',
      statusObject: null,
      Liability: false,
      potentialliability: false,
      DateClosed: '',
      witnessPhysician: '',
      witnessEmployee: '',
      witnessOther: '',
      outcome: '',
      outcomesTreatment: '',
      outcomesComment: '',
      Comment: '',
      Abstract: '',
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
