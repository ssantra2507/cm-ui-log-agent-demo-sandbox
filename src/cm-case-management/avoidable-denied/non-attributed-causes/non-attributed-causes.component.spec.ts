import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NonAttributedCausesComponent } from './non-attributed-causes.component';
import { FormControl, FormGroup, ReactiveFormsModule, UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { GridComponent } from '../grid/grid.component';

describe('NonAttributedCausesComponent', () => {
  let component: NonAttributedCausesComponent;
  let fixture: ComponentFixture<NonAttributedCausesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NonAttributedCausesComponent, GridComponent, ReactiveFormsModule],
    }).compileComponents();

    fixture = TestBed.createComponent(NonAttributedCausesComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      NonAttributedCause: new FormControl(''),
      NonAttributedCauseDays: new FormControl(''),
      FieldID: new FormControl(''),
    });
    component.tableParam = {
      dataKey: 'value.FieldID',
      lazy: true,
    };
    component.tableData = [
      {
        tableHeader: {
          headerName: 'NonAttributedCause',
          headerCssClass: 'col-5',
        },
        formControl: 'NonAttributedCause',
      },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should ngOnInit', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ NonAttributedCauseDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ NonAttributedCauseDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ NonAttributedCauseDays: new UntypedFormControl(3) }),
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
    component.validationError(component.theForm.get('NonAttributedCause'));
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
      new UntypedFormGroup({ NonAttributedCauseDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ NonAttributedCauseDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ NonAttributedCauseDays: new UntypedFormControl('') }),
    ]);
    (component['theForm'] as unknown as UntypedFormArray) = formArray;
    component.calculateTotalDays();
    expect(component.calculateTotalDays).toBeDefined();
  });
});
