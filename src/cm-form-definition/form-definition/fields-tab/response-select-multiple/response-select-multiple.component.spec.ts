import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormArray,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { ChangeDetectorRef, Component, EventEmitter, forwardRef, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';

import { ResponseSelectMultipleComponent } from './response-select-multiple.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { AuthService, CoreService, FocusService, NeonatalService, QMService, RDEService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { of, Subject, throwError } from 'rxjs';

describe('ResponseSelectMultipleComponent', () => {
  let component: ResponseSelectMultipleComponent;
  let fixture: ComponentFixture<ResponseSelectMultipleComponent>;
  let fieldTabService: FieldTabService;
  let formDefinitionService: FormDefinitionService;
  let modalService: BsModalService;

  class MockExpiry extends IdleExpiry {
    public lastDate: Date;
    public mockNow: Date;

    last(value?: Date): Date {
      if (value !== null) {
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
      declarations: [ResponseSelectMultipleComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), RouterTestingModule],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        FieldTabService,
        FormDefinitionService,
        ChangeDetectorRef,
        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        // LockingService (via FormDefinitionService -> AuthenticationService) injects QMService + NeonatalService.
        QMService,
        NeonatalService,
        RDEService,
        CoreService,
        FocusService,
        AuthService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResponseSelectMultipleComponent);
    component = fixture.componentInstance;
    fieldTabService = TestBed.inject(FieldTabService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    modalService = TestBed.inject(BsModalService);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should initialize with DictTermsToUse as "All"', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('All'),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({}),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({}),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({}),
          }),
        ]),
        MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      spyOn(fieldTabService.selectTerm, 'next');
      spyOn(component, 'procedureChanged');

      component.ngOnInit();

      expect(component.previousValue).toBe('All');
      expect(fieldTabService.selectTerm.next).toHaveBeenCalledWith(true);
      expect(component.procedureChanged).toHaveBeenCalled();
    });

    it('should initialize with DictTermsToUse as "Selected"', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({}),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({}),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({}),
          }),
        ]),
        MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      spyOn(fieldTabService.selectTerm, 'next');
      spyOn(component, 'procedureChanged');

      component.ngOnInit();

      expect(component.previousValue).toBe('Selected');
    });

    it('should initialize with DictTermsToUse as "BeginEnd"', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('BeginEnd'),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({}),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({}),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({}),
          }),
        ]),
        MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      spyOn(fieldTabService.selectTerm, 'next');
      spyOn(component, 'procedureChanged');

      component.ngOnInit();

      expect(component.previousValue).toBe('BeginEnd');
    });

    it('should set default values when MidicDictionary is empty', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl(''),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({}),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({}),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({}),
          }),
        ]),
        MidicDictionary: new FormControl(''),
        // The panel only ever opens on a dictionary-backed row, and the fill is now the service's
        // `applyDefaultDictionary`, which reads the row's response type before writing anything.
        ResponseValidation: new FormGroup({
          Name: new FormControl('SELECT MULTIPLE'),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
      });

      component.definitionGridData = mockFormGroup;
      spyOn(fieldTabService.selectTerm, 'next');
      spyOn(component, 'procedureChanged');

      component.ngOnInit();

      // `as unknown`: the control was built from `''`, so its inferred type is `string`.
      expect(mockFormGroup.get('MidicDictionary').value as unknown).toEqual({
        OID: 236,
        Name: 'FOCUS-SUBCRITERIA',
        Code: '',
      });
      expect(mockFormGroup.get('DictTermsToUse').value).toBe('All');
      expect(component.previousValue).toBe('All');
    });

    it('leaves a dictionary the row already has, and the term subset with it', () => {
      // Re-opening the panel must not re-run the default over the user's own pick — and a DataVision
      // dictionary (`OID: 0`, Bug 1765555) counts as the user's own pick.
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        SubCriteriaBeginWith: new FormArray([new FormGroup({ SubCriteriaBeginWith: new FormControl({}) })]),
        SubCriteriaEndWith: new FormArray([new FormGroup({ SubCriteriaEndWith: new FormControl({}) })]),
        SubCriteria: new FormArray([new FormGroup({ SubCriteria: new FormControl({ Name: 'Term' }) })]),
        MidicDictionary: new FormControl({ OID: 0, Name: 'ANTIBIOTICS', Code: '' }),
        ResponseValidation: new FormGroup({
          Name: new FormControl('SELECT MULTIPLE'),
          OID: new FormControl(''),
          Code: new FormControl(''),
        }),
      });

      component.definitionGridData = mockFormGroup;
      spyOn(fieldTabService.selectTerm, 'next');
      spyOn(component, 'procedureChanged');

      component.ngOnInit();

      expect(mockFormGroup.get('MidicDictionary').value?.Name).toBe('ANTIBIOTICS');
      expect(mockFormGroup.get('DictTermsToUse').value).toBe('Selected');
      expect(component.previousValue).toBe('Selected');
    });

    describe('Medical Records Definition (MRS) — no clearing per Terms mode', () => {
      beforeEach(() => {
        component.isMrs = true;
      });

      it('should NOT clear Subcriteria when DictTermsToUse is All', () => {
        const mockFormGroup = new FormGroup({
          DictTermsToUse: new FormControl('All'),
          SubCriteriaBeginWith: new FormArray([
            new FormGroup({
              SubCriteriaBeginWith: new FormControl({ Name: 'BeginTerm', OID: 1, Code: '' }),
            }),
          ]),
          SubCriteriaEndWith: new FormArray([
            new FormGroup({
              SubCriteriaEndWith: new FormControl({ Name: 'EndTerm', OID: 2, Code: '' }),
            }),
          ]),
          SubCriteria: new FormArray([
            new FormGroup({
              SubCriteria: new FormControl({ Name: 'SubTerm', OID: 3, Code: '' }),
            }),
          ]),
          MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
        });

        component.definitionGridData = mockFormGroup;
        spyOn(fieldTabService.selectTerm, 'next');
        spyOn(component, 'procedureChanged');

        component.ngOnInit();

        // Subcriteria arrays are NOT cleared
        expect(mockFormGroup.get('SubCriteriaBeginWith').value[0].SubCriteriaBeginWith.Name).toBe('BeginTerm');
        expect(mockFormGroup.get('SubCriteriaEndWith').value[0].SubCriteriaEndWith.Name).toBe('EndTerm');
        expect(mockFormGroup.get('SubCriteria').value[0].SubCriteria.Name).toBe('SubTerm');
      });

      it('should NOT clear BeginEnd arrays when DictTermsToUse is Selected', () => {
        const mockFormGroup = new FormGroup({
          DictTermsToUse: new FormControl('Selected'),
          SubCriteriaBeginWith: new FormArray([
            new FormGroup({
              SubCriteriaBeginWith: new FormControl({ Name: 'BeginTerm', OID: 1, Code: '' }),
            }),
          ]),
          SubCriteriaEndWith: new FormArray([
            new FormGroup({
              SubCriteriaEndWith: new FormControl({ Name: 'EndTerm', OID: 2, Code: '' }),
            }),
          ]),
          SubCriteria: new FormArray([
            new FormGroup({
              SubCriteria: new FormControl({ Name: 'SubTerm', OID: 3, Code: '' }),
            }),
          ]),
          MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
        });

        component.definitionGridData = mockFormGroup;
        spyOn(fieldTabService.selectTerm, 'next');
        spyOn(component, 'procedureChanged');

        component.ngOnInit();

        // BeginWith and EndWith arrays are NOT cleared
        expect(mockFormGroup.get('SubCriteriaBeginWith').value[0].SubCriteriaBeginWith.Name).toBe('BeginTerm');
        expect(mockFormGroup.get('SubCriteriaEndWith').value[0].SubCriteriaEndWith.Name).toBe('EndTerm');
      });
    });

    describe('non-MRS (FD) — unchanged clearing logic', () => {
      beforeEach(() => {
        component.isMrs = false;
      });

      it('should still clear Subcriteria arrays when DictTermsToUse is All', () => {
        const mockFormGroup = new FormGroup({
          DictTermsToUse: new FormControl('All'),
          SubCriteriaBeginWith: new FormArray([
            new FormGroup({
              SubCriteriaBeginWith: new FormControl({ Name: 'BeginTerm', OID: 1, Code: '' }),
            }),
          ]),
          SubCriteriaEndWith: new FormArray([
            new FormGroup({
              SubCriteriaEndWith: new FormControl({ Name: 'EndTerm', OID: 2, Code: '' }),
            }),
          ]),
          SubCriteria: new FormArray([
            new FormGroup({
              SubCriteria: new FormControl({ Name: 'SubTerm', OID: 3, Code: '' }),
            }),
          ]),
          MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
        });

        component.definitionGridData = mockFormGroup;
        spyOn(fieldTabService.selectTerm, 'next');
        spyOn(component, 'procedureChanged');

        component.ngOnInit();

        // Subcriteria arrays ARE cleared
        expect(mockFormGroup.get('SubCriteriaBeginWith').value[0].SubCriteriaBeginWith as unknown).toEqual({});
        expect(mockFormGroup.get('SubCriteriaEndWith').value[0].SubCriteriaEndWith as unknown).toEqual({});
        expect(mockFormGroup.get('SubCriteria').value[0].SubCriteria as unknown).toEqual({});
      });
    });
  });

  describe('selectTerms', () => {
    it('should keep the chosen dictionary when switching terms with no existing data', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('All'),
        DisplayOrder: new FormControl('1'),
        SubCriteriaBeginWith: new FormArray([new FormGroup({ SubCriteriaBeginWith: new FormControl({}) })]),
        SubCriteriaEndWith: new FormArray([new FormGroup({ SubCriteriaEndWith: new FormControl({}) })]),
        SubCriteria: new FormArray([new FormGroup({ SubCriteria: new FormControl({}) })]),
        MidicDictionary: new FormControl({ OID: 0, Name: 'ANTIBIOTICS', Code: '' }),
      });
      component.definitionGridData = mockFormGroup;
      component.previousValue = 'All';

      component.selectTerms({ target: { value: 'BeginEnd' } });

      expect(mockFormGroup.get('DictTermsToUse').value).toBe('BeginEnd');
      expect(mockFormGroup.get('MidicDictionary').value.Name).toBe('ANTIBIOTICS');
    });

    it('should update previousValue when no existing data', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('All'),
        DisplayOrder: new FormControl(''),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({}),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({}),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({}),
          }),
        ]),
        MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      component.previousValue = 'All';

      const event = { target: { value: 'Selected' } };
      component.selectTerms(event);

      expect(component.previousValue).toBe('Selected');
      expect(mockFormGroup.get('DisplayOrder').value).toBe('1');
    });

    it('should not update when selectedTerm equals previousValue', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('All'),
        DisplayOrder: new FormControl(''),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({}),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({}),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({}),
          }),
        ]),
        MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      component.previousValue = 'All';

      const event = { target: { value: 'All' } };
      const previousValueBefore = component.previousValue;
      component.selectTerms(event);

      expect(component.previousValue).toBe(previousValueBefore);
    });

    // The confirm modal fires when *any* of begin-with / end-with / sub-criteria already has a Name.
    [
      { only: 'SubCriteriaEndWith', end: { Name: 'End' }, sub: {} },
      { only: 'SubCriteria', end: {}, sub: { Name: 'Sub' } },
    ].forEach(({ only, end, sub }) => {
      it(`should show the confirm modal when only ${only} has existing data`, () => {
        component.definitionGridData = new FormGroup({
          DictTermsToUse: new FormControl('Selected'),
          DisplayOrder: new FormControl('2'),
          SubCriteriaBeginWith: new FormArray([new FormGroup({ SubCriteriaBeginWith: new FormControl({}) })]),
          SubCriteriaEndWith: new FormArray([new FormGroup({ SubCriteriaEndWith: new FormControl(end) })]),
          SubCriteria: new FormArray([new FormGroup({ SubCriteria: new FormControl(sub) })]),
        });
        component.previousValue = 'Selected';
        (modalService as any).onHide = new (require('rxjs').Subject)();
        spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({ initialState: {} } as any);
        spyOn(modalService, 'show').and.returnValue({} as any);

        component.selectTerms({ target: { value: 'BeginEnd' } });

        expect(modalService.show).toHaveBeenCalled();
      });
    });

    it('should show modal and update data when user confirms change with existing data', (done) => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        DisplayOrder: new FormControl(''),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({ Name: 'Test Begin', OID: 1 }),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({ Name: 'Test End', OID: 2 }),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({ Name: 'Test Criteria', OID: 3 }),
          }),
        ]),
        MidicDictionary: new FormControl({ OID: 100, Name: 'OLD-DICT', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      component.previousValue = 'Selected';

      const mockModalRef: any = {
        hide: jasmine.createSpy('hide'),
        setClass: jasmine.createSpy('setClass'),
        content: null,
      };
      const onHideSubject = new (require('rxjs').Subject)();
      (modalService as any).onHide = onHideSubject;

      spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({
        initialState: {},
        animated: true,
        keyboard: true,
        backdrop: true,
        ignoreBackdropClick: false,
        class: '',
      } as any);
      spyOn(modalService, 'show').and.returnValue(mockModalRef);
      spyOn(fieldTabService, 'modalServiceResposeCheck').and.returnValue(true);
      spyOn(fieldTabService, 'validateTabOnChange');
      spyOn(component.cdRef, 'detectChanges');

      const event = { target: { value: 'BeginEnd' } };
      component.selectTerms(event);

      setTimeout(() => {
        onHideSubject.next();

        expect(component.previousValue).toBe('BeginEnd');
        expect(mockFormGroup.get('DictTermsToUse').value).toBe('BeginEnd');
        expect(mockFormGroup.get('DisplayOrder').value).toBe('1');
        // Only the SubCriteria grids are cleared; the dictionary is kept (legacy `ClearSubCritControls`).
        expect(mockFormGroup.get('MidicDictionary').value.Name).toBe('OLD-DICT');
        expect(mockFormGroup.get('SubCriteria').value[0].SubCriteria as unknown).toEqual({});
        expect(fieldTabService.validateTabOnChange).toHaveBeenCalledWith(mockFormGroup);
        expect(component.cdRef.detectChanges).toHaveBeenCalled();

        done();
      }, 10);
    });

    // AB#1782909: the row's status used to be read *before* the SubCriteria recheck, so it still carried
    // the previous mode's `required` error and `tabvalid` was never cleared.
    it('should republish validity after the SubCriteria recheck when user confirms change', (done) => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        DisplayOrder: new FormControl(''),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({ Name: 'Test Begin', OID: 1 }),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({ Name: 'Test End', OID: 2 }),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({ Name: 'Test Criteria', OID: 3 }),
          }),
        ]),
        MidicDictionary: new FormControl({ OID: 100, Name: 'OLD-DICT', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      component.previousValue = 'Selected';

      const mockModalRef: any = {
        hide: jasmine.createSpy('hide'),
        setClass: jasmine.createSpy('setClass'),
        content: null,
      };
      const onHideSubject = new (require('rxjs').Subject)();
      (modalService as any).onHide = onHideSubject;

      spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({
        initialState: {},
        animated: true,
        keyboard: true,
        backdrop: true,
        ignoreBackdropClick: false,
        class: '',
      } as any);
      spyOn(modalService, 'show').and.returnValue(mockModalRef);
      spyOn(fieldTabService, 'modalServiceResposeCheck').and.returnValue(true);
      const calls: string[] = [];
      spyOn<any>(component, 'revalidateSubCriteria').and.callFake(() => calls.push('revalidate'));
      spyOn(fieldTabService, 'validateTabOnChange').and.callFake(() => calls.push('publish'));
      spyOn(component.cdRef, 'detectChanges');

      const event = { target: { value: 'All' } };
      component.selectTerms(event);

      setTimeout(() => {
        onHideSubject.next();

        expect(component.previousValue).toBe('All');
        expect(calls).toEqual(['revalidate', 'publish']);

        done();
      }, 10);
    });

    it('should show modal and revert when user cancels change with existing data', (done) => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        DisplayOrder: new FormControl(''),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({ Name: 'Test Begin', OID: 1 }),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({ Name: 'Test End', OID: 2 }),
          }),
        ]),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({ Name: 'Test Criteria', OID: 3 }),
          }),
        ]),
        MidicDictionary: new FormControl({ OID: 100, Name: 'OLD-DICT', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      component.previousValue = 'Selected';

      const mockModalRef: any = {
        hide: jasmine.createSpy('hide'),
        setClass: jasmine.createSpy('setClass'),
        content: null,
      };
      const onHideSubject = new (require('rxjs').Subject)();
      (modalService as any).onHide = onHideSubject;

      spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({
        initialState: {},
        animated: true,
        keyboard: true,
        backdrop: true,
        ignoreBackdropClick: false,
        class: '',
      } as any);
      spyOn(modalService, 'show').and.returnValue(mockModalRef);
      spyOn(fieldTabService, 'modalServiceResposeCheck').and.returnValue(false);
      spyOn(fieldTabService, 'validateTabOnChange');

      const event = { target: { value: 'BeginEnd' } };
      component.selectTerms(event);

      setTimeout(() => {
        onHideSubject.next();

        expect(component.previousValue).toBe('Selected');
        expect(mockFormGroup.get('DictTermsToUse').value).toBe('Selected');
        expect(fieldTabService.validateTabOnChange).not.toHaveBeenCalled();

        done();
      }, 10);
    });

    it('should republish validity after the SubCriteria recheck when switching with no existing data', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        DisplayOrder: new FormControl('1'),
        SubCriteriaBeginWith: new FormArray([]),
        SubCriteriaEndWith: new FormArray([]),
        SubCriteria: new FormArray([]),
      });
      component.definitionGridData = mockFormGroup;
      component.previousValue = 'Selected';
      const calls: string[] = [];
      spyOn<any>(component, 'revalidateSubCriteria').and.callFake(() => calls.push('revalidate'));
      spyOn(fieldTabService, 'validateTabOnChange').and.callFake(() => calls.push('publish'));

      component.selectTerms({ target: { value: 'All' } });

      expect(fieldTabService.validateTabOnChange).toHaveBeenCalledWith(mockFormGroup);
      expect(calls).toEqual(['revalidate', 'publish']);
    });

    it('should not republish validity when the same term is clicked again', () => {
      component.definitionGridData = new FormGroup({ DictTermsToUse: new FormControl('All') });
      component.previousValue = 'All';
      spyOn(fieldTabService, 'validateTabOnChange');

      component.selectTerms({ target: { value: 'All' } });

      expect(fieldTabService.validateTabOnChange).not.toHaveBeenCalled();
    });
  });

  // AB#1782909 end-to-end through the real `FieldTabService`: the shell's Add Row is disabled on
  // `tabvalid`, so the flag has to follow the Terms radio in both directions.
  describe('Add Row enablement across Terms switches (AB#1782909)', () => {
    // `populateFieldTable` only builds the skeleton (the SubCriteria arrays come from `rowData`); the
    // editor patches the values in afterwards.
    //
    // Each array is then swapped the way a mounted `cm-dictionarymultr` swaps it (`buildControl` →
    // `setControl`, same validator). That is not cosmetic: `setControl` re-adds the key last, and
    // `customizeFormValidate` patches its copy in key order — so only once the array sits *after*
    // `DictTermsToUse` does the copy's `subCriteriaRequired` see the row's Terms. The repro reaches that
    // state by showing the Selected lookup before switching back.
    const buildRow = (terms: string): FormGroup => {
      const row = fieldTabService.populateFieldTable({ SubCriteria: [], SubCriteriaBeginWith: [], SubCriteriaEndWith: [] });
      row.patchValue({
        Criteria: 'Select Single Value',
        DictTermsToUse: terms,
        ResponseValidation: { Name: 'SELECT SINGLE', OID: '', Code: '' },
        MidicDictionary: { OID: 236, Name: 'ACTION', Code: '' },
      });
      ['SubCriteria', 'SubCriteriaBeginWith', 'SubCriteriaEndWith'].forEach((key) => {
        row.setControl(key, new FormArray([], row.get(key).validator));
        // Built before it had a parent, so its conditional validator has not seen the Terms yet.
        row.get(key).updateValueAndValidity();
      });
      return row;
    };

    it('should re-enable Add Row when Terms goes from an empty Selected back to All', () => {
      const row = buildRow('Selected');
      component.definitionGridData = row;
      component.previousValue = 'Selected';
      // What the Selected-mode Subcriteria lookup's `(changed)` publishes for an empty pick.
      expect(row.get('SubCriteria').hasError('required')).toBeTrue();
      fieldTabService.validateTabOnChange(row);
      expect(fieldTabService.tabvalid.value).toBeTrue();

      component.selectTerms({ target: { value: 'All' } });

      expect(row.get('SubCriteria').valid).toBeTrue();
      expect(fieldTabService.tabvalid.value).toBeFalse();
    });

    it('should keep Add Row disabled when Terms goes from All to an empty Selected', () => {
      const row = buildRow('All');
      component.definitionGridData = row;
      component.previousValue = 'All';
      fieldTabService.tabvalid.next(false);

      component.selectTerms({ target: { value: 'Selected' } });

      expect(row.get('SubCriteria').hasError('required')).toBeTrue();
      expect(fieldTabService.tabvalid.value).toBeTrue();
    });

    it('should keep Add Row disabled when Terms goes from All to an empty Begin/End', () => {
      const row = buildRow('All');
      component.definitionGridData = row;
      component.previousValue = 'All';
      fieldTabService.tabvalid.next(false);

      component.selectTerms({ target: { value: 'BeginEnd' } });

      expect(row.get('SubCriteriaBeginWith').hasError('required')).toBeTrue();
      expect(fieldTabService.tabvalid.value).toBeTrue();
    });
  });

  describe('procedureChanged', () => {
    let apiCoreService: CoreService;

    beforeEach(() => {
      apiCoreService = TestBed.inject(CoreService);
    });

    const rowWith = (oid: number) =>
      new FormGroup({
        MidicDictionary: new FormControl({ OID: oid, Name: 'SURG-GROUPS OF SURGICAL PROCEDURES', Code: '' }),
      });

    it('should resolve the dictionary from the term OID on the server and use its DictionaryEnum key', () => {
      const lookup = spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('SurgGrpsSurgProcs_240') as never);
      component.definitionGridData = rowWith(360);

      component.procedureChanged();

      expect(lookup).toHaveBeenCalledWith(360);
      expect(component.dictionaryToSearch).toBe('SurgGrpsSurgProcs');
      expect(component.dictionaryUnresolved).toBeFalse();
    });

    it('should leave the lookup without a dictionary and flag it when the server names none', () => {
      spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('None') as never);
      component.definitionGridData = rowWith(99999);

      component.procedureChanged();

      expect(component.dictionaryToSearch).toBeUndefined();
      expect(component.dictionaryUnresolved).toBeTrue();
    });

    it('should leave the lookup without a dictionary and flag it when the call fails', () => {
      spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(throwError(() => new Error('500')));
      component.definitionGridData = rowWith(360);

      component.procedureChanged();

      expect(component.dictionaryToSearch).toBeUndefined();
      expect(component.dictionaryUnresolved).toBeTrue();
    });

    it('should not keep the previous dictionary when resolving a newly picked one fails', () => {
      const lookup = spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('SurgGrpsSurgProcs_240') as never);
      const row = rowWith(360);
      component.definitionGridData = row;
      component.procedureChanged();
      expect(component.dictionaryToSearch).toBe('SurgGrpsSurgProcs');

      lookup.and.returnValue(throwError(() => new Error('500')));
      row.get('MidicDictionary').setValue({ OID: 236, Name: 'ACTION', Code: '' });
      component.procedureChanged();

      expect(component.dictionaryToSearch).toBeUndefined();
      expect(component.dictionaryUnresolved).toBeTrue();
    });

    it('should clear the flag once a retry resolves the dictionary', () => {
      const lookup = spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(throwError(() => new Error('500')));
      component.definitionGridData = rowWith(360);
      component.procedureChanged();
      expect(component.dictionaryUnresolved).toBeTrue();

      lookup.and.returnValue(of('SurgGrpsSurgProcs_240') as never);
      component.procedureChanged();

      expect(component.dictionaryToSearch).toBe('SurgGrpsSurgProcs');
      expect(component.dictionaryUnresolved).toBeFalse();
    });

    it('should drop the previous failure and key as soon as another dictionary is picked', () => {
      const pending = new Subject<string>();
      const lookup = spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(throwError(() => new Error('500')));
      const row = rowWith(360);
      component.definitionGridData = row;
      component.procedureChanged();
      expect(component.dictionaryUnresolved).toBeTrue();

      lookup.and.returnValue(pending as never);
      row.get('MidicDictionary').setValue({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' });
      component.procedureChanged();

      // While the new answer is pending: no stale message, and no key left over to search with.
      expect(component.dictionaryUnresolved).toBeFalse();
      expect(component.dictionaryToSearch).toBeUndefined();

      pending.next('FocusSubcriteria_144');
      expect(component.dictionaryToSearch).toBe('FocusSubcriteria');
      expect(component.dictionaryUnresolved).toBeFalse();
    });

    it('should not search the previous dictionary while the new one is pending', () => {
      const lookup = spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('SurgGrpsSurgProcs_240') as never);
      const row = rowWith(360);
      component.definitionGridData = row;
      component.procedureChanged();
      expect(component.dictionaryToSearch).toBe('SurgGrpsSurgProcs');

      lookup.and.returnValue(new Subject<string>() as never);
      row.get('MidicDictionary').setValue({ OID: 236, Name: 'ACTION', Code: '' });
      component.procedureChanged();

      expect(component.dictionaryToSearch).toBeUndefined();
    });

    it('should keep the key when the picker reports the same dictionary', () => {
      const lookup = spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('SurgGrpsSurgProcs_240') as never);
      component.definitionGridData = rowWith(360);
      component.procedureChanged();

      lookup.and.returnValue(new Subject<string>() as never);
      component.procedureChanged();

      expect(component.dictionaryToSearch).toBe('SurgGrpsSurgProcs');
    });

    const rowWithSubCriteria = (oid: number) =>
      new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        MidicDictionary: new FormControl({ OID: oid, Name: 'ACTION', Code: '' }),
        SubCriteria: new FormArray([
          new FormGroup({ SubCriteria: new FormControl({ OID: 1, Code: 'A', Name: 'Alpha' }) }),
          new FormGroup({ SubCriteria: new FormControl({ OID: 2, Code: 'B', Name: 'Beta' }) }),
        ]),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({ SubCriteriaBeginWith: new FormControl({ OID: 3, Code: 'C', Name: 'Gamma' }) }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({ SubCriteriaEndWith: new FormControl({ OID: 4, Code: 'D', Name: 'Delta' }) }),
        ]),
      });

    it('should clear every Subcriteria list when a different dictionary is picked', () => {
      spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('SurgGrpsSurgProcs_240') as never);
      const validateTab = spyOn(fieldTabService, 'validateTabOnChange');
      const row = rowWithSubCriteria(236);
      component.definitionGridData = row;
      component['subCriteriaDictionaryOID'] = 236;

      row.get('MidicDictionary').setValue({ OID: 360, Name: 'SURG-GROUPS OF SURGICAL PROCEDURES', Code: '' });
      component.procedureChanged();

      expect((row.get('SubCriteria') as FormArray).length).toBe(0);
      expect((row.get('SubCriteriaBeginWith') as FormArray).length).toBe(0);
      expect((row.get('SubCriteriaEndWith') as FormArray).length).toBe(0);
      expect(component['subCriteria']).toEqual([]);
      expect(component['subCriteriaBeginWith']).toEqual([]);
      expect(component['subCriteriaEndWith']).toEqual([]);
      expect(validateTab).toHaveBeenCalledWith(row);
      expect(component['subCriteriaDictionaryOID']).toBe(360);
    });

    it('should clear the Subcriteria when the dictionary is cleared', () => {
      const row = rowWithSubCriteria(236);
      component.definitionGridData = row;
      component['subCriteriaDictionaryOID'] = 236;

      row.get('MidicDictionary').setValue({ OID: 0, Name: '', Code: '' });
      component.procedureChanged();

      expect((row.get('SubCriteria') as FormArray).length).toBe(0);
      expect(component['subCriteriaDictionaryOID']).toBe(0);
    });

    it('should keep the Subcriteria when the lookup reports the same dictionary', () => {
      spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('SurgGrpsSurgProcs_240') as never);
      const validateTab = spyOn(fieldTabService, 'validateTabOnChange');
      const row = rowWithSubCriteria(236);
      component.definitionGridData = row;
      component['subCriteriaDictionaryOID'] = 236;

      component.procedureChanged();

      expect((row.get('SubCriteria') as FormArray).length).toBe(2);
      expect((row.get('SubCriteriaBeginWith') as FormArray).length).toBe(1);
      expect((row.get('SubCriteriaEndWith') as FormArray).length).toBe(1);
      expect(validateTab).not.toHaveBeenCalled();
    });

    it('should not clear saved Subcriteria when the panel opens', () => {
      spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('Action_88') as never);
      const row = rowWithSubCriteria(236);
      component.definitionGridData = row;

      component.ngOnInit();

      expect(component['subCriteriaDictionaryOID']).toBe(236);
      expect((row.get('SubCriteria') as FormArray).length).toBe(2);
    });

    it('should ask the generated client for the OID route and read its JSON answer', () => {
      const httpMock = TestBed.inject(HttpTestingController);
      component.definitionGridData = rowWith(360);

      component.procedureChanged();

      const request = httpMock.expectOne((req) => req.url.endsWith('/api/Core/dictionary/oid/360'));
      expect(request.request.method).toBe('GET');
      // JSON is asked for, so the server's bare string comes back quoted and parses as a string.
      expect(request.request.headers.get('Accept')).toBe('application/json');
      request.flush('SurgGrpsSurgProcs_240');

      expect(component.dictionaryToSearch).toBe('SurgGrpsSurgProcs');
    });

    it('should let a newer pick win over a slower, earlier answer', () => {
      const answers = { 100: new Subject<string>(), 360: new Subject<string>() };
      spyOn(apiCoreService, 'getDictionaryEnumByOID').and.callFake(((oid: number) => answers[oid]) as never);
      const row = rowWith(100);
      component.definitionGridData = row;

      component.procedureChanged();
      row.get('MidicDictionary').setValue({ OID: 360, Name: 'SURG-GROUPS OF SURGICAL PROCEDURES', Code: '' });
      component.procedureChanged();
      answers[360].next('SurgGrpsSurgProcs_240');
      answers[100].next('FocusSubcriteria_144');

      expect(component.dictionaryToSearch).toBe('SurgGrpsSurgProcs');
    });

    it('should leave the lookup without a dictionary when the server answers NotDefinedInEnum', () => {
      spyOn(apiCoreService, 'getDictionaryEnumByOID').and.returnValue(of('NotDefinedInEnum') as never);
      component.definitionGridData = rowWith(500);

      component.procedureChanged();

      expect(component.dictionaryToSearch).toBeUndefined();
    });

    it('should not call the server for a cleared term', () => {
      const lookup = spyOn(apiCoreService, 'getDictionaryEnumByOID');
      component.definitionGridData = rowWith(0);

      component.procedureChanged();

      expect(lookup).not.toHaveBeenCalled();
      expect(component.dictionaryToSearch).toBeUndefined();
      // A cleared term is the Dictionary field's own required error, not an unresolved lookup.
      expect(component.dictionaryUnresolved).toBeFalse();
    });
  });

  describe('subCriteriaLookupTitle', () => {
    it('should name the dictionary picked for the row', () => {
      component.definitionGridData = new FormGroup({
        MidicDictionary: new FormControl({ OID: 360, Name: 'SURG-GROUPS OF SURGICAL PROCEDURES', Code: '' }),
      });

      expect(component.subCriteriaLookupTitle).toBe('SURG-GROUPS OF SURGICAL PROCEDURES');
    });

    it('should fall back to Focus Subcriteria when no dictionary is picked', () => {
      component.definitionGridData = new FormGroup({ MidicDictionary: new FormControl('') });

      expect(component.subCriteriaLookupTitle).toBe('Focus-Subcriteria');
    });
  });

  describe('validationError', () => {
    it('should return validation error message', () => {
      const control = new FormControl('test');
      const result = component.validationError(control);
      expect(result).toBeDefined();
    });
  });

  describe('isDictionaryReadonly', () => {
    it('should return true when LocationToStore is set', () => {
      component.definitionGridData = new FormGroup({
        LocationToStore: new FormControl('36;2'),
        Saved: new FormControl(false),
      });
      component.isMrs = false;

      expect(component.isDictionaryReadonly).toBeTrue();
    });

    it('should return false when LocationToStore is empty', () => {
      component.definitionGridData = new FormGroup({
        LocationToStore: new FormControl(''),
        Saved: new FormControl(false),
      });
      component.isMrs = false;

      expect(component.isDictionaryReadonly).toBeFalse();
    });

    describe('Medical Records Definition (MRS)', () => {
      beforeEach(() => {
        component.isMrs = true;
      });

      it('should return true when Saved is true', () => {
        component.definitionGridData = new FormGroup({
          LocationToStore: new FormControl(''),
          Saved: new FormControl(true),
        });

        expect(component.isDictionaryReadonly).toBeTrue();
      });

      it('should return false when Saved is false', () => {
        component.definitionGridData = new FormGroup({
          LocationToStore: new FormControl(''),
          Saved: new FormControl(false),
        });

        expect(component.isDictionaryReadonly).toBeFalse();
      });

      it('should return false when Saved is null/empty (copied row)', () => {
        component.definitionGridData = new FormGroup({
          LocationToStore: new FormControl(''),
          Saved: new FormControl(null),
        });

        expect(component.isDictionaryReadonly).toBeFalse();
      });

      it('should return true when both LocationToStore and Saved are set', () => {
        component.definitionGridData = new FormGroup({
          LocationToStore: new FormControl('36;2'),
          Saved: new FormControl(true),
        });

        expect(component.isDictionaryReadonly).toBeTrue();
      });
    });

    describe('non-MRS (FD) — Saved alone does not lock', () => {
      beforeEach(() => {
        component.isMrs = false;
      });

      it('should return false when only Saved is true without LocationToStore', () => {
        component.definitionGridData = new FormGroup({
          LocationToStore: new FormControl(''),
          Saved: new FormControl(true),
        });

        expect(component.isDictionaryReadonly).toBeFalse();
      });

      it('should return true when LocationToStore is set even if Saved is false', () => {
        component.definitionGridData = new FormGroup({
          LocationToStore: new FormControl('36;2'),
          Saved: new FormControl(false),
        });

        expect(component.isDictionaryReadonly).toBeTrue();
      });
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call detectChanges', () => {
      spyOn(component.cdRef, 'detectChanges');

      component.ngAfterViewInit();

      expect(component.cdRef.detectChanges).toHaveBeenCalled();
    });
  });
});

