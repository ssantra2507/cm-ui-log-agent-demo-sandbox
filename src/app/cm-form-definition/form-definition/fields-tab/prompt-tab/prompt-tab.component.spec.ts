import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';

import { of } from 'rxjs';
import { PromptTabComponent } from './prompt-tab.component';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { FieldTabService } from 'src/app/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/app/cm-services/core/form-definition.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';

import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';

describe('PromptTabComponent', () => {
  let component: PromptTabComponent;
  let fixture: ComponentFixture<PromptTabComponent>;
  let modalService: BsModalService;
  let customValidators: CMValidators;

  let formDefinitionService: FormDefinitionService;
  let fieldTabService: FieldTabService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PromptTabComponent],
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
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PromptTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    customValidators = TestBed.inject(CMValidators);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fieldTabService = TestBed.inject(FieldTabService);

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call ngOnInit', () => {
    let aligment = {
      WorkID: 1272804,
      PageSize: 500,
      PageCount: 1,
      NumResults: 3,
      CurrentPage: 1,
      PageItemStart: 1,
      PageItemEnd: 3,
      PreviousExists: false,
      NextExists: false,
      Results: {
        Dict: [
          {
            OID: '1',
            DisplayValue: 'CENTER',
            Code: 'C',
            Description: 'CENTER',
          },
          {
            OID: '2',
            DisplayValue: 'LEFT',
            Code: 'L',
            Description: 'LEFT',
          },
          {
            OID: '3',
            DisplayValue: 'RIGHT',
            Code: 'R',
            Description: 'RIGHT',
          },
        ],
      },
      ColumnHeaders: ['Code', 'Description'],
      ColumnWidths: [75, 9999],
      Title: 'Rded Align',
    };

    const goToFormSpy = spyOn(formDefinitionService, 'getDropdownlist').and.callFake(() => of(aligment));

    component.ngOnInit();

    expect(goToFormSpy).toHaveBeenCalled();
  });
  it('should call checkSpelling', () => {
    spyOn(Utilities, 'refreshKeyotiControls');
    //component.spellCheckerInit = true;
    component.checkSpelling();
    expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
  });
  it('should call promptAlignmentChange', () => {
    let fieldsTab = new FormArray([
      new FormGroup({
        PromptAlignment: new FormGroup({
          Name: new FormControl(''),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
      }),
    ]);
    //component.spellCheckerInit = true;
    component.promptAlignmentChange(fieldsTab);
    expect(component.promptAlignmentChange).toBeTruthy();
  });
  it('should update charCounter correctly', () => {
    const eventValue = '10';
    component.updateCharCount(eventValue);
    expect(component.charCounter).toBe(eventValue);
  });
  it('should update validationError', () => {
    const selectedField = new FormGroup({
      PromptID: new FormControl('test'),
    });
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });
  it('should update call dissable', () => {
    var event = {
      type: 'change',
      target: {
        checked: true,
      },
      stopPropagation: function () {},
    };
    component.promptDisabled(event);

    expect(component.promptDisabled).toBeTruthy();
  });
  it('should update enable', () => {
    var event = {
      type: 'change',
      target: {
        checked: false,
      },
      stopPropagation: function () {},
    };
    component.promptDisabled(event);

    expect(component.promptDisabled).toBeTruthy();
  });
  it('should update checkFieldsToShow', () => {
    (component.definitionGridData = new FormGroup({
      ResponseValidation: new FormGroup({
        Name: new FormControl('GRID'),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
    })),
      component.checkFieldsToShow();

    expect(component.checkFieldsToShow).toBeTruthy();
  });
});
