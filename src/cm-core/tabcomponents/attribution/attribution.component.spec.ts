import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AttributionComponent } from './attribution.component';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('AttributionComponent', () => {
  let component: AttributionComponent;
  let fixture: ComponentFixture<AttributionComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [AttributionComponent],
      imports: [ReactiveFormsModule, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(AttributionComponent);
    component = fixture.componentInstance;
    component.theModel = {} as any;
    component.theForm = formBuilder.group({
      Departments: new UntypedFormArray([]),
      Employees: new UntypedFormArray([]),
      AttributionPhysicians: new UntypedFormArray([]),
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have default departmentTemplate', () => {
    expect(component.departmentTemplate).toEqual({ AttrDepartment: [''], AttrDepartmentName: '' });
  });

  it('should have default employeeTemplate', () => {
    expect(component.employeeTemplate).toEqual({ Employee: [''], EmployeeName: '' });
  });

  it('should have default physicianTemplate', () => {
    expect(component.physicianTemplate).toEqual({ AttributionPhysician: [''], AttributionPhysicianName: '' });
  });

  it('should have default departmentTemplatePR', () => {
    expect(component.departmentTemplatePR).toEqual({ Departments: [''], DepartmentsName: '' });
  });

  it('should have default employeeTemplatePR', () => {
    expect(component.employeeTemplatePR).toEqual({ Employees: [''], EmployeesName: '' });
  });

  it('should have default physicianTemplatePR', () => {
    expect(component.physicianTemplatePR).toEqual({ Physician: [''], PhysicianName: '' });
  });

  // Member Relations uses its own field names (AttDepartment/AttAgency/AttProvider) and cannot reuse either the
  // Risk Management or Patient Relations templates above - these three assert that shape explicitly, since line
  // coverage on the field initializers alone (they run on every instantiation) doesn't confirm their values.
  it('should have default departmentTemplateMR', () => {
    expect(component.departmentTemplateMR).toEqual({ AttDepartment: [''], AttDepartmentName: '' });
  });

  it('should have default agencyTemplateMR', () => {
    expect(component.agencyTemplateMR).toEqual({ AttAgency: [''], AttAgencyName: '' });
  });

  it('should have default providerTemplateMR', () => {
    expect(component.providerTemplateMR).toEqual({ AttProvider: [''], AttProviderName: '' });
  });

  it('should have dictionaryDropdownLeftAlignment from Utilities', () => {
    expect(component.dictionaryDropdownLeftAlignment).toBe(Utilities.dictionaryDropdownLeftAlignment);
  });

  it('should accept theForm input', () => {
    const newForm = formBuilder.group({ test: '' });
    component.theForm = newForm;
    expect(component.theForm).toBe(newForm);
  });

  it('should accept theModel input', () => {
    const model = { someField: 'value' } as any;
    component.theModel = model;
    expect(component.theModel).toBe(model);
  });

  it('should accept submittedInvalid input', () => {
    component.submittedInvalid = true;
    expect(component.submittedInvalid).toBeTrue();
  });

  it('should accept isInquiry input', () => {
    component.isInquiry = true;
    expect(component.isInquiry).toBeTrue();
  });

  it('should accept disableAttributionForm input', () => {
    component.disableAttributionForm = true;
    expect(component.disableAttributionForm).toBeTrue();
  });

  it('should accept formMode input', () => {
    component.formMode = 'RiskManagement';
    expect(component.formMode).toBe('RiskManagement');
  });
});
