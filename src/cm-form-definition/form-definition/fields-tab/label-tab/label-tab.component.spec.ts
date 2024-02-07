import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LabelTabComponent } from './label-tab.component';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subscription, of } from 'rxjs';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';

describe('LabelTabComponent', () => {
  let component: LabelTabComponent;
  let fixture: ComponentFixture<LabelTabComponent>;
  let modalService: BsModalService;
  let customValidators: CMValidators;
  let formDefinitionService: FormDefinitionService;
  let fieldTabService: FieldTabService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [LabelTabComponent],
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
    fixture = TestBed.createComponent(LabelTabComponent);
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
    let labelFont = {
      Results: {
        Dict: [
          {
            OID: '1',
            DisplayValue: 'Font',
            Code: 'C',
            Description: 'Font',
          },
          {
            OID: '2',
            DisplayValue: 'FontStyle',
            Code: 'L',
            Description: 'FontStyle',
          },
          {
            OID: '3',
            DisplayValue: 'FontSize',
            Code: 'R',
            Description: 'FontSize',
          },
          {
            OID: '4',
            DisplayValue: 'LabelColor',
            Code: 'R',
            Description: 'LabelColor',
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

    component.dropdownOnChange(fieldsTab, 'Font', 'selectedDropdownVal');
    expect(component.dropdownOnChange).toBeTruthy();
  });
});
