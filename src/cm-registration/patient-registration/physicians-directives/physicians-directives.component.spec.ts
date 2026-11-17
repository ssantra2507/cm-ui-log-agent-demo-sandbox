import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import {
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RGPhysiciansDirectivesComponent } from './physicians-directives.component';

describe('RGPhysiciansDirectivesComponent', () => {
  let fb: UntypedFormBuilder;
  let component: RGPhysiciansDirectivesComponent;
  let fixture: ComponentFixture<RGPhysiciansDirectivesComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  /** Helper to create a Physicians FormArray with N rows */
  function buildPhysiciansArray(rows: Array<{ OID: number; Name: string; Code: string; Primary: any }>): UntypedFormArray {
    const arr = new UntypedFormArray([]);
    rows.forEach((r) => {
      arr.push(
        formBuilder.group({
          Physicians: [{ OID: r.OID, Name: r.Name, Code: r.Code }],
          PrimaryPhysicianFlag: [r.Primary],
        })
      );
    });
    return arr;
  }

  /** Helper to create an AdvanceDirective FormArray with N rows */
  function buildDirectivesArray(
    rows: Array<{ OID: number; Name: string; Code: string; Location: string; Designee: string }>
  ): UntypedFormArray {
    const arr = new UntypedFormArray([]);
    rows.forEach((r) => {
      arr.push(
        formBuilder.group({
          AdvanceDirective: [{ OID: r.OID, Name: r.Name, Code: r.Code }],
          DocumentLocation: [r.Location, customValidators.noInvalidCacheCharacters()],
          Designee: [r.Designee, customValidators.noInvalidCacheCharacters()],
        })
      );
    });
    return arr;
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [RGPhysiciansDirectivesComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        FormsModule,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }, BsModalService, DatePipe],
    })
      .overrideComponent(RGPhysiciansDirectivesComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RGPhysiciansDirectivesComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
    component.theModel = {};
    component.theForm = formBuilder.group({
      Name: ['', Validators.required],
      UNVID: ['', Validators.required],
      PatientIDNumber: new UntypedFormArray([]),
      DOB: ['', [Validators.required, customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator()]],
      Age: '',
      Sex: ['', Validators.required],
      DateOfDeath: ['', [customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator(), customValidators.notBeforeOtherDateValidator('DOB')]],
      Hispanic: '',
      MaritalStatus: '',
      Language: '',
      Citizenship: '',
      Religion: '',
      Races: new UntypedFormArray([]),
      Physicians: new UntypedFormArray([]),
      AdvanceDirective: new UntypedFormArray([]),
      Address1: '', Address2: '', City: '', HomeCounty: '', State: '', ZIP: '', HomeCountry: '', HomePhoneNumber: '', HomeEmail: '',
      WorkAddress1: '', WorkAddress2: '', WorkCity: '', WorkCounty: '', WorkState: '', WorkZIP: '', WorkCountry: '', WorkPhoneNumber: '', WorkEmail: '',
      Organization: '', Occupation: '', VocationalEffort: '',
      Contacts: new UntypedFormArray([]),
      Payer: new UntypedFormArray([]),
    });
    component.physiciansGridLength = 0;
    component.directivesGridLength = 0;
    component.isPhysiciansTabBtnClicked = false;
    component.isDirectivesTabBtnClicked = false;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── INITIAL STATE & INPUT/OUTPUT BINDINGS ───
  describe('INITIAL STATE & INPUT/OUTPUT BINDINGS', () => {
    it('should have default property values', () => {
      expect(component.physiciansErrorMessage).toEqual('');
      expect(component.advanceDirectiveErrorMessage).toEqual('');
      expect(component.currentRow2).toEqual(0);
      expect(component.intialNumofRows).toEqual(3);
      expect(component.physiciansTemplate).toEqual({ Physicians: { OID: 0, Name: '', Code: '' }, PrimaryPhysicianFlag: '' });
      expect(component.advanceDirectiveTemplate.AdvanceDirective).toEqual({ OID: 0, Name: '', Code: '' });
      expect(typeof component.hasValue).toEqual('function');
    });

    it('should accept all @Input bindings', () => {
      const mockDict = { Dictionary: [], Results: [] } as any;
      component.advanceDirective = mockDict;
      component.isPhysiciansTabBtnClicked = true;
      component.isDirectivesTabBtnClicked = false;
      expect(component.advanceDirective).toEqual(mockDict);
      expect(component.isPhysiciansTabBtnClicked).toBeTrue();
      expect(component.isDirectivesTabBtnClicked).toBeFalse();
    });

    it('should have @Output emitters defined', () => {
      expect(component.viewMoreLessPhysiciansBtnClicked).toBeDefined();
      expect(component.viewMoreLessDirectivesBtnClicked).toBeDefined();
    });
  });

  // ─── ngOnInit ───
  describe('ngOnInit', () => {
    it('should be callable without error', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  // ─── advanceDirectiveErrorCheck ───
  describe('advanceDirectiveErrorCheck', () => {
    it('should call updateValueAndValidity on item and children, call fillLastItem, and clear error message when no errors', () => {
      const dirArr = buildDirectivesArray([{ OID: 1, Name: 'Dir1', Code: 'D1', Location: 'Loc1', Designee: 'Des1' }]);
      component.theForm.setControl('AdvanceDirective', dirArr);
      const item = dirArr.at(0) as UntypedFormGroup;
      const updateSpy = spyOn(item, 'updateValueAndValidity').and.callThrough();
      const docLocSpy = spyOn(item.get('DocumentLocation'), 'updateValueAndValidity').and.callThrough();
      const designeeSpy = spyOn(item.get('Designee'), 'updateValueAndValidity').and.callThrough();
      const fillLastItemSpy = spyOn(component, 'fillLastItem').and.callFake(() => null);

      component.advanceDirectiveErrorCheck(item, component.advanceDirectiveTemplate);

      expect(updateSpy).toHaveBeenCalled();
      expect(docLocSpy).toHaveBeenCalled();
      expect(designeeSpy).toHaveBeenCalled();
      expect(fillLastItemSpy).toHaveBeenCalled();
      expect(component.advanceDirectiveErrorMessage).toEqual('');
    });

    it('should set error message when DocumentLocation has invalidCacheCharacters error', () => {
      const dirArr = buildDirectivesArray([{ OID: 1, Name: 'Dir1', Code: 'D1', Location: '', Designee: '' }]);
      component.theForm.setControl('AdvanceDirective', dirArr);
      const item = dirArr.at(0) as UntypedFormGroup;
      // Set errors after spying on updateValueAndValidity to prevent clearing
      spyOn(item.get('DocumentLocation'), 'updateValueAndValidity').and.callFake(() => {
        item.get('DocumentLocation').setErrors({ invalidCacheCharacters: '<>' });
      });
      spyOn(component, 'fillLastItem').and.callFake(() => null);

      component.advanceDirectiveErrorCheck(item, component.advanceDirectiveTemplate);

      expect(component.advanceDirectiveErrorMessage).toContain('Cannot contain');
      expect(component.advanceDirectiveErrorMessage).toContain('<>');
    });

    it('should set error message when Designee has invalidCacheCharacters error', () => {
      const dirArr = buildDirectivesArray([{ OID: 1, Name: 'Dir1', Code: 'D1', Location: '', Designee: '' }]);
      component.theForm.setControl('AdvanceDirective', dirArr);
      const item = dirArr.at(0) as UntypedFormGroup;
      spyOn(item.get('Designee'), 'updateValueAndValidity').and.callFake(() => {
        item.get('Designee').setErrors({ invalidCacheCharacters: '&' });
      });
      spyOn(component, 'fillLastItem').and.callFake(() => null);

      component.advanceDirectiveErrorCheck(item, component.advanceDirectiveTemplate);

      expect(component.advanceDirectiveErrorMessage).toContain('Cannot contain');
      expect(component.advanceDirectiveErrorMessage).toContain('&');
    });

    it('should break on first DocumentLocation error in multi-row array', () => {
      const dirArr = buildDirectivesArray([
        { OID: 1, Name: 'Dir1', Code: 'D1', Location: '', Designee: '' },
        { OID: 2, Name: 'Dir2', Code: 'D2', Location: '', Designee: '' },
      ]);
      component.theForm.setControl('AdvanceDirective', dirArr);
      const item0 = dirArr.at(0) as UntypedFormGroup;
      // Set errors on array controls directly (these won't be cleared by item's updateValueAndValidity)
      spyOn(item0.get('DocumentLocation'), 'updateValueAndValidity').and.callFake(() => {
        item0.get('DocumentLocation').setErrors({ invalidCacheCharacters: '<' });
      });
      // Row 1 also has error on Designee
      (dirArr.at(1) as UntypedFormGroup).get('Designee').setErrors({ invalidCacheCharacters: '>' });
      spyOn(component, 'fillLastItem').and.callFake(() => null);

      component.advanceDirectiveErrorCheck(item0, component.advanceDirectiveTemplate);

      // Should stop at first error (DocumentLocation row 0)
      expect(component.advanceDirectiveErrorMessage).toContain('<');
    });
  });

  // ─── errorCheck ───
  describe('errorCheck', () => {
    it('should call updateValueAndValidity and fillLastItem when functionCode is not REGI', () => {
      component.functionCode = 'AUR' as any;
      const item = new UntypedFormGroup({ Physicians: new UntypedFormControl({ OID: 0, Name: '', Code: '' }) });
      const updateSpy = spyOn(item, 'updateValueAndValidity').and.callThrough();
      const fillLastItemSpy = spyOn(component, 'fillLastItem').and.callFake(() => null);

      component.errorCheck(item, 0, 'test');

      expect(updateSpy).toHaveBeenCalled();
      expect(fillLastItemSpy).toHaveBeenCalled();
    });

    it('should not call fillLastItem when functionCode is REGI', () => {
      component.functionCode = 'REGI' as any;
      const item = new UntypedFormGroup({ Physicians: new UntypedFormControl({ OID: 0, Name: '', Code: '' }) });
      const fillLastItemSpy = spyOn(component, 'fillLastItem').and.callFake(() => null);

      component.errorCheck(item, 0, 'test');

      expect(fillLastItemSpy).not.toHaveBeenCalled();
    });

    it('should not throw when physician OID is non-zero (enable path)', () => {
      component.functionCode = 'AUR' as any;
      spyOn(component, 'fillLastItem').and.callFake(() => null);
      const item = new UntypedFormGroup({ Physicians: new UntypedFormControl({ OID: 5, Name: 'Dr. Smith', Code: 'DS' }) });
      expect(() => component.errorCheck(item, 0, 'test')).not.toThrow();
    });

    it('should not throw when physician OID is 0 (disable path)', () => {
      component.functionCode = 'AUR' as any;
      spyOn(component, 'fillLastItem').and.callFake(() => null);
      const item = new UntypedFormGroup({ Physicians: new UntypedFormControl({ OID: 0, Name: '', Code: '' }) });
      expect(() => component.errorCheck(item, 1, 'test')).not.toThrow();
    });
  });

  // ─── primaryClick ───
  describe('primaryClick', () => {
    it('should toggle PrimaryPhysicianFlag to true when clicked row is valid and currently false, and reset others', () => {
      const physArr = buildPhysiciansArray([
        { OID: 1, Name: 'Dr. A', Code: 'A', Primary: false },
        { OID: 2, Name: 'Dr. B', Code: 'B', Primary: false },
      ]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'AUR' as any;

      component.primaryClick(physArr.at(0) as UntypedFormGroup, 0);

      expect(physArr.at(0).get('PrimaryPhysicianFlag').value).toEqual(true);
      expect(physArr.at(1).get('PrimaryPhysicianFlag').value).toEqual(false);
    });

    it('should toggle PrimaryPhysicianFlag to false when clicked row is valid and currently true', () => {
      const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: true }]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'AUR' as any;

      component.primaryClick(physArr.at(0) as UntypedFormGroup, 0);

      expect(physArr.at(0).get('PrimaryPhysicianFlag').value).toEqual(false);
    });

    it('should reset other valid physicians and set clicked row when clicking a different row', () => {
      const physArr = buildPhysiciansArray([
        { OID: 1, Name: 'Dr. A', Code: 'A', Primary: true },
        { OID: 2, Name: 'Dr. B', Code: 'B', Primary: false },
      ]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'AUR' as any;

      component.primaryClick(physArr.at(1) as UntypedFormGroup, 1);

      expect(physArr.at(0).get('PrimaryPhysicianFlag').value).toEqual(false);
      expect(physArr.at(1).get('PrimaryPhysicianFlag').value).toEqual(true);
    });

    it('should set PrimaryPhysicianFlag to empty string for rows with OID 0', () => {
      const physArr = buildPhysiciansArray([
        { OID: 1, Name: 'Dr. A', Code: 'A', Primary: false },
        { OID: 0, Name: '', Code: '', Primary: '' },
      ]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'AUR' as any;

      component.primaryClick(physArr.at(0) as UntypedFormGroup, 0);

      expect(physArr.at(0).get('PrimaryPhysicianFlag').value).toEqual(true);
      expect(physArr.at(1).get('PrimaryPhysicianFlag').value).toEqual('');
    });

    it('should not modify any flags when functionCode is REGI', () => {
      const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: false }]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'REGI' as any;

      component.primaryClick(physArr.at(0) as UntypedFormGroup, 0);

      expect(physArr.at(0).get('PrimaryPhysicianFlag').value).toEqual(false);
    });

    it('should set flag to empty string when clicked row has OID 0', () => {
      const physArr = buildPhysiciansArray([{ OID: 0, Name: '', Code: '', Primary: '' }]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'AUR' as any;

      component.primaryClick(physArr.at(0) as UntypedFormGroup, 0);

      expect(physArr.at(0).get('PrimaryPhysicianFlag').value).toEqual('');
    });
  });

  // ─── setCurrentRow2 ───
  describe('setCurrentRow2', () => {
    it('should set the current row index', () => {
      component.setCurrentRow2(5);
      expect(component.currentRow2).toEqual(5);

      component.setCurrentRow2(0);
      expect(component.currentRow2).toEqual(0);
    });
  });

  // ─── pastePhysician ───
  describe('pastePhysician', () => {
    it('should call pasteItem with correct arguments', () => {
      const pasteItemSpy = spyOn(component, 'pasteItem').and.callFake(() => {});
      const mockItem = component.theForm.get('Physicians') as any;
      component.pastePhysician(0, mockItem, 'physician', component.physiciansTemplate);
      expect(pasteItemSpy).toHaveBeenCalledWith(0, mockItem, 'physician', component.physiciansTemplate);
    });

    // Bug 1805985: a copied primary row must paste in as non-primary while the original keeps primary
    describe('primary flag on paste (Bug 1805985)', () => {
      const blankRow = { OID: 0, Name: '', Code: '', Primary: '' };

      it('should keep the original primary and paste a non-primary copy onto the blank next row', () => {
        const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: true }, blankRow]);
        component.theForm.setControl('Physicians', physArr);
        component.copyItem(0, physArr.at(0), 'physician');

        component.pastePhysician(1, physArr.at(1), 'physician', component.physiciansTemplate);

        expect(physArr.at(0).get('PrimaryPhysicianFlag').value).toBeTrue();
        expect(physArr.at(1).get('Physicians').value.OID).toEqual(1);
        expect(physArr.at(1).get('PrimaryPhysicianFlag').value).toBeFalse();
      });

      it('should never write a transient true into the blank target row', () => {
        // a transient true checks the rendered radio, and the shared name makes the browser uncheck the original
        const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: true }, blankRow]);
        component.theForm.setControl('Physicians', physArr);
        component.copyItem(0, physArr.at(0), 'physician');
        const written: any[] = [];
        physArr
          .at(1)
          .get('PrimaryPhysicianFlag')
          .valueChanges.subscribe((v) => written.push(v));

        component.pastePhysician(1, physArr.at(1), 'physician', component.physiciansTemplate);

        expect(written).not.toContain(true);
      });

      it('should keep the original primary and insert a non-primary copy when pasting on a populated row', () => {
        const physArr = buildPhysiciansArray([
          { OID: 1, Name: 'Dr. A', Code: 'A', Primary: true },
          { OID: 2, Name: 'Dr. B', Code: 'B', Primary: false },
          blankRow,
        ]);
        component.theForm.setControl('Physicians', physArr);
        component.copyItem(0, physArr.at(0), 'physician');

        component.pastePhysician(1, physArr.at(1), 'physician', component.physiciansTemplate);

        expect(physArr.length).toBeGreaterThanOrEqual(4);
        expect(physArr.at(0).get('PrimaryPhysicianFlag').value).toBeTrue();
        expect(physArr.at(2).get('Physicians').value.OID).toEqual(1);
        expect(physArr.at(2).get('PrimaryPhysicianFlag').value).toBeFalse();
        const primaries = physArr.controls.filter((row) => row.get('PrimaryPhysicianFlag').value === true);
        expect(primaries.length).toEqual(1);
      });

      it('should keep the primary flag when the cut primary row is pasted back (no other primary)', () => {
        const physArr = buildPhysiciansArray([
          { OID: 1, Name: 'Dr. A', Code: 'A', Primary: false },
          { OID: 2, Name: 'Dr. B', Code: 'B', Primary: true },
          blankRow,
        ]);
        component.theForm.setControl('Physicians', physArr);
        component.cutItem(1, physArr.at(1), 'physician', component.physiciansTemplate);
        const blankIndex = physArr.controls.findIndex((row) => row.get('Physicians').value.OID === 0);

        component.pastePhysician(blankIndex, physArr.at(blankIndex), 'physician', component.physiciansTemplate);

        expect(physArr.at(blankIndex).get('Physicians').value.OID).toEqual(2);
        expect(physArr.at(blankIndex).get('PrimaryPhysicianFlag').value).toBeTrue();
      });

      it('should paste a non-primary row unchanged and hand pasteItem the original clipboard entry', () => {
        const physArr = buildPhysiciansArray([
          { OID: 1, Name: 'Dr. A', Code: 'A', Primary: true },
          { OID: 2, Name: 'Dr. B', Code: 'B', Primary: false },
          blankRow,
        ]);
        component.theForm.setControl('Physicians', physArr);
        component.copyItem(1, physArr.at(1), 'physician');
        const copied = component.clipboard['physician'];
        let pastedFrom: any;
        spyOn(component, 'pasteItem').and.callFake(() => {
          pastedFrom = component.clipboard['physician'];
        });

        component.pastePhysician(2, physArr.at(2), 'physician', component.physiciansTemplate);

        expect(pastedFrom).toBe(copied);
      });

      it('should paste from a non-primary clone and restore the original clipboard entry afterwards', () => {
        const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: true }, blankRow]);
        component.theForm.setControl('Physicians', physArr);
        component.copyItem(0, physArr.at(0), 'physician');
        const copied = component.clipboard['physician'];
        let pastedValue: any;
        spyOn(component, 'pasteItem').and.callFake(() => {
          pastedValue = component.clipboard['physician'].value;
        });

        component.pastePhysician(1, physArr.at(1), 'physician', component.physiciansTemplate);

        expect(pastedValue.PrimaryPhysicianFlag).toBeFalse();
        expect(pastedValue.Physicians.OID).toEqual(1);
        expect(component.clipboard['physician']).toBe(copied);
        expect(copied.get('PrimaryPhysicianFlag').value).toBeTrue();
      });

      it('should not throw when a row lacks the PrimaryPhysicianFlag control', () => {
        const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: true }, blankRow]);
        physArr.insert(1, formBuilder.group({ Physicians: [{ OID: 3, Name: 'Dr. C', Code: 'C' }] }));
        component.theForm.setControl('Physicians', physArr);
        component.copyItem(0, physArr.at(0), 'physician');
        let pastedValue: any;
        spyOn(component, 'pasteItem').and.callFake(() => {
          pastedValue = component.clipboard['physician'].value;
        });

        expect(() =>
          component.pastePhysician(2, physArr.at(2), 'physician', component.physiciansTemplate)
        ).not.toThrow();
        expect(pastedValue.PrimaryPhysicianFlag).toBeFalse();
      });

      it('should paste a primary copy as primary onto a blank target when no other row holds primary', () => {
        // blank target (flag '') is overwritten in place and excluded from the check; no other row is primary
        const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: false }, blankRow]);
        component.theForm.setControl('Physicians', physArr);
        component.clipboard['physician'] = formBuilder.group({
          Physicians: [{ OID: 2, Name: 'Dr. B', Code: 'B' }],
          PrimaryPhysicianFlag: [true],
        });
        let pastedValue: any;
        spyOn(component, 'pasteItem').and.callFake(() => {
          pastedValue = component.clipboard['physician'].value;
        });

        component.pastePhysician(1, physArr.at(1), 'physician', component.physiciansTemplate);

        expect(pastedValue.PrimaryPhysicianFlag).toBeTrue();
      });

      it('should count a target row carrying a primary flag, since hasValue treats it as populated', () => {
        // a flag of true makes hasValue(row) true, so pasteItem inserts after it rather than overwriting it
        const physArr = buildPhysiciansArray([
          { OID: 1, Name: 'Dr. A', Code: 'A', Primary: false },
          { OID: 0, Name: '', Code: '', Primary: true },
        ]);
        component.theForm.setControl('Physicians', physArr);
        component.clipboard['physician'] = formBuilder.group({
          Physicians: [{ OID: 2, Name: 'Dr. B', Code: 'B' }],
          PrimaryPhysicianFlag: [true],
        });
        let pastedValue: any;
        spyOn(component, 'pasteItem').and.callFake(() => {
          pastedValue = component.clipboard['physician'].value;
        });

        component.pastePhysician(1, physArr.at(1), 'physician', component.physiciansTemplate);

        expect(pastedValue.PrimaryPhysicianFlag).toBeFalse();
      });

      it('should count a populated primary target row, since the paste is inserted after it', () => {
        const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: true }, blankRow]);
        component.theForm.setControl('Physicians', physArr);
        component.copyItem(0, physArr.at(0), 'physician');
        let pastedValue: any;
        spyOn(component, 'pasteItem').and.callFake(() => {
          pastedValue = component.clipboard['physician'].value;
        });

        component.pastePhysician(0, physArr.at(0), 'physician', component.physiciansTemplate);

        expect(pastedValue.PrimaryPhysicianFlag).toBeFalse();
      });

      it('should restore the original clipboard entry even when pasteItem throws', () => {
        const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: true }, blankRow]);
        component.theForm.setControl('Physicians', physArr);
        component.copyItem(0, physArr.at(0), 'physician');
        const copied = component.clipboard['physician'];
        spyOn(component, 'pasteItem').and.throwError('paste failed');

        expect(() =>
          component.pastePhysician(1, physArr.at(1), 'physician', component.physiciansTemplate)
        ).toThrowError('paste failed');

        expect(component.clipboard['physician']).toBe(copied);
        expect(component.clipboard['physician'].value.PrimaryPhysicianFlag).toBeTrue();
      });
    });

    it('should handle empty Physicians array', () => {
      const pasteItemSpy = spyOn(component, 'pasteItem').and.callFake(() => {});
      component.pastePhysician(0, 'test', 'test', component.physiciansTemplate);
      expect(pasteItemSpy).toHaveBeenCalled();
    });
  });

  // ─── insertPhysicianRow ───
  describe('insertPhysicianRow', () => {
    it('should call insertItem with physiciansTemplate', () => {
      const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: false }]);
      component.theForm.setControl('Physicians', physArr);
      const insertItemSpy = spyOn(component, 'insertItem').and.callFake(() => {});

      component.insertPhysicianRow(0, physArr.at(0));

      expect(insertItemSpy).toHaveBeenCalledWith(0, physArr.at(0), component.physiciansTemplate);
    });

    it('should handle rows where Physicians is a string type after insertion', () => {
      const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: false }]);
      component.theForm.setControl('Physicians', physArr);
      spyOn(component, 'insertItem').and.callFake(() => {
        physArr.push(formBuilder.group({ Physicians: [''], PrimaryPhysicianFlag: [''] }));
      });

      expect(() => component.insertPhysicianRow(0, physArr.at(0))).not.toThrow();
    });
  });

  // ─── deletePhysicianRow ───
  describe('deletePhysicianRow', () => {
    it('should call removeItem when functionCode is not REGI and array length > 1', () => {
      const physArr = buildPhysiciansArray([
        { OID: 1, Name: 'Dr. A', Code: 'A', Primary: false },
        { OID: 2, Name: 'Dr. B', Code: 'B', Primary: false },
      ]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'AUR' as any;
      const removeItemSpy = spyOn(component, 'removeItem').and.callFake(() => true);

      component.deletePhysicianRow(0, physArr.at(0));

      expect(removeItemSpy).toHaveBeenCalledWith(0, physArr.at(0), component.physiciansTemplate);
    });

    it('should not call removeItem when functionCode is REGI', () => {
      const physArr = buildPhysiciansArray([
        { OID: 1, Name: 'Dr. A', Code: 'A', Primary: false },
        { OID: 2, Name: 'Dr. B', Code: 'B', Primary: false },
      ]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'REGI' as any;
      const removeItemSpy = spyOn(component, 'removeItem').and.callFake(() => true);

      component.deletePhysicianRow(0, physArr.at(0));

      expect(removeItemSpy).not.toHaveBeenCalled();
    });

    it('should not call removeItem when array length is 1', () => {
      const physArr = buildPhysiciansArray([{ OID: 1, Name: 'Dr. A', Code: 'A', Primary: false }]);
      component.theForm.setControl('Physicians', physArr);
      component.functionCode = 'AUR' as any;
      const removeItemSpy = spyOn(component, 'removeItem').and.callFake(() => true);

      component.deletePhysicianRow(0, physArr.at(0));

      expect(removeItemSpy).not.toHaveBeenCalled();
    });
  });

  // ─── toggleViewMoreLessPhysicianButton ───
  describe('toggleViewMoreLessPhysicianButton', () => {
    it('should toggle isPhysiciansTabBtnClicked and emit the new value', () => {
      const emitSpy = spyOn(component.viewMoreLessPhysiciansBtnClicked, 'emit');

      component.isPhysiciansTabBtnClicked = true;
      component.toggleViewMoreLessPhysicianButton();
      expect(component.isPhysiciansTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);

      component.isPhysiciansTabBtnClicked = false;
      component.toggleViewMoreLessPhysicianButton();
      expect(component.isPhysiciansTabBtnClicked).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith(true);
    });
  });

  // ─── toggleViewMoreLessDirectivesButton ───
  describe('toggleViewMoreLessDirectivesButton', () => {
    it('should toggle isDirectivesTabBtnClicked and emit the new value', () => {
      const emitSpy = spyOn(component.viewMoreLessDirectivesBtnClicked, 'emit');

      component.isDirectivesTabBtnClicked = true;
      component.toggleViewMoreLessDirectivesButton();
      expect(component.isDirectivesTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);

      component.isDirectivesTabBtnClicked = false;
      component.toggleViewMoreLessDirectivesButton();
      expect(component.isDirectivesTabBtnClicked).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith(true);
    });
  });

  // ─── setPhysicianTabGridLength ───
  describe('setPhysicianTabGridLength', () => {
    it('should set physiciansGridLength and reset btn when length equals intialNumofRows and btn is clicked', () => {
      const physArr = buildPhysiciansArray([
        { OID: 1, Name: 'A', Code: 'A', Primary: false },
        { OID: 2, Name: 'B', Code: 'B', Primary: false },
        { OID: 3, Name: 'C', Code: 'C', Primary: false },
      ]);
      component.theForm.setControl('Physicians', physArr);
      component.isPhysiciansTabBtnClicked = true;
      component.intialNumofRows = 3;
      const emitSpy = spyOn(component.viewMoreLessPhysiciansBtnClicked, 'emit');

      component.setPhysicianTabGridLength();

      expect(component.physiciansGridLength).toEqual(3);
      expect(component.isPhysiciansTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });

    it('should not reset btn when grid length differs from intialNumofRows', () => {
      const physArr = buildPhysiciansArray([
        { OID: 1, Name: 'A', Code: 'A', Primary: false },
        { OID: 2, Name: 'B', Code: 'B', Primary: false },
        { OID: 3, Name: 'C', Code: 'C', Primary: false },
        { OID: 4, Name: 'D', Code: 'D', Primary: false },
      ]);
      component.theForm.setControl('Physicians', physArr);
      component.isPhysiciansTabBtnClicked = true;
      component.intialNumofRows = 3;
      const emitSpy = spyOn(component.viewMoreLessPhysiciansBtnClicked, 'emit');

      component.setPhysicianTabGridLength();

      expect(component.physiciansGridLength).toEqual(4);
      expect(component.isPhysiciansTabBtnClicked).toBeTrue();
      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('should not reset when isPhysiciansTabBtnClicked is false even if lengths match', () => {
      const physArr = buildPhysiciansArray([
        { OID: 1, Name: 'A', Code: 'A', Primary: false },
        { OID: 2, Name: 'B', Code: 'B', Primary: false },
        { OID: 3, Name: 'C', Code: 'C', Primary: false },
      ]);
      component.theForm.setControl('Physicians', physArr);
      component.isPhysiciansTabBtnClicked = false;
      component.intialNumofRows = 3;
      const emitSpy = spyOn(component.viewMoreLessPhysiciansBtnClicked, 'emit');

      component.setPhysicianTabGridLength();

      expect(emitSpy).not.toHaveBeenCalled();
    });
  });

  // ─── setDirectivesTabGridLength ───
  describe('setDirectivesTabGridLength', () => {
    it('should set directivesGridLength and reset btn when length equals intialNumofRows and btn is clicked', () => {
      const dirArr = buildDirectivesArray([
        { OID: 1, Name: 'D1', Code: 'D1', Location: '', Designee: '' },
        { OID: 2, Name: 'D2', Code: 'D2', Location: '', Designee: '' },
        { OID: 3, Name: 'D3', Code: 'D3', Location: '', Designee: '' },
      ]);
      component.theForm.setControl('AdvanceDirective', dirArr);
      component.isDirectivesTabBtnClicked = true;
      component.intialNumofRows = 3;
      const emitSpy = spyOn(component.viewMoreLessDirectivesBtnClicked, 'emit');

      component.setDirectivesTabGridLength();

      expect(component.directivesGridLength).toEqual(3);
      expect(component.isDirectivesTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });

    it('should not reset btn when grid length differs from intialNumofRows', () => {
      const dirArr = buildDirectivesArray([
        { OID: 1, Name: 'D1', Code: 'D1', Location: '', Designee: '' },
        { OID: 2, Name: 'D2', Code: 'D2', Location: '', Designee: '' },
      ]);
      component.theForm.setControl('AdvanceDirective', dirArr);
      component.isDirectivesTabBtnClicked = true;
      component.intialNumofRows = 3;
      const emitSpy = spyOn(component.viewMoreLessDirectivesBtnClicked, 'emit');

      component.setDirectivesTabGridLength();

      expect(component.directivesGridLength).toEqual(2);
      expect(component.isDirectivesTabBtnClicked).toBeTrue();
      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('should not reset when isDirectivesTabBtnClicked is false even if lengths match', () => {
      const dirArr = buildDirectivesArray([
        { OID: 1, Name: 'D1', Code: 'D1', Location: '', Designee: '' },
        { OID: 2, Name: 'D2', Code: 'D2', Location: '', Designee: '' },
        { OID: 3, Name: 'D3', Code: 'D3', Location: '', Designee: '' },
      ]);
      component.theForm.setControl('AdvanceDirective', dirArr);
      component.isDirectivesTabBtnClicked = false;
      component.intialNumofRows = 3;
      const emitSpy = spyOn(component.viewMoreLessDirectivesBtnClicked, 'emit');

      component.setDirectivesTabGridLength();

      expect(emitSpy).not.toHaveBeenCalled();
    });
  });
});