/** Stand-in for `cm-dictionary`: a value accessor whose `changed` the test fires, as a pick would. */
@Component({
  standalone: false,
  selector: 'cm-dictionary',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DictionaryStubComponent), multi: true }],
})
class DictionaryStubComponent implements ControlValueAccessor {
  @Input() dictionary;
  @Input() filter;
  @Input() name;
  @Input() fieldLabelText;
  @Input() detachFromBody;
  @Input() readonly;
  @Input() cmclass;
  @Output() changed = new EventEmitter<void>();
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

/** Stand-in for `cm-dictionarymultr`, so the test can read what the panel binds into each Subcriteria grid. */
@Component({ standalone: false, selector: 'cm-dictionarymultr', changeDetection: ChangeDetectionStrategy.Eager,
 template: '' })
class DictionaryMultrStubComponent {
  @Input() dictionary: string;
  @Input() lookuptitle: string;
  @Input() fgName: string;
  @Input() templateItem;
  @Input() parentArray;
  @Input() enableAddToDictionary;
  @Output() changed = new EventEmitter<void>();
}

describe('ResponseSelectMultipleComponent (template)', () => {
  let fixture: ComponentFixture<ResponseSelectMultipleComponent>;
  let component: ResponseSelectMultipleComponent;
  let apiCoreService: jasmine.SpyObj<CoreService>;
  let row: FormGroup;

  const multr = () =>
    fixture.debugElement.query(By.directive(DictionaryMultrStubComponent)).componentInstance as DictionaryMultrStubComponent;
  const picker = () =>
    fixture.debugElement.query(By.directive(DictionaryStubComponent)).componentInstance as DictionaryStubComponent;

  beforeEach(async () => {
    apiCoreService = jasmine.createSpyObj<CoreService>('CoreService', ['getDictionaryEnumByOID']);
    apiCoreService.getDictionaryEnumByOID.and.callFake(((oid: number) =>
      of(oid === 360 ? 'SurgGrpsSurgProcs_240' : 'FocusSubcriteria_144')) as never);

    await TestBed.configureTestingModule({
      declarations: [ResponseSelectMultipleComponent, DictionaryStubComponent, DictionaryMultrStubComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: {} },
        {
          provide: FieldTabService,
          useValue: { applyDefaultDictionary: () => false, selectTerm: new Subject<boolean>(), validateTabOnChange: () => {} },
        },
        { provide: FormDefinitionService, useValue: {} },
        { provide: CoreService, useValue: apiCoreService },
      ],
    }).compileComponents();

    row = new FormGroup({
      Criteria: new FormControl('Procedure'),
      // Begin/End renders only the Subcriteria lookups — `Selected` also brings in Display Order's p-dropdown —
      // which keeps the template to the parts under test. `multr()` is the first of them, Begin With.
      DictTermsToUse: new FormControl('BeginEnd'),
      MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
      SubCriteria: new FormArray([new FormGroup({ SubCriteria: new FormControl({ OID: 1, Code: 'A', Name: 'Alpha' }) })]),
      SubCriteriaBeginWith: new FormArray([]),
      SubCriteriaEndWith: new FormArray([]),
    });

    fixture = TestBed.createComponent(ResponseSelectMultipleComponent);
    component = fixture.componentInstance;
    component.definitionGridData = row;
    fixture.detectChanges();
  });

  it('should title the Subcriteria lookup with the dictionary picked for the row', () => {
    expect(multr().lookuptitle).toBe('FOCUS-SUBCRITERIA');
  });

  it('should point the Subcriteria grid at the dictionary the server resolved', () => {
    expect(apiCoreService.getDictionaryEnumByOID).toHaveBeenCalledWith(236);
    expect(multr().dictionary).toBe('FocusSubcriteria');
  });

  it('should retitle, re-point and clear the Subcriteria grid when another dictionary is picked', () => {
    row.get('MidicDictionary').setValue({ OID: 360, Name: 'SURG-GROUPS OF SURGICAL PROCEDURES', Code: '' });
    picker().changed.emit();
    fixture.detectChanges();

    expect(multr().lookuptitle).toBe('SURG-GROUPS OF SURGICAL PROCEDURES');
    expect(multr().dictionary).toBe('SurgGrpsSurgProcs');
    expect(multr().parentArray).toEqual([]);
    expect((row.get('SubCriteria') as FormArray).length).toBe(0);
  });

  it('should keep the Subcriteria grid when the picker reports the same dictionary', () => {
    picker().changed.emit();
    fixture.detectChanges();

    expect((row.get('SubCriteria') as FormArray).length).toBe(1);
    expect(multr().lookuptitle).toBe('FOCUS-SUBCRITERIA');
  });

  describe('while the dictionary is resolved', () => {
    const multrs = () => fixture.debugElement.queryAll(By.directive(DictionaryMultrStubComponent));
    const message = () =>
      fixture.debugElement.query(By.css(`[data-testid="${component.testIds.dictionaryUnresolved2}"]`));

    it('should show the unresolved message, not the lookups, when the call fails', () => {
      apiCoreService.getDictionaryEnumByOID.and.returnValue(throwError(() => new Error('500')));
      row.get('MidicDictionary').setValue({ OID: 360, Name: 'SURG-GROUPS OF SURGICAL PROCEDURES', Code: '' });
      picker().changed.emit();
      fixture.detectChanges();

      expect(message()).not.toBeNull();
      expect(multrs().length).toBe(0);
    });

    it('should show neither the old message nor keyless lookups while a new pick is pending', () => {
      apiCoreService.getDictionaryEnumByOID.and.returnValue(throwError(() => new Error('500')));
      row.get('MidicDictionary').setValue({ OID: 360, Name: 'SURG-GROUPS OF SURGICAL PROCEDURES', Code: '' });
      picker().changed.emit();
      fixture.detectChanges();

      const pending = new Subject<string>();
      apiCoreService.getDictionaryEnumByOID.and.returnValue(pending as never);
      row.get('MidicDictionary').setValue({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' });
      picker().changed.emit();
      fixture.detectChanges();

      expect(message()).toBeNull();
      expect(multrs().length).toBe(0);

      pending.next('FocusSubcriteria_144');
      fixture.detectChanges();

      expect(message()).toBeNull();
      expect(multrs().length).toBe(2);
      expect(multr().dictionary).toBe('FocusSubcriteria');
    });
  });
});
