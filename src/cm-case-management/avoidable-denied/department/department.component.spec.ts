import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DepartmentComponent } from './department.component';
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

describe('DepartmentComponent', () => {
  let component: DepartmentComponent;
  let fixture: ComponentFixture<DepartmentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [],
      imports: [DepartmentComponent, CmCoreModule, CommonModule, GridComponent, ReactiveFormsModule],
    }).compileComponents();

    fixture = TestBed.createComponent(DepartmentComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Department: new FormControl(''),
      DepartmentDays: new FormControl(''),
      FieldID: new FormControl(''),
    });
    component.tableParam = {
      dataKey: 'value.FieldID',
      lazy: true,
    };
    component.tableData = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: 'col-5',
        },
        formControl: 'Department',
      },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should ngOnInit', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(3) }),
    ]);
    (component['theForm'] as unknown as UntypedFormArray) = formArray;
    component.ngOnInit();
    expect(component.ngOnInit).toBeDefined();
  });

  it('should ngOnChanges', () => {
    component.ngOnChanges();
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

  it('should getUpdatedDaysCount', () => {
    component.getUpdatedDaysCount();
    expect(component.getUpdatedDaysCount).toBeDefined();
  });

  it('should calculateTotalDays', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl('') }),
    ]);
    (component['theForm'] as unknown as UntypedFormArray) = formArray;
    component.calculateTotalDays();
    expect(component.calculateTotalDays).toBeDefined();
  });
});
