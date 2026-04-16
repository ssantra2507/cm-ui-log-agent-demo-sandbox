import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CrosstabSidebarComponent } from './crosstab-sidebar.component';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, Subject } from 'rxjs';
import { CrossTabObj } from 'src/cm-model/sidebarComments';
import { CrossTabFormData } from 'src/cm-model/crosstab-form';
import { signal } from '@angular/core';
import { CoreService as ApiCoreService, SmarTrackCompileCrossTab } from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('CrosstabSidebarComponent', () => {
  let component: CrosstabSidebarComponent;
  let fixture: ComponentFixture<CrosstabSidebarComponent>;
  let mockSidebarService: jasmine.SpyObj<SidebarCommentsService>;
  let crossTabDetailsSubject: BehaviorSubject<CrossTabObj | null>;
  let sidebarStatusSubject: BehaviorSubject<boolean>;
  let crossTabCloseRequestSubject: Subject<void>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  const createCrossTab = (
    type: string,
    entries: Array<{ CrossTabDictEntry?: any; CrossTabEntry?: string }> = []
  ): SmarTrackCompileCrossTab => ({
    CrossTabCount: '1',
    CrossTabType: type,
    CrossTabVar: { OID: 1, Name: 'Test Var', Code: 'TV' },
    CrossTabDict: { OID: 1, Name: 'Test Dict', Code: 'TD' },
    CrossTabDictNumber: 'None',
    CrossTabEntries: entries,
    CrossTabSetItems: [
      { InternalValue: 'val1', ExternalValue: 'Value 1' },
      { InternalValue: 'val2', ExternalValue: 'Value 2' },
    ],
  });

  const buildCrossTabData = (
    crossTabs: SmarTrackCompileCrossTab[],
    componentState?: Record<string, unknown>
  ): CrossTabObj => ({
    profileOID: 100,
    profileName: 'Test Profile',
    crossTabs,
    componentState,
  });

  beforeEach(async () => {
    crossTabDetailsSubject = new BehaviorSubject<CrossTabObj | null>(null);
    sidebarStatusSubject = new BehaviorSubject<boolean>(false);
    crossTabCloseRequestSubject = new Subject<void>();

    mockSidebarService = jasmine.createSpyObj('SidebarCommentsService', [
      'getCrossTabSidebarStatus',
      'getCrossTabDetails',
      'setCrossTabSidebarStatus',
      'setCrossTabDetails',
    ]);
    mockSidebarService.getCrossTabSidebarStatus.and.returnValue(sidebarStatusSubject.asObservable());
    mockSidebarService.getCrossTabDetails.and.returnValue(crossTabDetailsSubject.asObservable());
    (mockSidebarService as any).crossTabCheckedCount = signal(0);
    (mockSidebarService as any).crossTabCloseRequest$ = crossTabCloseRequestSubject.asObservable();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as any).onHide = new Subject();

    await TestBed.configureTestingModule({
      imports: [CrosstabSidebarComponent, ReactiveFormsModule],
      providers: [
        { provide: SidebarCommentsService, useValue: mockSidebarService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ApiCoreService, useValue: {} },
        { provide: DictionaryService, useValue: {} },
        { provide: HelpService, useValue: {} },
        { provide: BsModalRef, useValue: {} },
        Utilities,
      ],
    })
      .overrideComponent(CrosstabSidebarComponent, {
        add: { providers: [{ provide: BsModalService, useValue: mockModalService }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(CrosstabSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with sidebar hidden', () => {
    expect(component.showSidebar).toBeFalse();
  });

  it('should close sidebar when closeSidebar is called with no validation errors', () => {
    component.closeSidebar();
    expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
  });

  it('should not close sidebar when there are FTX validation errors', () => {
    crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
    component.ftxErrorMessage[0] = 'Duplicate entries found';
    component.closeSidebar();
    expect(mockSidebarService.setCrossTabSidebarStatus).not.toHaveBeenCalled();
  });

  it('should not close sidebar when there are SET validation errors', () => {
    component.setErrorMessage[0] = 'This value has already been selected';
    component.closeSidebar();
    expect(mockSidebarService.setCrossTabSidebarStatus).not.toHaveBeenCalled();
  });

  it('should detect validation errors correctly', () => {
    expect(component.hasValidationErrors()).toBeFalse();

    // FTX errors are only detected when an ftxInputControl exists at that index
    crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
    component.ftxErrorMessage[0] = 'Duplicate entries found';
    expect(component.hasValidationErrors()).toBeTrue();

    delete component.ftxErrorMessage[0];
    component.setErrorMessage[1] = 'Error message';
    expect(component.hasValidationErrors()).toBeTrue();
  });

  it('should detect FTX invalidCacheCharacters validation errors', () => {
    crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
    const control = component.getFTXInputControl(0);
    control.setErrors({ invalidCacheCharacters: true });

    expect(component.hasValidationErrors()).toBeTrue();
  });

  it('should close sidebar when close request is received and no errors', () => {
    crossTabCloseRequestSubject.next();
    expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
  });

  it('should not close sidebar when close request is received with errors', () => {
    crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
    component.ftxErrorMessage[0] = 'Error';
    crossTabCloseRequestSubject.next();
    expect(mockSidebarService.setCrossTabSidebarStatus).not.toHaveBeenCalled();
  });

  describe('focusOnFirstError', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));
    });

    it('should focus on first FTX error when FTX has error', fakeAsync(() => {
      component.ftxErrorMessage[0] = 'Duplicate entries found';
      spyOn(document, 'querySelector').and.returnValue({
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          focus: jasmine.createSpy('focus'),
        }),
      } as any);

      component.focusOnFirstError();
      tick(200);

      expect(document.querySelector).toHaveBeenCalledWith('#ftx-input-0');
    }));

    it('should focus on first SET error when only SET has error', fakeAsync(() => {
      component.setErrorMessage[1] = 'This value has already been selected';
      spyOn(document, 'querySelector').and.returnValue({
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        focus: jasmine.createSpy('focus'),
      } as any);

      component.focusOnFirstError();
      tick(200);

      expect(document.querySelector).toHaveBeenCalledWith('#set-dropdown-1');
    }));

    it('should expand collapsed FTX item before focusing', () => {
      component.toggleFTXExpansion(0); // Collapse it
      component.ftxErrorMessage[0] = 'Error';

      spyOn(document, 'querySelector').and.returnValue(null);

      component.focusOnFirstError();

      expect(component.isFTXExpanded(0)).toBeTrue();
    });

    it('should expand collapsed SET item before focusing', () => {
      component.toggleSETExpansion(1); // Collapse it
      component.setErrorMessage[1] = 'Error';

      spyOn(document, 'querySelector').and.returnValue(null);

      component.focusOnFirstError();

      expect(component.isSETExpanded(1)).toBeTrue();
    });

    it('should prioritize FTX errors over SET errors', fakeAsync(() => {
      component.ftxErrorMessage[0] = 'FTX Error';
      component.setErrorMessage[1] = 'SET Error';

      spyOn(document, 'querySelector').and.returnValue({
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          focus: jasmine.createSpy('focus'),
        }),
      } as any);

      component.focusOnFirstError();
      tick(200);

      expect(document.querySelector).toHaveBeenCalledWith('#ftx-input-0');
    }));

    it('should handle FTX control error (invalidCacheCharacters)', fakeAsync(() => {
      const control = component.getFTXInputControl(0);
      control.setErrors({ invalidCacheCharacters: true });

      spyOn(document, 'querySelector').and.returnValue({
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          focus: jasmine.createSpy('focus'),
        }),
      } as any);

      component.focusOnFirstError();
      tick(200);

      expect(document.querySelector).toHaveBeenCalledWith('#ftx-input-0');
    }));
  });

  describe('sidebar status subscription', () => {
    it('should update showSidebar when status changes to true', () => {
      sidebarStatusSubject.next(true);
      expect(component.showSidebar).toBeTrue();
    });

    it('should update showSidebar when status changes to false', () => {
      sidebarStatusSubject.next(true);
      sidebarStatusSubject.next(false);
      expect(component.showSidebar).toBeFalse();
    });
  });

  describe('crosstab data subscription', () => {
    it('should populate form when crosstab data is received', () => {
      const data = buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]);
      crossTabDetailsSubject.next(data);

      expect(component.isDataReady).toBeTrue();
      expect(component.crossTabs.length).toBe(2);
    });

    it('should not set isDataReady when data has no profileOID', () => {
      crossTabDetailsSubject.next({ crossTabs: [createCrossTab('FTX')] } as CrossTabObj);
      expect(component.isDataReady).toBeFalse();
    });

    it('should restore state from componentState when present', () => {
      const formData: Record<string, CrossTabFormData & { draftInputValue?: string; isExpanded?: boolean }> = {
        crossTab_0: {
          CrossTabCount: '1',
          CrossTabType: 'FTX',
          CrossTabEntries: [{ CrossTabEntry: '=hello' }],
          isSelected: true,
          draftInputValue: 'draft text',
          isExpanded: true,
        },
      };

      const data = buildCrossTabData([createCrossTab('FTX')], { formData });

      crossTabDetailsSubject.next(data);

      expect(component.isDataReady).toBeTrue();
      expect(component.isExpanded(0)).toBeTrue();
      expect(component.getFTXInputControl(0).value).toBe('draft text');
    });
  });

  describe('populateForm via data subscription', () => {
    it('should create form controls for each crosstab', () => {
      crossTabDetailsSubject.next(
        buildCrossTabData([createCrossTab('FTX'), createCrossTab('DICT'), createCrossTab('SET')])
      );

      expect(component.getCrossTabFormData(0)).toBeTruthy();
      expect(component.getCrossTabFormData(1)).toBeTruthy();
      expect(component.getCrossTabFormData(2)).toBeTruthy();
    });

    it('should create FTX input controls for FTX type crosstabs', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));

      expect(component.getFTXInputControl(0)).toBeTruthy();
    });

    it('should not create FTX input controls for non-FTX types', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('SET')]));

      expect(component.getFTXInputControl(0)).toBeUndefined();
    });

    it('should expand FTX items with no entries by default', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
      expect(component.isExpanded(0)).toBeTrue();
    });

    it('should expand SET items with no entries by default', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('SET')]));
      expect(component.isExpanded(0)).toBeTrue();
    });

    it('should not expand DICT items by default', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('DICT')]));
      expect(component.isExpanded(0)).toBeFalse();
    });

    it('should not expand FTX items that already have entries', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX', [{ CrossTabEntry: '=test' }])]));
      expect(component.isExpanded(0)).toBeFalse();
    });

    it('should set all items as selected by default', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));
      expect(component.getIsSelected(0)).toBeTrue();
      expect(component.getIsSelected(1)).toBeTrue();
    });
  });

  describe('computeDescription (via refreshDescription)', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(
        buildCrossTabData([createCrossTab('DICT'), createCrossTab('FTX'), createCrossTab('SET')])
      );
    });

    it('should show "No Crosstab variable selected" when no entries', () => {
      // DICT with no entries
      expect(component['crossTabDescriptions'][0]).toBe('No Crosstab variable selected');
    });

    it('should show "No Crosstab variable selected" for FTX with no entries', () => {
      expect(component['crossTabDescriptions'][1]).toBe('No Crosstab variable selected');
    });

    it('should show "No Crosstab variable selected" for SET with no entries', () => {
      expect(component['crossTabDescriptions'][2]).toBe('No Crosstab variable selected');
    });

    it('should show "1 Crosstab variable selected" for 1 entry', () => {
      crossTabDetailsSubject.next(
        buildCrossTabData([createCrossTab('DICT', [{ CrossTabDictEntry: { OID: 1, Name: 'A', Code: 'A' } }])])
      );
      expect(component['crossTabDescriptions'][0]).toBe('1 Crosstab variable selected');
    });

    it('should show "3 Crosstab variables selected" for 3 entries', () => {
      crossTabDetailsSubject.next(
        buildCrossTabData([
          createCrossTab('DICT', [
            { CrossTabDictEntry: { OID: 1, Name: 'A', Code: 'A' } },
            { CrossTabDictEntry: { OID: 2, Name: 'B', Code: 'B' } },
            { CrossTabDictEntry: { OID: 3, Name: 'C', Code: 'C' } },
          ]),
        ])
      );
      expect(component['crossTabDescriptions'][0]).toBe('3 Crosstab variables selected');
    });

    it('should show "Not included in the report" when unchecked', () => {
      component.onCheckboxChange(0, { detail: false } as CustomEvent);
      expect(component['crossTabDescriptions'][0]).toBe('Not included in the report');
    });
  });

  describe('onCheckboxChange', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
    });

    it('should update isSelected to false when unchecked', () => {
      component.onCheckboxChange(0, { detail: false } as CustomEvent);
      expect(component.getIsSelected(0)).toBeFalse();
    });

    it('should update isSelected to true when checked', () => {
      component.onCheckboxChange(0, { detail: false } as CustomEvent);
      component.onCheckboxChange(0, { detail: true } as CustomEvent);
      expect(component.getIsSelected(0)).toBeTrue();
    });

    it('should collapse item when unchecked and currently expanded', () => {
      expect(component.isExpanded(0)).toBeTrue();
      component.onCheckboxChange(0, { detail: false } as CustomEvent);
      expect(component.isExpanded(0)).toBeFalse();
    });

    it('should update checked count in service', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));
      expect(mockSidebarService.crossTabCheckedCount()).toBe(2);

      component.onCheckboxChange(0, { detail: false } as CustomEvent);
      expect(mockSidebarService.crossTabCheckedCount()).toBe(1);
    });
  });

  describe('toggleExpand', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('DICT')]));
    });

    it('should toggle expanded state', () => {
      expect(component.isExpanded(0)).toBeFalse();
      component.toggleExpand(0);
      expect(component.isExpanded(0)).toBeTrue();
      component.toggleExpand(0);
      expect(component.isExpanded(0)).toBeFalse();
    });

    it('should toggle FTX expansion via convenience method', () => {
      component.toggleFTXExpansion(0);
      expect(component.isFTXExpanded(0)).toBeTrue();
    });

    it('should toggle SET expansion via convenience method', () => {
      component.toggleSETExpansion(0);
      expect(component.isSETExpanded(0)).toBeTrue();
    });
  });

  describe('addFTXEntry', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
    });

    it('should add a free text entry', () => {
      component.getFTXInputControl(0).setValue('hello world');
      component.addFTXEntry(0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(1);
      expect(formData!.CrossTabEntries[0].CrossTabEntry).toBe('=hello world');
    });

    it('should clear input after adding', () => {
      component.getFTXInputControl(0).setValue('test');
      component.addFTXEntry(0);
      expect(component.getFTXInputControl(0).value).toBe('');
    });

    it('should trim whitespace from input', () => {
      component.getFTXInputControl(0).setValue('  trimmed  ');
      component.addFTXEntry(0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries[0].CrossTabEntry).toBe('=trimmed');
    });

    it('should not add empty input', () => {
      component.getFTXInputControl(0).setValue('');
      component.addFTXEntry(0);

      expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(0);
    });

    it('should not add whitespace-only input', () => {
      component.getFTXInputControl(0).setValue('   ');
      component.addFTXEntry(0);

      expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(0);
    });

    it('should reject duplicate entries (case-sensitive)', () => {
      component.getFTXInputControl(0).setValue('hello');
      component.addFTXEntry(0);

      component.getFTXInputControl(0).setValue('hello');
      component.addFTXEntry(0);

      expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(1);
      expect(component['ftxErrorMessage'][0]).toBe('Duplicate entries found');
    });

    it('should allow multiple unique entries', () => {
      component.getFTXInputControl(0).setValue('first');
      component.addFTXEntry(0);
      component.getFTXInputControl(0).setValue('second');
      component.addFTXEntry(0);
      component.getFTXInputControl(0).setValue('third');
      component.addFTXEntry(0);

      expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(3);
    });
  });

  describe('addSETEntry', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('SET')]));
    });

    it('should add a SET entry from dropdown selection', () => {
      component.onSETDropdownChange(0, { detail: 'val1' } as CustomEvent);
      component.addSETEntry(0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(1);
      expect(formData!.CrossTabEntries[0].CrossTabEntry).toBe('val1');
    });

    it('should clear dropdown selection after adding', () => {
      component.onSETDropdownChange(0, { detail: 'val1' } as CustomEvent);
      component.addSETEntry(0);
      expect(component['setInputValue'][0]).toBe('');
    });

    it('should show error when no value selected', () => {
      component.addSETEntry(0);
      expect(component['setErrorMessage'][0]).toBe('Please select a value');
    });

    it('should reject duplicate SET entries (case-insensitive)', () => {
      component.onSETDropdownChange(0, { detail: 'val1' } as CustomEvent);
      component.addSETEntry(0);

      component.onSETDropdownChange(0, { detail: 'val1' } as CustomEvent);
      component.addSETEntry(0);

      expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(1);
      expect(component['setErrorMessage'][0]).toBe('This value has already been selected');
    });
  });

  describe('onSETDropdownChange', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('SET')]));
    });

    it('should update setInputValue with selected value', () => {
      component.onSETDropdownChange(0, { detail: 'val2' } as CustomEvent);
      expect(component['setInputValue'][0]).toBe('val2');
    });

    it('should clear error message on change', () => {
      component['setErrorMessage'][0] = 'some error';
      component.onSETDropdownChange(0, { detail: 'val1' } as CustomEvent);
      expect(component['setErrorMessage'][0]).toBe('');
    });
  });

  describe('removeEntry', () => {
    it('should remove FTX entry at specified index', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));

      component.getFTXInputControl(0).setValue('first');
      component.addFTXEntry(0);
      component.getFTXInputControl(0).setValue('second');
      component.addFTXEntry(0);

      component.removeEntry(0, 0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(1);
      expect(formData!.CrossTabEntries[0].CrossTabEntry).toBe('=second');
    });

    it('should remove SET entry at specified index', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('SET')]));

      component.onSETDropdownChange(0, { detail: 'val1' } as CustomEvent);
      component.addSETEntry(0);
      component.onSETDropdownChange(0, { detail: 'val2' } as CustomEvent);
      component.addSETEntry(0);

      component.removeEntry(0, 0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(1);
      expect(formData!.CrossTabEntries[0].CrossTabEntry).toBe('val2');
    });

    it('should clear error messages on removal', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));

      component.getFTXInputControl(0).setValue('test');
      component.addFTXEntry(0);
      component['ftxErrorMessage'][0] = 'some error';
      component['setErrorMessage'][0] = 'some error';

      component.removeEntry(0, 0);

      expect(component['ftxErrorMessage'][0]).toBe('');
      expect(component['setErrorMessage'][0]).toBe('');
    });
  });

  describe('getSetDropdownOptions', () => {
    it('should convert SelectItem array to ISymplDropdownOption format', () => {
      const options = component.getSetDropdownOptions([
        { InternalValue: 'val1', ExternalValue: 'Value 1' },
        { InternalValue: 'val2', ExternalValue: 'Value 2' },
      ]);

      expect(options.length).toBe(2);
      expect(options[0]).toEqual({ key: 'val1', text: 'Value 1' });
      expect(options[1]).toEqual({ key: 'val2', text: 'Value 2' });
    });

    it('should return empty array for undefined input', () => {
      expect(component.getSetDropdownOptions(undefined)).toEqual([]);
    });

    it('should return empty array for empty array input', () => {
      expect(component.getSetDropdownOptions([])).toEqual([]);
    });

    it('should use InternalValue as fallback text when ExternalValue is missing', () => {
      const options = component.getSetDropdownOptions([{ InternalValue: 'val1' }]);
      expect(options[0].text).toBe('val1');
    });
  });

  describe('getSETDisplayText', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('SET')]));
    });

    it('should return ExternalValue for matching InternalValue', () => {
      expect(component.getSETDisplayText(0, 'val1')).toBe('Value 1');
    });

    it('should return InternalValue when no match found', () => {
      expect(component.getSETDisplayText(0, 'unknown')).toBe('unknown');
    });

    it('should return InternalValue when crossTab has no set items', () => {
      crossTabDetailsSubject.next(buildCrossTabData([{ CrossTabType: 'SET' }]));
      expect(component.getSETDisplayText(0, 'val1')).toBe('val1');
    });
  });

  describe('getSelectedCrossTabsForAPI', () => {
    it('should return only selected crosstabs without isSelected field', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));

      component.onCheckboxChange(1, { detail: false } as CustomEvent);

      const result = component.getSelectedCrossTabsForAPI();
      expect(result.length).toBe(1);
      expect((result[0] as any).isSelected).toBeUndefined();
    });
  });

  describe('getAllCrossTabsForAPI', () => {
    it('should return all crosstabs without isSelected field', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));

      component.onCheckboxChange(1, { detail: false } as CustomEvent);

      const result = component.getAllCrossTabsForAPI();
      expect(result.length).toBe(2);
      result.forEach((item) => {
        expect((item as any).isSelected).toBeUndefined();
      });
    });
  });

  describe('getStateForStorage / restoreStateFromStorage', () => {
    it('should save and restore complete component state', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));

      // Set up state - FTX starts expanded (no entries), so it's currently true
      component.getFTXInputControl(0).setValue('unsaved input');
      component.onSETDropdownChange(1, { detail: 'val2' } as CustomEvent);
      // SET starts expanded too (no entries), collapse it to test restore
      component.toggleExpand(1);

      // Save state
      const state = component.getStateForStorage();
      const savedFormData = state['formData'] as Record<string, any>;

      // Draft values and expansion state should be folded into formData
      expect(savedFormData['crossTab_0'].draftInputValue).toBe('unsaved input');
      expect(savedFormData['crossTab_0'].isExpanded).toBeTrue();
      expect(savedFormData['crossTab_1'].draftInputValue).toBe('val2');
      expect(savedFormData['crossTab_1'].isExpanded).toBeFalse();

      // Reset component by pushing new data with saved state
      const data = buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')], state);
      crossTabDetailsSubject.next(data);

      // Verify restored state
      expect(component.getFTXInputControl(0).value).toBe('unsaved input');
      expect(component['setInputValue'][1]).toBe('val2');
      expect(component.isExpanded(0)).toBeTrue();
      expect(component.isExpanded(1)).toBeFalse();
    });

    it('should save and restore checked count via formData', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));
      component.onCheckboxChange(1, { detail: false } as CustomEvent);

      const state = component.getStateForStorage();

      // Reset and restore
      const data = buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')], state);
      crossTabDetailsSubject.next(data);

      expect(mockSidebarService.crossTabCheckedCount()).toBe(1);
    });

    it('should save FTX draft values for multiple FTX controls', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('FTX')]));

      component.getFTXInputControl(0).setValue('text A');
      component.getFTXInputControl(1).setValue('text B');

      const state = component.getStateForStorage();
      const savedFormData = state['formData'] as Record<string, any>;

      expect(savedFormData['crossTab_0'].draftInputValue).toBe('text A');
      expect(savedFormData['crossTab_1'].draftInputValue).toBe('text B');
    });

    it('should handle restoring empty state gracefully', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
      component.restoreStateFromStorage(null as any);
      // Should not throw
      expect(component).toBeTruthy();
    });

    it('should handle restoring state without draftInputValue', () => {
      const formData: Record<string, CrossTabFormData> = {
        crossTab_0: {
          CrossTabCount: '1',
          CrossTabType: 'FTX',
          CrossTabEntries: [],
          isSelected: true,
        },
      };

      const data = buildCrossTabData([createCrossTab('FTX')], { formData });
      crossTabDetailsSubject.next(data);

      // FTX input should be empty (default) when draftInputValue not set
      expect(component.getFTXInputControl(0).value).toBe('');
    });
  });

  describe('openDictionarySearch', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(
        buildCrossTabData([createCrossTab('DICT', [{ CrossTabDictEntry: { OID: 1, Name: 'Existing', Code: 'E' } }])])
      );
    });

    it('should not open modal when index is null', () => {
      component.openDictionarySearch(null as any);
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should not open modal when index is undefined', () => {
      component.openDictionarySearch(undefined);
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should not open modal when form data is missing for index', () => {
      component.openDictionarySearch(999);
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should open modal and subscribe to onHide when valid index provided', () => {
      const mockRef = { content: { selectedData: [], isClosedByXButton: true } };
      mockModalService.show.and.returnValue(mockRef as any);

      component.openDictionarySearch(0);

      expect(mockModalService.show).toHaveBeenCalled();
      expect(component['bsModalRef']).toBe(mockRef as any);
    });

    it('should clean up previous modal subscription before opening new one', () => {
      const oldSub = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      component['modalSubscription'] = oldSub;

      mockModalService.show.and.returnValue({ content: {} } as any);

      component.openDictionarySearch(0);

      expect(oldSub.unsubscribe).toHaveBeenCalled();
    });

    it('should call handleModalClose when modal hides', () => {
      const mockRef = { content: { selectedData: [{ OID: 5, Name: 'New', Code: 'N' }], isClosedByXButton: false } };
      mockModalService.show.and.returnValue(mockRef as any);

      component.openDictionarySearch(0);

      const formDataBefore = component.getCrossTabFormData(0);
      expect(formDataBefore!.CrossTabEntries.length).toBe(1);

      // Trigger onHide
      (mockModalService.onHide as Subject<any>).next(null);

      const formDataAfter = component.getCrossTabFormData(0);
      expect(formDataAfter!.CrossTabEntries.length).toBe(1);
      expect(formDataAfter!.CrossTabEntries[0].CrossTabDictEntry?.OID).toBe(5);
      expect(component['modalSubscription']).toBeNull();
    });
  });

  describe('handleModalClose', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(
        buildCrossTabData([createCrossTab('DICT', [{ CrossTabDictEntry: { OID: 1, Name: 'Existing', Code: 'E' } }])])
      );
    });

    it('should update entries when values are selected', () => {
      const selectedItems = [
        { OID: 1, Name: 'Existing', Code: 'E' },
        { OID: 2, Name: 'New Item', Code: 'N' },
      ];
      component['bsModalRef'] = { content: { selectedData: selectedItems, isClosedByXButton: false } } as any;
      component['handleModalClose'](0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(2);
    });

    it('should not update entries when modal is closed via X button', () => {
      component['bsModalRef'] = {
        content: { selectedData: [{ OID: 5, Name: 'X', Code: 'X' }], isClosedByXButton: true },
      } as any;
      component['handleModalClose'](0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(1);
      expect(formData!.CrossTabEntries[0].CrossTabDictEntry?.Name).toBe('Existing');
    });

    it('should clear entries when empty selection is confirmed', () => {
      component['bsModalRef'] = { content: { selectedData: [], isClosedByXButton: false } } as any;
      component['handleModalClose'](0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(0);
    });

    it('should merge selected values retaining existing and adding new', () => {
      const selectedItems = [
        { OID: 1, Name: 'Existing', Code: 'E' },
        { OID: 3, Name: 'Brand New', Code: 'BN' },
      ];
      component['bsModalRef'] = { content: { selectedData: selectedItems, isClosedByXButton: false } } as any;
      component['handleModalClose'](0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(2);
      expect(formData!.CrossTabEntries.some((e) => e.CrossTabDictEntry?.OID === 1)).toBeTrue();
      expect(formData!.CrossTabEntries.some((e) => e.CrossTabDictEntry?.OID === 3)).toBeTrue();
    });

    it('should remove existing items not in new selection', () => {
      // Existing has OID 1, new selection only has OID 2
      component['bsModalRef'] = {
        content: { selectedData: [{ OID: 2, Name: 'Only New', Code: 'ON' }], isClosedByXButton: false },
      } as any;
      component['handleModalClose'](0);

      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(1);
      expect(formData!.CrossTabEntries[0].CrossTabDictEntry?.OID).toBe(2);
    });

    it('should handle no content on modal ref gracefully', () => {
      component['bsModalRef'] = { content: null } as any;
      component['handleModalClose'](0);

      // Should not throw, entries unchanged
      const formData = component.getCrossTabFormData(0);
      expect(formData!.CrossTabEntries.length).toBe(1);
    });
  });

  describe('getSelectedValuesFromEntries (via generateIgnoreList)', () => {
    it('should return empty array for unknown CrossTabType', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('UNKNOWN', [{ CrossTabEntry: 'val' }])]));

      const ignoreList = component['generateIgnoreList'](0);
      expect(ignoreList.length).toBe(0);
    });

    it('should return DICT entries as DictItem array', () => {
      const dictEntries = [
        { CrossTabDictEntry: { OID: 1, Name: 'A', Code: 'A' } },
        { CrossTabDictEntry: { OID: 2, Name: 'B', Code: 'B' } },
      ];
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('DICT', dictEntries)]));

      const ignoreList = component['generateIgnoreList'](0);
      expect(ignoreList.length).toBe(2);
      expect(ignoreList[0].OID).toBe(1);
      expect(ignoreList[1].OID).toBe(2);
    });

    it('should return FTX entries as DictItem array with = prefix stripped', () => {
      crossTabDetailsSubject.next(
        buildCrossTabData([createCrossTab('FTX', [{ CrossTabEntry: '=hello' }, { CrossTabEntry: '=world' }])])
      );

      const ignoreList = component['generateIgnoreList'](0);
      expect(ignoreList.length).toBe(2);
      expect(ignoreList[0].Name).toBe('hello');
      expect(ignoreList[1].Name).toBe('world');
    });

    it('should return SET entries as DictItem array', () => {
      crossTabDetailsSubject.next(
        buildCrossTabData([createCrossTab('SET', [{ CrossTabEntry: 'val1' }, { CrossTabEntry: 'val2' }])])
      );

      const ignoreList = component['generateIgnoreList'](0);
      expect(ignoreList.length).toBe(2);
      expect(ignoreList[0].Name).toBe('val1');
    });

    it('should return RNG entries as DictItem array', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('RNG', [{ CrossTabEntry: '=1-10' }])]));

      const ignoreList = component['generateIgnoreList'](0);
      expect(ignoreList.length).toBe(1);
      expect(ignoreList[0].Name).toBe('1-10');
    });

    it('should return empty array for entries with no values', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('DICT')]));

      const ignoreList = component['generateIgnoreList'](0);
      expect(ignoreList.length).toBe(0);
    });

    it('should return empty array for invalid index', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('DICT')]));

      const ignoreList = component['generateIgnoreList'](999);
      expect(ignoreList.length).toBe(0);
    });
  });

  describe('ngOnDestroy', () => {
    it('should clean up modal subscription on destroy', () => {
      // Simulate an active modal subscription
      const mockSubscription = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      component['modalSubscription'] = mockSubscription;

      component.ngOnDestroy();

      expect(mockSubscription.unsubscribe).toHaveBeenCalled();
    });

    it('should handle destroy when no modal subscription exists', () => {
      component['modalSubscription'] = null;
      component.ngOnDestroy();
      expect(component).toBeTruthy();
    });
  });

  describe('addFTXEntry additional cases', () => {
    beforeEach(() => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
    });

    it('should not add entry when input has invalidCacheCharacters error', () => {
      const control = component.getFTXInputControl(0);
      control.setValue('test');
      control.setErrors({ invalidCacheCharacters: true });
      component.addFTXEntry(0);

      expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(0);
    });

    it('should return early when form data is missing for index', () => {
      // Create an FTX input control at index 0 but then remove the form control
      component.getFTXInputControl(0).setValue('test');
      component['crossTabForm'].removeControl('crossTab_0');

      component.addFTXEntry(0);
      // Should not throw - just returns early
      expect(component).toBeTruthy();
    });

    it('should initialize CrossTabEntries array if undefined', () => {
      // Manually set CrossTabEntries to undefined to test the guard
      const formData = component.getCrossTabFormData(0)!;
      component['crossTabForm'].get('crossTab_0')?.setValue({ ...formData, CrossTabEntries: undefined });

      component.getFTXInputControl(0).setValue('test');
      component.addFTXEntry(0);

      const updated = component.getCrossTabFormData(0);
      expect(updated!.CrossTabEntries.length).toBe(1);
    });
  });

  describe('edge cases', () => {
    it('should return false for getIsSelected with invalid index', () => {
      expect(component.getIsSelected(999)).toBeFalse();
    });

    it('should return null for getCrossTabFormData with invalid index', () => {
      expect(component.getCrossTabFormData(999)).toBeNull();
    });

    it('should return false for isExpanded with unset index', () => {
      expect(component.isExpanded(999)).toBeFalse();
    });

    it('should not add entry when FTX input is empty', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
      component.getFTXInputControl(0).setValue('');
      component.addFTXEntry(0);
      expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(0);
    });

    it('should handle addSETEntry for non-existent index gracefully', () => {
      crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('SET')]));
      component['setInputValue'][999] = 'val1';
      expect(() => component.addSETEntry(999)).not.toThrow();
    });

    it('should handle removeEntry for non-existent index gracefully', () => {
      expect(() => component.removeEntry(999, 0)).not.toThrow();
    });
  });
});
