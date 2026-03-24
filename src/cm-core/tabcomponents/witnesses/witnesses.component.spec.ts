import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { WitnessesComponent } from './witnesses.component';

describe('WitnessesComponent', () => {
  let component: WitnessesComponent;
  let fixture: ComponentFixture<WitnessesComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [WitnessesComponent],
      imports: [ReactiveFormsModule, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(WitnessesComponent);
    component = fixture.componentInstance;
    component.theModel = {};
    component.theForm = formBuilder.group({
      facility: '',
      datereceived: ['', Validators.required],
      eventdate: ['', Validators.required],
      eventnumber: ['', Validators.required],
      location: ['', Validators.required],
      eventtype: ['', Validators.required],
      enteredby: ['', Validators.required],
      eventparameters: new UntypedFormArray([]),
      infosource: '',
      time: '',
      shift: '',
      significance: '',
      room: '',
      quantity: '',
      physiciannotified: '',
      notifiedphysician: '',
      status: '',
      potentialliability: '',
      dateclosed: '',
      witnessPhysician: '',
      witnessEmployee: '',
      witnessOther: '',
      outcome: '',
      outcomesTreatment: '',
      outcomesComment: '',
      PhysicianWitnesses: new UntypedFormArray([]),
      EmployeeWitnesses: new UntypedFormArray([]),
      OtherWitnesses: new UntypedFormArray([]),
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
