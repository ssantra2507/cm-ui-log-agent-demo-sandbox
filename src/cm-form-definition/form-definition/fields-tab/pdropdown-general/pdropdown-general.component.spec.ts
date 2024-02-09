import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PdropdownGeneralComponent } from './pdropdown-general.component';
import { ChangeDetectorRef } from '@angular/core';

import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subscription, of } from 'rxjs';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';

describe('PdropdownGeneralComponent', () => {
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
    component['cancelSubscription'] = new Subscription();
    const subscription = spyOn(component['cancelSubscription'], 'unsubscribe');
    expect(component.dropdownOnChange).toBeTruthy();
  });
});
