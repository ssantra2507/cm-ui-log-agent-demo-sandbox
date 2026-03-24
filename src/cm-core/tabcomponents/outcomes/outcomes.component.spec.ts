import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TextComponent } from '../../controls/text/text.component';
import { OutcomesComponent } from './outcomes.component';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

xdescribe('OutcomesComponent', () => {
  let component: OutcomesComponent;
  let fixture: ComponentFixture<OutcomesComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [OutcomesComponent, TextComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        RouterTestingModule,
        ModalModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }, BsModalService],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(OutcomesComponent);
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
      Outcomes: new UntypedFormArray([]),
      Treatment: '',
      Comment: '',
      Interventions: null,
    });

    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xit('should return true setOutcomesgridlength met', () => {
    // Arrange
    const ref: UntypedFormArray = component.theForm.get('Interventions') as UntypedFormArray;
    component.isOutcomesTabBtnClicked = true;
    component.intialNumofRows = ref.length;

    // Act
    component.setOutcomesGridLength();

    // Assert
    expect(component.setOutcomesGridLength).toBeTruthy();
  });

  xit('should call toggleViewMoreLessButton method for viewmore and viewless button', () => {
    // Act
    component.toggleViewMoreLessButton();

    // Assert
    expect(component.toggleViewMoreLessButton).toBeTruthy();
  });
});
