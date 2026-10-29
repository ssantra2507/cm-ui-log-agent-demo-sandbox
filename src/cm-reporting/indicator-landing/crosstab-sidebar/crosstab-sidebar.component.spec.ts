import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CrosstabSidebarComponent } from './crosstab-sidebar.component';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { CrossTabObj } from 'src/cm-model/sidebarComments';
import { CrossTabFormData } from 'src/cm-model/crosstab-form';
import { signal } from '@angular/core';
import {
  CoreService as ApiCoreService,
  SmarTrackCompileCrossTab,
  IndicatorProfileService,
} from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('CrosstabSidebarComponent', () => {
  let component: CrosstabSidebarComponent;
  let fixture: ComponentFixture<CrosstabSidebarComponent>;
  let mockSidebarService: jasmine.SpyObj<SidebarCommentsService>;
  let crossTabDetailsSubject: BehaviorSubject<CrossTabObj | null>;
  let sidebarStatusSubject: BehaviorSubject<boolean>;
  let crossTabCloseRequestSubject: Subject<void>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockSpinnerService: jasmine.SpyObj<NgxSpinnerService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockIndicatorProfileService: jasmine.SpyObj<IndicatorProfileService>;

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
      'selectIndicatorForCrosstab',
      'applyCrosstabFromSidebar',
      'applyProviderFromSidebar',
    ]);
    mockSidebarService.getCrossTabSidebarStatus.and.returnValue(sidebarStatusSubject.asObservable());
    mockSidebarService.getCrossTabDetails.and.returnValue(crossTabDetailsSubject.asObservable());
    (mockSidebarService as any).crossTabCheckedCount = signal(0);
    (mockSidebarService as any).crossTabCloseRequest$ = crossTabCloseRequestSubject.asObservable();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as any).onHide = new Subject();

    mockSpinnerService = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'successToast']);
    mockIndicatorProfileService = jasmine.createSpyObj('IndicatorProfileService', ['smarTrackCompileGINDSummaryGet']);

    await TestBed.configureTestingModule({
      imports: [CrosstabSidebarComponent, ReactiveFormsModule],
      providers: [
        { provide: SidebarCommentsService, useValue: mockSidebarService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ApiCoreService, useValue: {} },
        { provide: DictionaryService, useValue: {} },
        { provide: HelpService, useValue: {} },
        { provide: BsModalRef, useValue: {} },
        { provide: IndicatorProfileService, useValue: mockIndicatorProfileService },
        { provide: NgxSpinnerService, useValue: mockSpinnerService },
        { provide: ToastNotificationService, useValue: mockToastService },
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

  describe('Provider and Indicator Selection', () => {
    describe('isShowingIndicators', () => {
      it('should return true when crossTab type is INDICATOR', () => {
        const indicatorCrossTab = { ...createCrossTab('FTX'), CrossTabType: 'INDICATOR' };
        crossTabDetailsSubject.next(buildCrossTabData([indicatorCrossTab]));
        expect(component.isShowingIndicators()).toBeTrue();
      });

      it('should return true when crossTab type is PROVIDER', () => {
        const providerCrossTab = { ...createCrossTab('FTX'), CrossTabType: 'PROVIDER' };
        crossTabDetailsSubject.next(buildCrossTabData([providerCrossTab]));
        expect(component.isShowingIndicators()).toBeTrue();
      });

      it('should return false when crossTab type is not INDICATOR or PROVIDER', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
        expect(component.isShowingIndicators()).toBeFalse();
      });

      it('should return false when no crossTabs exist', () => {
        crossTabDetailsSubject.next(buildCrossTabData([]));
        expect(component.isShowingIndicators()).toBeFalse();
      });
    });

    describe('isProviderMode', () => {
      it('should return true when crossTab type is PROVIDER', () => {
        const providerCrossTab = { ...createCrossTab('FTX'), CrossTabType: 'PROVIDER' };
        crossTabDetailsSubject.next(buildCrossTabData([providerCrossTab]));
        expect(component.isProviderMode()).toBeTrue();
      });

      it('should return false when crossTab type is not PROVIDER', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
        expect(component.isProviderMode()).toBeFalse();
      });

      it('should return false when no crossTabs exist', () => {
        crossTabDetailsSubject.next(buildCrossTabData([]));
        expect(component.isProviderMode()).toBeFalse();
      });
    });

    describe('getSidebarHeaderTitle', () => {
      it('should return "Provider graph" when in provider mode and showing provider items view', () => {
        const providerCrossTab = { ...createCrossTab('FTX'), CrossTabType: 'PROVIDER' };
        crossTabDetailsSubject.next(buildCrossTabData([providerCrossTab]));
        component['showProviderItemsView'] = true;
        expect(component.getSidebarHeaderTitle()).toBe('Provider graph');
      });

      it('should return "Crosstab graph" when not in provider mode and showing crosstab items view', () => {
        const indicatorCrossTab = { ...createCrossTab('FTX'), CrossTabType: 'INDICATOR' };
        crossTabDetailsSubject.next(buildCrossTabData([indicatorCrossTab]));
        component['showCrosstabItemsView'] = true;
        expect(component.getSidebarHeaderTitle()).toBe('Crosstab graph');
      });

      it('should return "Provider graph" when showing indicators in provider mode', () => {
        const providerCrossTab = { ...createCrossTab('FTX'), CrossTabType: 'PROVIDER' };
        crossTabDetailsSubject.next(buildCrossTabData([providerCrossTab]));
        expect(component.getSidebarHeaderTitle()).toBe('Provider graph');
      });

      it('should return "Crosstab variables" when not showing indicators or items view', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
        expect(component.getSidebarHeaderTitle()).toBe('Crosstab variables');
      });
    });

    describe('getSidebarTitle', () => {
      it('should return "Select an Indicator" when showing indicators', () => {
        const indicatorCrossTab = { ...createCrossTab('FTX'), CrossTabType: 'INDICATOR' };
        crossTabDetailsSubject.next(buildCrossTabData([indicatorCrossTab]));
        expect(component.getSidebarTitle()).toBe('Select an Indicator');
      });

      it('should return "Crosstab variables" when not showing indicators', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
        expect(component.getSidebarTitle()).toBe('Crosstab variables');
      });
    });

    describe('selectIndicatorRadio', () => {
      it('should set selected indicator index', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));
        component.selectIndicatorRadio(1);
        expect(component['selectedIndicatorIndex']).toBe(1);
      });
    });

    describe('selectIndicatorAndProceed', () => {
      it('should set indicator index and call service when OID exists', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.selectIndicatorAndProceed(1);
        expect(component['selectedIndicatorIndex']).toBe(1);
        expect(mockSidebarService.selectIndicatorForCrosstab).toHaveBeenCalledWith(1);
      });

      it('should not call service when OID is missing', () => {
        const crossTab = { ...createCrossTab('FTX'), CrossTabVar: { OID: 0, Name: 'Test', Code: 'T' } };
        crossTabDetailsSubject.next(buildCrossTabData([crossTab]));
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.selectIndicatorAndProceed(0);
        expect(mockSidebarService.selectIndicatorForCrosstab).not.toHaveBeenCalled();
      });

      it('should not call service when CrossTabVar is undefined', () => {
        const crossTab = { ...createCrossTab('FTX'), CrossTabVar: undefined };
        crossTabDetailsSubject.next(buildCrossTabData([crossTab]));
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.selectIndicatorAndProceed(0);
        expect(mockSidebarService.selectIndicatorForCrosstab).not.toHaveBeenCalled();
      });
    });

    describe('proceedToItemSelection', () => {
      it('should return early when selectedIndicatorIndex is null', () => {
        component['selectedIndicatorIndex'] = null;
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.proceedToItemSelection();
        expect(mockSidebarService.selectIndicatorForCrosstab).not.toHaveBeenCalled();
      });

      it('should call service when valid indicator index and OID exist', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX'), createCrossTab('SET')]));
        component['selectedIndicatorIndex'] = 1;
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.proceedToItemSelection();
        expect(mockSidebarService.selectIndicatorForCrosstab).toHaveBeenCalledWith(1);
      });

      it('should not call service when OID is missing', () => {
        const crossTab = { ...createCrossTab('FTX'), CrossTabVar: { OID: 0, Name: 'Test', Code: 'T' } };
        crossTabDetailsSubject.next(buildCrossTabData([crossTab]));
        component['selectedIndicatorIndex'] = 0;
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.proceedToItemSelection();
        expect(mockSidebarService.selectIndicatorForCrosstab).not.toHaveBeenCalled();
      });
    });

    describe('getIndicatorItemCount', () => {
      it('should return provider count when in provider mode', () => {
        const providerCrossTab = { ...createCrossTab('FTX'), CrossTabType: 'PROVIDER', CrossTabCount: '25' };
        crossTabDetailsSubject.next(buildCrossTabData([providerCrossTab]));
        expect(component.getIndicatorItemCount(0)).toBe('25 providers');
      });

      it('should return items count when not in provider mode', () => {
        const crossTab = { ...createCrossTab('FTX'), CrossTabCount: '15' };
        crossTabDetailsSubject.next(buildCrossTabData([crossTab]));
        expect(component.getIndicatorItemCount(0)).toBe('15 items');
      });

      it('should return "0 items" when count is not available', () => {
        const crossTab = { ...createCrossTab('FTX'), CrossTabCount: undefined };
        crossTabDetailsSubject.next(buildCrossTabData([crossTab]));
        expect(component.getIndicatorItemCount(0)).toBe('0 items');
      });
    });
  });

  describe('Crosstab Item Selection', () => {
    beforeEach(() => {
      component['crosstabItems'] = [
        { Value: 'Item A', Count: 10, OID: 1, selected: false },
        { Value: 'Item B', Count: 20, OID: 2, selected: false },
      ];
      component['filteredCrosstabItems'] = [...component['crosstabItems']];
    });

    describe('selectIndicatorForCrosstab', () => {
      it('should call service when valid formData with OID exists', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.selectIndicatorForCrosstab(0);
        expect(mockSidebarService.selectIndicatorForCrosstab).toHaveBeenCalledWith(1);
      });

      it('should not call service when formData is null', () => {
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.selectIndicatorForCrosstab(999);
        expect(mockSidebarService.selectIndicatorForCrosstab).not.toHaveBeenCalled();
      });

      it('should not call service when CrossTabVar OID is missing', () => {
        const crossTab = { ...createCrossTab('FTX'), CrossTabVar: { OID: 0, Name: 'Test', Code: 'T' } };
        crossTabDetailsSubject.next(buildCrossTabData([crossTab]));
        mockSidebarService.selectIndicatorForCrosstab.calls.reset();
        component.selectIndicatorForCrosstab(0);
        expect(mockSidebarService.selectIndicatorForCrosstab).not.toHaveBeenCalled();
      });
    });

    describe('showCrosstabItemsSelectionView', () => {
      it('should set showCrosstabItemsView to true', (done) => {
        component.showCrosstabItemsSelectionView();
        expect(component['showCrosstabItemsView']).toBeTrue();
        setTimeout(() => {
          done();
        }, 10);
      });
    });

    describe('loadCrosstabItemsForIndicator', () => {
      it('should load and initialize crosstab items', () => {
        const items = [
          { Value: 'Item X', Count: 5, OID: 10 },
          { Value: 'Item Y', Count: 15, OID: 11 },
        ];
        component.loadCrosstabItemsForIndicator(items);
        expect(component['crosstabItems'].length).toBe(2);
        expect(component['crosstabItems'][0].selected).toBeFalse();
        expect(component['filteredCrosstabItems'].length).toBe(2);
        expect(component['searchText']).toBe('');
      });

      it('should clear existing items before loading new ones', () => {
        component['crosstabItems'] = [{ Value: 'Old', Count: 1, selected: true }];
        component.loadCrosstabItemsForIndicator([{ Value: 'New', Count: 2 }]);
        expect(component['crosstabItems'].length).toBe(1);
        expect(component['crosstabItems'][0].Value).toBe('New');
      });
    });

    describe('onSearchChange', () => {
      it('should filter crosstab items by search string', () => {
        component.onSearchChange('Item A');
        expect(component['filteredCrosstabItems'].length).toBe(1);
        expect(component['filteredCrosstabItems'][0].Value).toBe('Item A');
      });

      it('should show all items when search is empty', () => {
        component.onSearchChange('');
        expect(component['filteredCrosstabItems'].length).toBe(2);
      });

      it('should handle CustomEvent with detail', () => {
        component.onSearchChange({ detail: 'Item B' } as CustomEvent);
        expect(component['filteredCrosstabItems'].length).toBe(1);
        expect(component['filteredCrosstabItems'][0].Value).toBe('Item B');
      });

      it('should handle Event with target', () => {
        const event = { target: { value: 'Item A' } } as any;
        component.onSearchChange(event);
        expect(component['filteredCrosstabItems'].length).toBe(1);
      });

      it('should be case insensitive', () => {
        component.onSearchChange('item a');
        expect(component['filteredCrosstabItems'].length).toBe(1);
      });
    });

    describe('onCrosstabItemCheckboxChange', () => {
      it('should mark item as selected when checked', () => {
        const item = component['crosstabItems'][0];
        component.onCrosstabItemCheckboxChange(item, { detail: true } as CustomEvent);
        expect(item.selected).toBeTrue();
      });

      it('should mark item as unselected when unchecked', () => {
        const item = component['crosstabItems'][0];
        item.selected = true;
        component.onCrosstabItemCheckboxChange(item, { detail: false } as CustomEvent);
        expect(item.selected).toBeFalse();
      });
    });

    describe('getSelectedCrosstabItemsCount', () => {
      it('should return count of selected items', () => {
        component['crosstabItems'][0].selected = true;
        component['crosstabItems'][1].selected = true;
        expect(component.getSelectedCrosstabItemsCount()).toBe(2);
      });

      it('should return 0 when no items selected', () => {
        expect(component.getSelectedCrosstabItemsCount()).toBe(0);
      });
    });

    describe('toggleGraphDetails', () => {
      it('should toggle graphDetailsExpanded from false to true', () => {
        component['graphDetailsExpanded'] = false;
        component.toggleGraphDetails();
        expect(component['graphDetailsExpanded']).toBeTrue();
      });

      it('should toggle graphDetailsExpanded from true to false', () => {
        component['graphDetailsExpanded'] = true;
        component.toggleGraphDetails();
        expect(component['graphDetailsExpanded']).toBeFalse();
      });
    });

    describe('goBackToIndicators', () => {
      it('should reset all state and clear items', () => {
        component['showCrosstabItemsView'] = true;
        component['showProviderItemsView'] = true;
        component['crosstabItems'] = [{ Value: 'Test', Count: 1, selected: true }];
        component['providerItems'] = [{ Value: 'Test', Count: 1, selected: true }];
        component['searchText'] = 'search';
        component['providerSearchText'] = 'provider search';
        component['selectedIndicatorData'] = { indicatorOID: 1, indicatorName: 'Test' } as any;
        component['selectedIndicatorIndex'] = 0;

        component.goBackToIndicators();

        expect(component['showCrosstabItemsView']).toBeFalse();
        expect(component['showProviderItemsView']).toBeFalse();
        expect(component['crosstabItems']).toEqual([]);
        expect(component['filteredCrosstabItems']).toEqual([]);
        expect(component['providerItems']).toEqual([]);
        expect(component['filteredProviderItems']).toEqual([]);
        expect(component['searchText']).toBe('');
        expect(component['providerSearchText']).toBe('');
        expect(component['selectedIndicatorData']).toBeNull();
        // selectedIndicatorIndex is intentionally preserved so the indicator remains highlighted
        expect(component['selectedIndicatorIndex']).toBe(0);
      });
    });

    describe('cancelCrosstabSelection', () => {
      it('should call closeSidebar', () => {
        spyOn(component, 'closeSidebar');
        component.cancelCrosstabSelection();
        expect(component.closeSidebar).toHaveBeenCalled();
      });
    });
  });

  describe('Provider Item Selection', () => {
    beforeEach(() => {
      component['providerItems'] = [
        { Value: 'Provider A', Count: 10, OID: 1, selected: false },
        { Value: 'Provider B', Count: 20, OID: 2, selected: false },
      ];
      component['filteredProviderItems'] = [...component['providerItems']];
    });

    describe('loadProviderItemsForIndicator', () => {
      it('should load provider items and initialize selection state', () => {
        const items = [
          { Value: 'Provider X', Count: 5, OID: 10 },
          { Value: 'Provider Y', Count: 15, OID: 11 },
        ];
        component.loadProviderItemsForIndicator(items);
        expect(component['providerItems'].length).toBe(2);
        expect(component['providerItems'][0].selected).toBeFalse();
        expect(component['filteredProviderItems'].length).toBe(2);
      });
    });

    describe('showProviderItemsSelectionView', () => {
      it('should show provider items view and hide crosstab view', () => {
        component.showProviderItemsSelectionView();
        expect(component['showProviderItemsView']).toBeTrue();
        expect(component['showCrosstabItemsView']).toBeFalse();
      });
    });

    describe('onProviderSearchChange', () => {
      it('should filter providers by search string', () => {
        component.onProviderSearchChange('Provider A');
        expect(component['filteredProviderItems'].length).toBe(1);
        expect(component['filteredProviderItems'][0].Value).toBe('Provider A');
      });

      it('should show all providers when search is empty', () => {
        component.onProviderSearchChange('');
        expect(component['filteredProviderItems'].length).toBe(2);
      });

      it('should handle CustomEvent with detail', () => {
        component.onProviderSearchChange({ detail: 'Provider B' } as CustomEvent);
        expect(component['filteredProviderItems'].length).toBe(1);
        expect(component['filteredProviderItems'][0].Value).toBe('Provider B');
      });

      it('should handle Event with target', () => {
        const event = { target: { value: 'Provider A' } } as any;
        component.onProviderSearchChange(event);
        expect(component['filteredProviderItems'].length).toBe(1);
      });

      it('should be case insensitive', () => {
        component.onProviderSearchChange('provider a');
        expect(component['filteredProviderItems'].length).toBe(1);
      });
    });

    describe('onProviderItemCheckboxChange', () => {
      it('should mark item as selected when checked', () => {
        const item = component['providerItems'][0];
        component.onProviderItemCheckboxChange(item, { detail: true } as CustomEvent);
        expect(item.selected).toBeTrue();
      });

      it('should mark item as unselected when unchecked', () => {
        const item = component['providerItems'][0];
        item.selected = true;
        component.onProviderItemCheckboxChange(item, { detail: false } as CustomEvent);
        expect(item.selected).toBeFalse();
      });
    });

    describe('getSelectedProviderItemsCount', () => {
      it('should return count of selected providers', () => {
        component['providerItems'][0].selected = true;
        component['providerItems'][1].selected = true;
        expect(component.getSelectedProviderItemsCount()).toBe(2);
      });

      it('should return 0 when no providers selected', () => {
        expect(component.getSelectedProviderItemsCount()).toBe(0);
      });
    });

    describe('getSelectedProviderItemsArray', () => {
      it('should return only selected providers', () => {
        component['providerItems'][0].selected = true;
        const selected = component.getSelectedProviderItemsArray();
        expect(selected.length).toBe(1);
        expect(selected[0].Value).toBe('Provider A');
      });

      it('should return empty array when no providers selected', () => {
        expect(component.getSelectedProviderItemsArray()).toEqual([]);
      });
    });

    describe('cancelProviderSelection', () => {
      it('should call closeSidebar', () => {
        spyOn(component, 'closeSidebar');
        component.cancelProviderSelection();
        expect(component.closeSidebar).toHaveBeenCalled();
      });
    });

    describe('viewGraphWithProvider', () => {
      beforeEach(() => {
        component['selectedIndicatorData'] = {
          indicatorOID: 100,
          indicatorName: 'Test Indicator',
          ProviderVar: { OID: 1, Name: 'Provider Var', Code: 'PV' },
        } as any;
        component['crossTabData'] = {
          startDate: '2024-01-01',
          endDate: '2024-12-31',
          trend: 'Monthly',
        } as any;
      });

      it('should show error toast when no providers selected', () => {
        component['providerItems'] = [{ Value: 'Provider A', Count: 10, selected: false }];
        component.viewGraphWithProvider();
        expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Validation Error', 'Please select at least one provider.');
        expect(mockSpinnerService.show).not.toHaveBeenCalled();
      });

      it('should show error toast when more than max selection count', () => {
        component['maxSelectionCount'] = 2;
        component['providerItems'] = [
          { Value: 'Provider A', Count: 10, selected: true },
          { Value: 'Provider B', Count: 20, selected: true },
          { Value: 'Provider C', Count: 30, selected: true },
        ];
        component.viewGraphWithProvider();
        expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
          'Validation Error',
          'You can only select up to 2 providers.'
        );
        expect(mockSpinnerService.show).not.toHaveBeenCalled();
      });

      it('should call API and emit results when validation passes', (done) => {
        component['providerItems'] = [
          { Value: 'Provider A', Count: 10, OID: 1, selected: true },
          { Value: 'Provider B', Count: 20, OID: 2, selected: true },
        ];
        const mockResponses = [
          { IndicatorOID: 100, Indicators: [] },
          { IndicatorOID: 100, Indicators: [] },
        ];
        mockIndicatorProfileService.smarTrackCompileGINDSummaryGet.and.returnValue(of(mockResponses[0] as any));

        component.viewGraphWithProvider();

        expect(mockSpinnerService.show).toHaveBeenCalled();

        setTimeout(() => {
          expect(mockSpinnerService.hide).toHaveBeenCalled();
          expect(mockSidebarService.applyProviderFromSidebar).toHaveBeenCalled();
          done();
        }, 100);
      });

      it('should handle API error and show error toast', fakeAsync(() => {
        component['providerItems'] = [{ Value: 'Provider A', Count: 10, OID: 1, selected: true }];
        const error = new Error('API Error');
        mockIndicatorProfileService.smarTrackCompileGINDSummaryGet.and.returnValue(
          throwError(() => error)
        );

        spyOn(console, 'error');

        try {
          component.viewGraphWithProvider();
          tick(100);
        } catch (e) {
          // Expected error is caught here
        }

        expect(mockSpinnerService.hide).toHaveBeenCalled();
        expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
          'Error',
          'Failed to fetch provider data. Please try again.'
        );
        expect(console.error).toHaveBeenCalledWith('Error fetching provider data:', error);
      }));
    });
  });

  describe('Crosstab Graph View', () => {
    beforeEach(() => {
      component['selectedIndicatorData'] = {
        indicatorOID: 100,
        indicatorName: 'Test Indicator',
        CrossTabVar: { OID: 1, Name: 'CrossTab Var', Code: 'CV' },
      } as any;
      component['crossTabData'] = {
        startDate: '2024-01-01',
        endDate: '2024-12-31',
        trend: 'Quarterly',
      } as any;
      component['crosstabItems'] = [
        { Value: 'Item A', Count: 10, OID: 1, selected: false },
        { Value: 'Item B', Count: 20, OID: 2, selected: false },
      ];
    });

    describe('viewGraphWithCrosstab', () => {
      it('should show error toast when no items selected', () => {
        component.viewGraphWithCrosstab();
        expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Validation Error', 'Please select at least one item.');
        expect(mockSpinnerService.show).not.toHaveBeenCalled();
      });

      it('should show error toast when more than max selection count', () => {
        component['maxSelectionCount'] = 2;
        component['crosstabItems'] = [
          { Value: 'Item A', Count: 10, selected: true },
          { Value: 'Item B', Count: 20, selected: true },
          { Value: 'Item C', Count: 30, selected: true },
        ];
        component.viewGraphWithCrosstab();
        expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
          'Validation Error',
          'You can only select up to 2 items.'
        );
        expect(mockSpinnerService.show).not.toHaveBeenCalled();
      });

      it('should call API and emit results when validation passes', (done) => {
        component['crosstabItems'][0].selected = true;
        component['crosstabItems'][1].selected = true;
        const mockResponses = [
          { IndicatorOID: 100, Indicators: [] },
          { IndicatorOID: 100, Indicators: [] },
        ];
        mockIndicatorProfileService.smarTrackCompileGINDSummaryGet.and.returnValue(of(mockResponses[0] as any));

        component.viewGraphWithCrosstab();

        expect(mockSpinnerService.show).toHaveBeenCalled();

        setTimeout(() => {
          expect(mockSpinnerService.hide).toHaveBeenCalled();
          expect(mockSidebarService.applyCrosstabFromSidebar).toHaveBeenCalled();
          const callArgs = mockSidebarService.applyCrosstabFromSidebar.calls.mostRecent().args[0];
          expect(callArgs.selectedItems.length).toBe(2);
          expect(callArgs.apiResponses.length).toBe(2);
          done();
        }, 100);
      });

      it('should handle API error and show error toast', fakeAsync(() => {
        component['crosstabItems'][0].selected = true;
        const error = new Error('API Error');
        mockIndicatorProfileService.smarTrackCompileGINDSummaryGet.and.returnValue(
          throwError(() => error)
        );

        spyOn(console, 'error');

        try {
          component.viewGraphWithCrosstab();
          tick(100);
        } catch (e) {
          // Expected error is caught here
        }

        expect(mockSpinnerService.hide).toHaveBeenCalled();
        expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
          'Error',
          'Failed to fetch crosstab data. Please try again.'
        );
        expect(console.error).toHaveBeenCalledWith('Error fetching crosstab data:', error);
      }));

      it('should format API responses with Facility field', (done) => {
        component['crosstabItems'][0].selected = true;
        const mockResponse = { IndicatorOID: 100, Indicators: [] };
        mockIndicatorProfileService.smarTrackCompileGINDSummaryGet.and.returnValue(of(mockResponse as any));

        component.viewGraphWithCrosstab();

        setTimeout(() => {
          const callArgs = mockSidebarService.applyCrosstabFromSidebar.calls.mostRecent().args[0];
          const response = callArgs.apiResponses[0] as any;
          expect(response.Facility).toBeDefined();
          expect(response.Facility.Name).toBe('Item A (10)');
          expect(response.Facility.Code).toBe('Item A');
          done();
        }, 100);
      });
    });
  });

  describe('Selected Items Modal', () => {
    beforeEach(() => {
      component['crosstabItems'] = [
        { Value: 'Item A', Count: 5, selected: true },
        { Value: 'Item B', Count: 10, selected: false },
      ];
      component['providerItems'] = [{ Value: 'Provider A', Count: 15, selected: true }];
    });

    describe('openSelectedItemsModal', () => {
      it('should set modal type to crosstab and toggle tooltip', () => {
        component.openSelectedItemsModal('crosstab');
        expect(component['selectedModalType']).toBe('crosstab');
        expect(component['showSelectedItemsTooltip']()).toBeTrue();
      });

      it('should set modal type to provider and toggle tooltip', () => {
        component.openSelectedItemsModal('provider');
        expect(component['selectedModalType']).toBe('provider');
        expect(component['showSelectedItemsTooltip']()).toBeTrue();
      });

      it('should toggle tooltip off when called twice', () => {
        component.openSelectedItemsModal('crosstab');
        component.openSelectedItemsModal('crosstab');
        expect(component['showSelectedItemsTooltip']()).toBeFalse();
      });
    });

    describe('getSelectedCrosstabItemsArray', () => {
      it('should return only selected crosstab items', () => {
        const selected = component.getSelectedCrosstabItemsArray();
        expect(selected.length).toBe(1);
        expect(selected[0].Value).toBe('Item A');
      });
    });

    describe('getSelectedItemsArray', () => {
      it('should return crosstab items when modal type is crosstab', () => {
        component['selectedModalType'] = 'crosstab';
        const selected = component.getSelectedItemsArray();
        expect(selected.length).toBe(1);
        expect(selected[0].Value).toBe('Item A');
      });

      it('should return provider items when modal type is provider', () => {
        component['selectedModalType'] = 'provider';
        const selected = component.getSelectedItemsArray();
        expect(selected.length).toBe(1);
        expect(selected[0].Value).toBe('Provider A');
      });
    });

    describe('getModalTitle', () => {
      it('should return "Selected Items" for crosstab', () => {
        component['selectedModalType'] = 'crosstab';
        expect(component.getModalTitle()).toBe('Selected Items');
      });

      it('should return "Selected Providers" for provider', () => {
        component['selectedModalType'] = 'provider';
        expect(component.getModalTitle()).toBe('Selected Providers');
      });
    });

    describe('getModalSelectedCount', () => {
      it('should return crosstab count when modal type is crosstab', () => {
        component['selectedModalType'] = 'crosstab';
        expect(component.getModalSelectedCount()).toBe(1);
      });

      it('should return provider count when modal type is provider', () => {
        component['selectedModalType'] = 'provider';
        expect(component.getModalSelectedCount()).toBe(1);
      });

      it('should return 0 when modal type is null', () => {
        component['selectedModalType'] = null;
        expect(component.getModalSelectedCount()).toBe(0);
      });
    });

    describe('closeSelectedItemsTooltip', () => {
      it('should close tooltip and reset modal type', () => {
        component['showSelectedItemsTooltip'].set(true);
        component['selectedModalType'] = 'crosstab';
        component.closeSelectedItemsTooltip();
        expect(component['showSelectedItemsTooltip']()).toBeFalse();
        expect(component['selectedModalType']).toBeNull();
      });
    });

    describe('onRemoveItemFromTooltip', () => {
      it('should unselect crosstab item when modal type is crosstab', () => {
        component['selectedModalType'] = 'crosstab';
        const item = component['crosstabItems'][0];
        component.onRemoveItemFromTooltip(item);
        expect(item.selected).toBeFalse();
      });

      it('should unselect provider item when modal type is provider', () => {
        component['selectedModalType'] = 'provider';
        const item = component['providerItems'][0];
        component.onRemoveItemFromTooltip(item);
        expect(item.selected).toBeFalse();
      });
    });

    describe('unselectItemFromModal', () => {
      it('should unselect crosstab item and update filtered list', () => {
        component['searchText'] = '';
        component['filteredCrosstabItems'] = [...component['crosstabItems']];
        const item = component['crosstabItems'][0];
        component.unselectItemFromModal('crosstab', item);
        expect(item.selected).toBeFalse();
      });

      it('should unselect provider item and update filtered list', () => {
        component['providerSearchText'] = '';
        component['filteredProviderItems'] = [...component['providerItems']];
        const item = component['providerItems'][0];
        component.unselectItemFromModal('provider', item);
        expect(item.selected).toBeFalse();
      });
    });

    describe('onDocumentClick', () => {
      it('should close tooltip when clicking outside', () => {
        component['showSelectedItemsTooltip'].set(true);
        const tooltipElement = document.createElement('div');
        const clickTarget = document.createElement('div');
        clickTarget.closest = jasmine.createSpy('closest').and.returnValue(null);

        spyOn(document, 'querySelector').and.returnValue(tooltipElement);
        const event = new MouseEvent('click');
        Object.defineProperty(event, 'target', { value: clickTarget, enumerable: true });

        component.onDocumentClick(event);
        expect(component['showSelectedItemsTooltip']()).toBeFalse();
      });

      it('should not close tooltip when clicking inside tooltip', () => {
        component['showSelectedItemsTooltip'].set(true);
        const tooltipElement = document.createElement('div');
        const clickTarget = document.createElement('span');
        tooltipElement.appendChild(clickTarget);
        clickTarget.closest = jasmine.createSpy('closest').and.returnValue(null);

        spyOn(document, 'querySelector').and.returnValue(tooltipElement);
        spyOn(tooltipElement, 'contains').and.returnValue(true);

        const event = new MouseEvent('click', { bubbles: true });
        Object.defineProperty(event, 'target', { value: clickTarget, enumerable: true });

        component.onDocumentClick(event);
        expect(component['showSelectedItemsTooltip']()).toBeTrue();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // Indicator Profile Definition (DINP) additive inputs/output — definitionMode, valuesTitle, valuesLookupID,
  // textMaxLength, crossTabsChange. All default to the run-time (indicator-landing) behaviour, so these tests
  // are purely additive to the existing suite above.
  // ---------------------------------------------------------------------------
  describe('definition-mode additive inputs (DINP reuse)', () => {
    it('should default definitionMode, valuesTitle, valuesLookupID, and textMaxLength to the run-time defaults', () => {
      expect(component.definitionMode).toBeFalse();
      expect(component.valuesTitle).toBe('');
      expect(component.valuesLookupID).toBe('');
      expect(component.textMaxLength).toBe(0);
    });

    describe('crossTabsChange emission', () => {
      // Run-time mode (the default, indicator-landing's own behaviour) must NOT emit crossTabsChange — this is
      // the regression guard that keeps the additive change additive.
      it('should not emit crossTabsChange when definitionMode is false', () => {
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
        const emitted = jasmine.createSpy('crossTabsChange');
        component.crossTabsChange.subscribe(emitted);

        component.getFTXInputControl(0).setValue('hello');
        component.addFTXEntry(0);

        expect(emitted).not.toHaveBeenCalled();
      });

      // Definition mode hands every form change straight back to the host (the editor's own form flush).
      it('should emit crossTabsChange with the current crosstabs when definitionMode is true', () => {
        component.definitionMode = true;
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
        const emitted: Array<unknown> = [];
        component.crossTabsChange.subscribe((value) => emitted.push(value));

        component.getFTXInputControl(0).setValue('hello');
        component.addFTXEntry(0);

        expect(emitted.length).toBeGreaterThan(0);
        const last = emitted[emitted.length - 1] as Array<{ isSelected?: boolean }>;
        expect(last.every((item) => item.isSelected === undefined)).toBeTrue();
      });
    });

    describe('addFTXEntry textMaxLength guard (definition mode only)', () => {
      beforeEach(() => {
        component.definitionMode = true;
        component.textMaxLength = 5;
        crossTabDetailsSubject.next(buildCrossTabData([createCrossTab('FTX')]));
      });

      // Over the cap in definition mode: refused, with the exact "Cannot exceed N characters." message.
      it('should refuse an entry longer than textMaxLength and set the error message', () => {
        component.getFTXInputControl(0).setValue('123456');
        component.addFTXEntry(0);

        expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(0);
        expect(component['ftxErrorMessage'][0]).toBe('Cannot exceed 5 characters.');
      });

      // At or under the cap: allowed through to the normal duplicate/add path.
      it('should allow an entry at exactly textMaxLength', () => {
        component.getFTXInputControl(0).setValue('12345');
        component.addFTXEntry(0);

        expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(1);
      });

      // The guard is gated on BOTH definitionMode and textMaxLength > 0 — run-time mode never enforces it,
      // even if a host happened to set textMaxLength.
      it('should not enforce the cap when definitionMode is false, regardless of textMaxLength', () => {
        component.definitionMode = false;
        component.getFTXInputControl(0).setValue('a much longer value than five');
        component.addFTXEntry(0);

        expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(1);
      });

      // textMaxLength 0 (uncapped) — the guard's own `> 0` check skips it even in definition mode.
      it('should not enforce the cap when textMaxLength is 0', () => {
        component.textMaxLength = 0;
        component.getFTXInputControl(0).setValue('a much longer value than five');
        component.addFTXEntry(0);

        expect(component.getCrossTabFormData(0)!.CrossTabEntries.length).toBe(1);
      });
    });

    describe('openDictionarySearch — valuesLookupID addlParams', () => {
      beforeEach(() => {
        crossTabDetailsSubject.next(
          buildCrossTabData([createCrossTab('DICT', [{ CrossTabDictEntry: { OID: 1, Name: 'Existing', Code: 'E' } }])])
        );
      });

      // A per-session lookup id (no Dictionary enum member) is threaded onto the modal's addlParams.
      it('should pass valuesLookupID as addlParams.LookupID when set', () => {
        component.valuesLookupID = 'SESSION-123';
        mockModalService.show.and.returnValue({ content: {} } as any);

        component.openDictionarySearch(0);

        const options = mockModalService.show.calls.mostRecent().args[1] as {
          initialState: { addlParams?: { LookupID?: string } };
        };
        expect(options.initialState.addlParams?.LookupID).toBe('SESSION-123');
      });

      // No valuesLookupID (run-time's own case, where the dictionary has a real enum member) — no addlParams added.
      it('should not add addlParams when valuesLookupID is empty', () => {
        mockModalService.show.and.returnValue({ content: {} } as any);

        component.openDictionarySearch(0);

        const options = mockModalService.show.calls.mostRecent().args[1] as {
          initialState: { addlParams?: unknown };
        };
        expect(options.initialState.addlParams).toBeUndefined();
      });
    });
  });
});
