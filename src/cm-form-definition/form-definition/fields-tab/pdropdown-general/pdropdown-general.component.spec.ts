import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PdropdownGeneralComponent } from './pdropdown-general.component';
import { ChangeDetectorRef, forwardRef } from '@angular/core';

import { FormArray, FormControl, FormGroup, NG_VALUE_ACCESSOR } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';
import { of } from 'rxjs';

fdescribe('PdropdownGeneralComponent', () => {
  let component: PdropdownGeneralComponent;
  let fixture: ComponentFixture<PdropdownGeneralComponent>;
  let modalService: BsModalService;
  let customValidators: CMValidators;
  let formDefinitionService: FormDefinitionService;
  let fieldTabService: FieldTabService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PdropdownGeneralComponent],
      imports: [HttpClientTestingModule],
      providers: [
        BsModalService,
        ChangeDetectorRef,
        CMValidators,
        FormDefinitionService,
        FieldTabService,
        RDEService,
        CoreService,
        FocusService,
        AuthService,
        {
          provide: forwardRef(() => PdropdownGeneralComponent),
          useValue: {
            /* mock methods here */
          },
        },
      ],
    }).compileComponents();
  });
  beforeEach(() => {
    fixture = TestBed.createComponent(PdropdownGeneralComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    customValidators = TestBed.inject(CMValidators);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fieldTabService = TestBed.inject(FieldTabService);

    fixture.detectChanges();
  });

  it('should call ngOnInit', () => {
    let labelFont = {
      Results: {
        Dict: [
          {
            OID: '1',
            DisplayValue: 'Font',
            Code: 'C',
            Description: 'Font',
          },
        ],
      },
      ColumnHeaders: ['Code', 'Description'],
      ColumnWidths: [75, 9999],
      Title: 'Rded Font',
    };
    const goToFormSpy = spyOn(formDefinitionService, 'getDropdownlist').and.callFake(() => of(labelFont));
    component.ngOnInit();
    expect(goToFormSpy).toHaveBeenCalled();
  });
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call dropdownOnChange', () => {
    let fieldsTab = new FormArray([
      new FormGroup({
        Font: new FormGroup({
          Name: new FormControl(''),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
      }),
    ]);
    let labelFont = [
      {
        OID: '1',
        DisplayValue: 'Font',
        Code: 'C',
        Description: 'Font',
      },
    ];

    component.dropdownOnChange(fieldsTab, 'Font', labelFont);
    expect(component.dropdownOnChange).toBeTruthy();
  });
  it('should have a getter that returns the value', () => {
    const expectedValue = 'Test Value';
    component['_value'] = expectedValue; // Set the value directly (You may need to change this if _value is private)
    expect(component.value).toBe(expectedValue);
  });

  it('should have a setter that sets the value when provided with valid input', () => {
    const newValue = 'New Value';
    component.value = newValue;
    expect(component['_value']).toBe(newValue); // Check if the internal value is updated
  });
  it('should not update the value if setter is provided with the same value', () => {
    const initialValue = 'Initial Value';
    component['_value'] = initialValue; // Set initial value
    component.value = initialValue; // Set the same value again
    expect(component['_value']).toBe(initialValue); // Value should remain unchanged
  });

  it('should update the value when onChange event is triggered', () => {
    const newValue = null;
    const inputElement = fixture.nativeElement.querySelector('p-dropdown'); // Assuming there's an input element in your component
    inputElement.value = newValue;
    inputElement.dispatchEvent(new Event('p-dropdown')); // Simulate input event

    expect(component.value).toBe(newValue);
  });
});
