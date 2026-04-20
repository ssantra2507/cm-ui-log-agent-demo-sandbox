import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, UntypedFormArray, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EncounterModel } from '../../classes/encounter-model';
import { ProceduresDrgsComponent } from './procedures-drgs.component';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { of } from 'rxjs';

describe('ProceduresDrgsComponent', () => {
  let component: ProceduresDrgsComponent;
  let fixture: ComponentFixture<ProceduresDrgsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const emptyDictEntry = { OID: 0, Code: '', Name: '' };

  const mockModalService = {
    show: jasmine.createSpy('show').and.returnValue({ content: {} }),
    onHide: of({}),
    onHidden: of({}),
  };

  const mockUIControlComponentService = {
    addUIControlNameToList: jasmine.createSpy('addUIControlNameToList'),
    clearUIControlList: jasmine.createSpy('clearUIControlList'),
    onUIControlValueChange: jasmine.createSpy('onUIControlValueChange'),
  };

  const mockCdRef = {
    detectChanges: jasmine.createSpy('detectChanges'),
    markForCheck: jasmine.createSpy('markForCheck'),
  };

  function buildProcedureGroup(): UntypedFormGroup {
    return formBuilder.group({
      AnesthesiaRisk: emptyDictEntry,
      AnesthesiaType: emptyDictEntry,
      Anesthesiologist: emptyDictEntry,
      DateOfProcedure: '',
      Procedure: emptyDictEntry,
      ProcedureProvider: emptyDictEntry,
      ProcPrincipal: '',
      SourceOfProcedure: '',
      SurgeryLink: emptyDictEntry,
      SurgicalClass: emptyDictEntry,
      CPTModifierDetails: formBuilder.array([
        formBuilder.group({
          CPTModifier: emptyDictEntry,
        }),
      ]),
    });
  }

  function buildForm(): UntypedFormGroup {
    return formBuilder.group({
      APC: formBuilder.array([
        formBuilder.group({
          APC: emptyDictEntry,
          APCMinimumUnadjCoinsurance: '',
          APCNationalUnadjCoinsurance: '',
          APCPaymentRate: '',
          APCRelativeWeight: '',
          APCStatusIndicator: '',
        }),
      ]),
      Charge: [''],
      DateOfFollowUp: [''],
      DRG: emptyDictEntry,
      EndDate: '',
      PrincipalPayer: emptyDictEntry,
      StateDRG: emptyDictEntry,
      Procedures: formBuilder.array([buildProcedureGroup()]),
    });
  }

  function wrapWithParentForm(): void {
    const parentForm = formBuilder.group({
      ProceduresTab: component.theForm,
      GeneralTab: formBuilder.group({
        StartDate: ['01/01/2025'],
      }),
    });
    component.theForm = parentForm.get('ProceduresTab') as UntypedFormGroup;
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [ProceduresDrgsComponent],
      imports: [ReactiveFormsModule, FormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: ChangeDetectorRef, useValue: mockCdRef },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ProceduresDrgsComponent);
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    component.theForm = buildForm();
    component.isProceduresTabBtnClicked = false;
    component.isProceduresDependentGridExpanded = false;
  });

  describe('INITIAL STATE', () => {
    it('should create the component with correct default values', () => {
      expect(component).toBeTruthy();
      expect(component.defaultNoOfRows).toBe(4);
      expect(component.defaultInitialNumofRows).toBe(4);
      expect(component.customValidators).toBeDefined();
      expect(component.procedureGridLength).toBeUndefined();
    });

    it('should have templates defined with correct structure', () => {
      expect(component.cptModifiersTemplate).toBeDefined();
      expect(component.cptModifiersTemplate.CPTModifier).toBeDefined();
      expect(component.cptModifiersTemplate.CPTModifierName).toBe('');

      expect(component.APCTemplate).toBeDefined();
      expect(component.APCTemplate.APC).toBeDefined();
      expect(component.APCTemplate.APCName).toBe('');

      expect(component.procedureTemplate).toBeDefined();
      expect(component.procedureTemplate.AnesthesiaRisk).toBeDefined();
      expect(component.procedureTemplate.AnesthesiaType).toBeDefined();
      expect(component.procedureTemplate.Anesthesiologist).toBeDefined();
      expect(component.procedureTemplate.DateOfProcedure).toBe('');
      expect(component.procedureTemplate.Procedure).toBeDefined();
      expect(component.procedureTemplate.ProcedureProvider).toBeDefined();
      expect(component.procedureTemplate.ProcPrincipal).toBe('');
      expect(component.procedureTemplate.SourceOfProcedure).toBe('');
      expect(component.procedureTemplate.SurgeryLink).toBeDefined();
      expect(component.procedureTemplate.SurgicalClass).toBeDefined();
      expect(component.procedureTemplate.CPTModifierDetails).toBeDefined();
    });
  });

  describe('INPUT / OUTPUT BINDINGS', () => {
    it('should accept all @Input bindings', () => {
      const mockAPC = { Results: { Dict: [] } } as any;
      component.APC = mockAPC;
      expect(component.APC).toBe(mockAPC);

      component.isProceduresTabBtnClicked = true;
      expect(component.isProceduresTabBtnClicked).toBeTrue();

      component.isProceduresDependentGridExpanded = true;
      expect(component.isProceduresDependentGridExpanded).toBeTrue();
    });

    it('should have @Output emitters defined', () => {
      expect(component.proceduresGridDependentClicked).toBeDefined();
      expect(component.viewMoreLessProcedureBtnClicked).toBeDefined();
    });
  });

  describe('LIFECYCLE HOOKS', () => {
    it('should call setCurrentRow(0) on ngOnInit', () => {
      spyOn(component, 'setCurrentRow');
      component.ngOnInit();
      expect(component.setCurrentRow).toHaveBeenCalledWith(0);
    });

    it('should call setProcedureGridlength on ngAfterViewInit', () => {
      spyOn<any>(component, 'setProcedureGridlength');
      component.ngAfterViewInit();
      expect(component['setProcedureGridlength']).toHaveBeenCalled();
    });

    it('should be callable without error on ngOnDestroy', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('getRowDetailLabel', () => {
    it('should return "Details for <Name>" when Procedure has a Name', () => {
      const item = formBuilder.group({
        Procedure: { OID: 1, Code: 'P1', Name: 'Appendectomy' },
      });
      expect(component.getRowDetailLabel(item)).toBe('Details for Appendectomy');
    });

    it('should return "Details for ..." when Procedure value has no Name, is null, or control is missing', () => {
      const emptyName = formBuilder.group({ Procedure: { OID: 1, Code: 'P1', Name: '' } });
      expect(component.getRowDetailLabel(emptyName)).toBe('Details for ...');

      const nullValue = formBuilder.group({ Procedure: [null] });
      expect(component.getRowDetailLabel(nullValue)).toBe('Details for ...');

      const noControl = formBuilder.group({ SomeOtherField: [''] });
      expect(component.getRowDetailLabel(noControl)).toBe('Details for ...');
    });
  });

  describe('getContextDate', () => {
    it('should return EndDate value when present, otherwise current date in MM/DD/YYYY', () => {
      component.theForm.get('EndDate').setValue('03/15/2025');
      expect(component.getContextDate()).toBe('03/15/2025');

      component.theForm.get('EndDate').setValue('');
      expect(component.getContextDate()).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    });
  });

  describe('getPayer', () => {
    it('should return PrincipalPayer OID when present, otherwise 0', () => {
      component.theForm.get('PrincipalPayer').setValue({ OID: 42, Code: 'PP', Name: 'Test Payer' });
      expect(component.getPayer()).toBe(42);

      component.theForm.get('PrincipalPayer').setValue('');
      expect(component.getPayer()).toBe(0);

      component.theForm.get('PrincipalPayer').setValue(null);
      expect(component.getPayer()).toBe(0);
    });
  });

  describe('onFollowUpDateChange', () => {
    it('should call onDateChange with the StartDate control from parent GeneralTab', () => {
      wrapWithParentForm();
      spyOn(component, 'onDateChange');

      component.onFollowUpDateChange();

      const startDateCtrl = component.theForm.parent.get('GeneralTab').get('StartDate');
      expect(component.onDateChange).toHaveBeenCalledWith(startDateCtrl);
    });
  });

  describe('toggleViewMoreViewLess (private)', () => {
    it('should toggle isProceduresTabBtnClicked and emit the new value', () => {
      component.isProceduresTabBtnClicked = false;
      spyOn(component.viewMoreLessProcedureBtnClicked, 'emit');

      component['toggleViewMoreViewLess']();
      expect(component.isProceduresTabBtnClicked).toBeTrue();
      expect(component.viewMoreLessProcedureBtnClicked.emit).toHaveBeenCalledWith(true);

      component['toggleViewMoreViewLess']();
      expect(component.isProceduresTabBtnClicked).toBeFalse();
      expect(component.viewMoreLessProcedureBtnClicked.emit).toHaveBeenCalledWith(false);
    });
  });

  describe('setProcedureGridlength (private)', () => {
    it('should set procedureGridLength to the number of procedure controls', () => {
      component['setProcedureGridlength']();
      expect(component.procedureGridLength).toBe(1);
    });

    it('should reset isProceduresTabBtnClicked when clicked and length equals defaultNoOfRows', () => {
      const procs = component.theForm.get('Procedures') as UntypedFormArray;
      for (let i = 0; i < 3; i++) {
        procs.push(buildProcedureGroup());
      }
      component.isProceduresTabBtnClicked = true;
      component.defaultNoOfRows = 4;
      spyOn(component.viewMoreLessProcedureBtnClicked, 'emit');

      component['setProcedureGridlength']();

      expect(component.isProceduresTabBtnClicked).toBeFalse();
      expect(component.viewMoreLessProcedureBtnClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should NOT reset isProceduresTabBtnClicked when length differs or not clicked', () => {
      // Case 1: length differs (1 !== 4)
      component.isProceduresTabBtnClicked = true;
      component.defaultNoOfRows = 4;
      component['setProcedureGridlength']();
      expect(component.procedureGridLength).toBe(1);

      // Case 2: not clicked even if length matches
      const procs = component.theForm.get('Procedures') as UntypedFormArray;
      for (let i = 0; i < 3; i++) {
        procs.push(buildProcedureGroup());
      }
      component.isProceduresTabBtnClicked = false;
      component['setProcedureGridlength']();
      expect(component.isProceduresTabBtnClicked).toBeFalse();
      expect(component.procedureGridLength).toBe(4);
    });

    it('should call getResizeInitialRows and set defaultNoOfRows', () => {
      spyOn(component, 'getResizeInitialRows').and.returnValue(8);
      component.isProceduresDependentGridExpanded = true;

      component['setProcedureGridlength']();

      expect(component.getResizeInitialRows).toHaveBeenCalledWith(
        true,
        component.defaultInitialNumofRows,
        component.procedureGridLength
      );
      expect(component.defaultNoOfRows).toBe(8);
    });
  });

  describe('toggleExpandCollapseBtn (private)', () => {
    it('should toggle isProceduresDependentGridExpanded and emit the new value', () => {
      component.isProceduresDependentGridExpanded = false;
      spyOn(component.proceduresGridDependentClicked, 'emit');

      component['toggleExpandCollapseBtn']();
      expect(component.isProceduresDependentGridExpanded).toBeTrue();
      expect(component.proceduresGridDependentClicked.emit).toHaveBeenCalledWith(true);

      component['toggleExpandCollapseBtn']();
      expect(component.isProceduresDependentGridExpanded).toBeFalse();
      expect(component.proceduresGridDependentClicked.emit).toHaveBeenCalledWith(false);
    });
  });

  describe('getCptModifierFieldData (private)', () => {
    it('should return CPTModifier Name for the current row, or empty string when empty', () => {
      component.currentRow = 0;
      expect(component['getCptModifierFieldData']()).toBe('');

      const procs = component.theForm.get('Procedures') as UntypedFormArray;
      const fg = procs.controls[0] as UntypedFormGroup;
      const cptDetails = fg.get('CPTModifierDetails') as UntypedFormArray;
      const cptGroup = cptDetails.controls[0] as UntypedFormGroup;
      cptGroup.get('CPTModifier').setValue({ OID: 5, Code: 'MOD1', Name: 'Modifier One' });

      expect(component['getCptModifierFieldData']()).toBe('Modifier One');
    });
  });

  describe('INHERITED METHODS used in template', () => {
    it('should delegate onUIControlValueChange, return controls, and set/get current row', () => {
      component.onUIControlValueChange('CPTModifierDetails', 'value');
      expect(mockUIControlComponentService.onUIControlValueChange).toHaveBeenCalledWith('CPTModifierDetails', 'value');

      const controls = component.getControls(component.theForm, 'Procedures');
      expect(controls).toBeDefined();
      expect(controls.length).toBe(1);

      component.setCurrentRow(2);
      expect(component.currentRow).toBe(2);
    });

    it('should return correct isInvalid and validationError states', () => {
      expect(component.isInvalid('Charge')).toBeFalse();
      expect(typeof component.validationError).toBe('function');
    });
  });
});
