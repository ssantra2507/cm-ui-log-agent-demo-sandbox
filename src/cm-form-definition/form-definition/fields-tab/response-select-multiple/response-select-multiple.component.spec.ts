import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { ChangeDetectorRef } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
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
    it('should set dictionaryToSearch with hyphen-separated name', () => {
      const mockFormGroup = new FormGroup({
        MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      component.procedureChanged();

      expect(component.dictionaryToSearch).toBe('FocusSubcriteria');
    });

    it('should set dictionaryToSearch with space-separated name', () => {
      const mockFormGroup = new FormGroup({
        MidicDictionary: new FormControl({ OID: 236, Name: 'FOCUS SUBCRITERIA', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      component.procedureChanged();

      expect(component.dictionaryToSearch).toBe('FocusSubcriteria');
    });

    it('should set dictionaryToSearch with single word name', () => {
      const mockFormGroup = new FormGroup({
        MidicDictionary: new FormControl({ OID: 236, Name: 'DICTIONARY', Code: '' }),
      });

      component.definitionGridData = mockFormGroup;
      component.procedureChanged();

      expect(component.dictionaryToSearch).toBe('Dictionary');
    });
  });

  describe('toTitleCase', () => {
    it('should convert string to title case', () => {
      const result = component.toTitleCase('FOCUS');
      expect(result).toBe('Focus');
    });

    it('should handle lowercase string', () => {
      const result = component.toTitleCase('focus');
      expect(result).toBe('Focus');
    });

    it('should handle mixed case string', () => {
      const result = component.toTitleCase('FoCuS');
      expect(result).toBe('Focus');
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
