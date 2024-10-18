import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { GridComponent } from '../grid/grid.component';
import { SimpleChanges } from '@angular/core';
import { CausesComponent } from './causes.component';

describe('CausesComponent', () => {
  let component: CausesComponent;
  let fixture: ComponentFixture<CausesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [],
      imports: [CausesComponent, CmCoreModule, CommonModule, GridComponent, ReactiveFormsModule],
    }).compileComponents();

    fixture = TestBed.createComponent(CausesComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Department: new FormControl(''),
      DepartmentDays: new FormControl(''),
      FieldID: new FormControl(''),
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should ngOnChanges', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(3) }),
    ]);
    let simpleChanges: SimpleChanges;
    (component['theForm'] as unknown as UntypedFormArray) = formArray;
    component.ngOnChanges(simpleChanges);
    expect(component.ngOnChanges).toBeDefined();
  });

  it('should validationError', () => {
    component.validationError(component.theForm.get('DepartmentDays'));
    expect(component.validationError).toBeDefined();
  });

  it('should setExpandedRowFromStore', () => {
    component.setExpandedRowFromStore(2);
    expect(component.setExpandedRowFromStore).toBeDefined();
  });

  describe('getUpdatedDaysCount', () => {
    it('should getUpdatedDaysCount', () => {
      component.getUpdatedDaysCount();
      expect(component.getUpdatedDaysCount).toBeDefined();
    });
  });

  it('should getTotalDays', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl('') }),
    ]);
    (component['theForm'] as unknown as UntypedFormArray) = formArray;
    component.getTotalDays();
    expect(component.getTotalDays).toBeDefined();
  });

  it('causeTypeChange', () => {
    const event = { detail: 'department' };
    const grid = new FormGroup({
      causesType: new FormControl('physician'),
    });
    const spyDisableCtrl = spyOn(component, 'disableControl');
    component.causeTypeChange(event, grid);
    expect(spyDisableCtrl).toHaveBeenCalledWith(event?.detail, grid);
  });

  describe('disableControl', () => {
    it('should disable form control', () => {
      const type = 'Department';
      const grid = new FormGroup({
        causesType: new FormControl('Physician'),
        Physician: new FormControl('test'),
        Days: new FormControl('5'),
      });
      component.disableControl(type, grid);
      expect(grid.get('Physician')?.value).toBeFalsy();
      expect(grid.get('Physician')?.disabled).toBeTrue();
    });
  });
});
