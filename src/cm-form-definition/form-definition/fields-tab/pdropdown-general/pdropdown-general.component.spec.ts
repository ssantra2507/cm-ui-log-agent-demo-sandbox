import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PdropdownGeneralComponent } from './pdropdown-general.component';
import { ChangeDetectorRef } from '@angular/core';
import { FormGroup, FormArray, FormControl } from '@angular/forms';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

import { Idle, IdleExpiry } from '@ng-idle/core';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
describe('PdropdownGeneralComponent', () => {
  let component: PdropdownGeneralComponent;
  let fixture: ComponentFixture<PdropdownGeneralComponent>;
  let modalService: BsModalService;
  let customValidators: CMValidators;
  let formDefinitionService: FormDefinitionService;
  let fieldTabService: FieldTabService;
  let RdeService: RDEService;
  class MockExpiry extends IdleExpiry {
    public lastDate: Date;
    public mockNow: Date;

    last(value?: Date): Date {
      if (value !== void 0) {
        this.lastDate = value;
      }

      return this.lastDate;
    }

    now(): Date {
      return this.mockNow || new Date();
    }
  }
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PdropdownGeneralComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), RouterTestingModule],
      providers: [
        BsModalService,
        ChangeDetectorRef,

        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },

        { provide: FormDefinitionService, useValue: { getDropdownlist: () => of({ Results: { Dict: [] } }) } },
        { provide: FieldTabService, useValue: { setDropdownList: () => [] } },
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
    let lbldictonaryValue = {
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
    const goToFormSpy = spyOn(formDefinitionService, 'getDropdownlist').and.callFake(() => of(lbldictonaryValue));
    component.ngOnInit();
    expect(goToFormSpy).toHaveBeenCalled();
    expect(component.lblSelect as unknown[]).toEqual([{ OID: '', DisplayValue: '', Code: '', Description: '' }, ...lbldictonaryValue.Results.Dict]);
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

  it('should patch the matched dropdown entry onto the control', () => {
    const grid = new FormGroup({
      Font: new FormGroup({ Name: new FormControl('Font'), OID: new FormControl(''), Code: new FormControl('') }),
    });
    const labelFont = [{ OID: '1', DisplayValue: 'Font', Code: 'C', Description: 'Font' }];
    const setSpy = spyOn(fieldTabService, 'setDropdownList').and.returnValue(labelFont as unknown as ReturnType<FieldTabService['setDropdownList']>);

    component.dropdownOnChange(grid, 'Font', labelFont);

    expect(setSpy).toHaveBeenCalledWith('Font', labelFont);
    expect(grid.get('Font').value).toEqual({ Name: 'Font', OID: '1', Code: 'C' });
  });

  it('should unsubscribe on destroy', () => {
    const unsubSpy = spyOn(component['subSink'], 'unsubscribe');
    component.ngOnDestroy();
    expect(unsubSpy).toHaveBeenCalled();
  });
});
