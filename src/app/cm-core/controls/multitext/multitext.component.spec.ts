import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlContainer, FormGroupDirective, ReactiveFormsModule, FormControlDirective } from '@angular/forms';
import { MultitextComponent } from './multitext.component';
import { TestHarness } from 'src/app/cm-core/classes/testharness';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('MultitextComponent', () => {
  let component: MultitextComponent;
  let fixture: ComponentFixture<MultitextComponent>;
  const th = new TestHarness();
  const riskEventModel = th.getSampleRiskEvent();
  // eslint-disable-next-line prefer-const
  let formGroupDirective: FormControlDirective;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MultitextComponent],
      imports: [ReactiveFormsModule],
      providers: [FormGroupDirective, { provide: ControlContainer, useValue: formGroupDirective }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MultitextComponent);
    component = fixture.componentInstance;

    // Originally coded for Risk Event Risk Parameters so using it for the unit test on creation.
    component.fgName = 'OtherWitnesses';
    component.templateItem = { OtherWitness: '' };
    component.parentArray = riskEventModel.OtherWitnesses;
    component.controlForm.form = th.getRiskEventFormStructure();

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /* General Component Tests */
  it('disabled', () => {
    component.disabled = true;
    expect(component.disabled).toBeTruthy();
    component.disabled = false;
    expect(component.disabled).toBeFalsy();
  });

  it('cmclass', () => {
    component.cmclass = 'timetest';
    expect(component.cmclass).toEqual('timetest');
  });
});
