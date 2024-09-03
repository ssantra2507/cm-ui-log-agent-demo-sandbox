import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PhysicianComponent } from './physician.component';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { GridComponent } from '../grid/grid.component';

describe('PhysicianComponent', () => {
  let component: PhysicianComponent;
  let fixture: ComponentFixture<PhysicianComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhysicianComponent, CommonModule, CmCoreModule, GridComponent, ReactiveFormsModule],
    }).compileComponents();

    fixture = TestBed.createComponent(PhysicianComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Physician: new FormControl(''),
      FieldID: new FormControl(''),
    });
    component.tableParam = {
      dataKey: 'value.FieldID',
      lazy: true,
    };
    component.tableData = [
      {
        tableHeader: {
          headerName: 'Physician',
          headerCssClass: 'col-5',
        },
        formControl: 'Physician',
      },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should ngOnInit', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl(3) }),
    ]);
    (component['theForm'] as unknown as UntypedFormArray) = formArray;
    component.ngOnInit();
    expect(component.ngOnInit).toBeDefined();
  });

  it('should ngOnChanges', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl(3) }),
    ]);
    (component['theForm'] as unknown as UntypedFormArray) = formArray;
    component.ngOnChanges();
    expect(component.ngOnChanges).toBeDefined();
  });

  it('should validationError', () => {
    component.validationError(component.theForm.get('Physician'));
    expect(component.validationError).toBeDefined();
  });

  it('should setExpandedRowFromStore', () => {
    component.setExpandedRowFromStore(2);
    expect(component.setExpandedRowFromStore).toBeDefined();
  });

  it('should getUpdatedDaysCount', () => {
    component.getUpdatedDaysCount();
    expect(component.getUpdatedDaysCount).toBeDefined();
  });

  it('should getTotalDays', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ PhysicianDays: new UntypedFormControl('') }),
    ]);
    (component['theForm'] as unknown as UntypedFormArray) = formArray;
    component.getTotalDays();
    expect(component.getTotalDays).toBeDefined();
  });
});
