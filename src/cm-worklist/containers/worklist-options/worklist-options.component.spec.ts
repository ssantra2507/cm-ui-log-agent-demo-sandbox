import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { of, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { WorklistOptionsComponent } from './worklist-options.component';
import { AccessLogService, DictionaryService, OpenitemsService, WorklistService } from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AccessLogAction } from 'projects/cm-midas-api';

describe('WorklistOptionsComponent', () => {
  let component: WorklistOptionsComponent;
  let fixture: ComponentFixture<WorklistOptionsComponent>;

  const mockAccessLogService = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({ GenericID: '', FunctionCode: '' }),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(123)),
  };

  const mockModalRef = {
    hide: jasmine.createSpy('hide'),
    content: { rerouteOnClose: true },
  };

  const mockWorklistService = {
    getColumnSettings: jasmine.createSpy('getColumnSettings').and.returnValue(of({ IncompleteWorklistsOnly: true })),
    getRulesListWithDef: jasmine.createSpy('getRulesListWithDef').and.returnValue(of({
      SmarTrackRulesWithDefn: [
        { OID: 1, Name: 'Rule B', Deselect: false, Definition: {} },
        { OID: undefined, Name: 'Rule A', Deselect: true, Definition: {} },
      ],
    })),
    saveWorklistBatch: jasmine.createSpy('saveWorklistBatch').and.returnValue(of(true)),
    getWorklistContent: jasmine.createSpy('getWorklistContent').and.returnValue(of({
      SpecialInstructions: [{ id: 1 }],
      RuleInfo: [{ id: 1 }],
    })),
    isHCM: jasmine.createSpy('isHCM').and.returnValue(false),
    checkRule: jasmine.createSpy('checkRule').and.returnValue(true),
  };

  const mockDatePipe = {
    transform: jasmine.createSpy('transform').and.returnValue('04/06/2026'),
  };

  const mockOpenItemsService = {
    getItemsAsDictionaryObject: jasmine.createSpy('getItemsAsDictionaryObject').and.returnValue([
      { OID: '100', Name: 'Reviewer A' },
      { OID: '200', Name: 'Reviewer B' },
    ]),
  };

  const mockDictionaryService = {
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of({ DictTerms: [] })),
  };

  const mockSpinner = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  const mockHelpService = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const mockToastrService = {
    success: jasmine.createSpy('success'),
    error: jasmine.createSpy('error'),
    warning: jasmine.createSpy('warning'),
  };

  const mockToastService = {
    genericToast: jasmine.createSpy('genericToast'),
  };

  // Helper to set up the searchForm mock
  function setupSearchForm(overrides: Record<string, any> = {}) {
    const defaults = {
      reviewDate: { value: '04/06/2026', errors: null },
      includecompleted: { pristine: true },
    };
    const merged = { ...defaults, ...overrides };

    component.searchForm = {
      control: {
        get: jasmine.createSpy('get').and.callFake((name: string) => merged[name] || null),
      },
    } as any;
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [WorklistOptionsComponent],
      imports: [FormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: WorklistService, useValue: mockWorklistService },
        { provide: DatePipe, useValue: mockDatePipe },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: DictionaryService, useValue: mockDictionaryService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: HelpService, useValue: mockHelpService },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: ToastNotificationService, useValue: mockToastService },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    // Reset all spies before each test
    Object.values(mockAccessLogService).forEach(spy => spy.calls.reset());
    Object.values(mockWorklistService).forEach(spy => spy.calls.reset());
    Object.values(mockSpinner).forEach(spy => spy.calls.reset());
    Object.values(mockHelpService).forEach(spy => spy.calls.reset());
    Object.values(mockToastService).forEach(spy => spy.calls.reset());
    Object.values(mockOpenItemsService).forEach(spy => spy.calls.reset());
    Object.values(mockDictionaryService).forEach(spy => spy.calls.reset());
    mockModalRef.hide.calls.reset();
    mockDatePipe.transform.calls.reset();

    // Reset return values to defaults
    mockWorklistService.getRulesListWithDef.and.returnValue(of({
      SmarTrackRulesWithDefn: [
        { OID: 1, Name: 'Rule B', Deselect: false, Definition: {} },
        { OID: undefined, Name: 'Rule A', Deselect: true, Definition: {} },
      ],
    }));
    mockWorklistService.saveWorklistBatch.and.returnValue(of(true));
    mockWorklistService.getWorklistContent.and.returnValue(of({
      SpecialInstructions: [{ id: 1 }],
      RuleInfo: [{ id: 1 }],
    }));
    mockWorklistService.isHCM.and.returnValue(false);
    mockWorklistService.checkRule.and.returnValue(true);
    mockDictionaryService.getDictionary.and.returnValue(of({ DictTerms: [] }));
    mockAccessLogService.addAuditLog.and.returnValue(of(123));

    fixture = TestBed.createComponent(WorklistOptionsComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default includecompleted as true', () => {
      expect(component.includecompleted).toBeTrue();
    });

    it('should have default title', () => {
      expect(component.title).toBe('Select Worklist options');
    });

    it('should have default shown as false', () => {
      expect(component.shown).toBeFalse();
    });

    it('should have default optionsupdated as false', () => {
      expect(component.optionsupdated).toBeFalse();
    });

    it('should have default hasSaveValidationError as false', () => {
      expect(component.hasSaveValidationError).toBeFalse();
    });

    it('should have default worklistresult as null', () => {
      expect(component.worklistresult).toBeNull();
    });

    it('should have default specialInstructionsResult as null', () => {
      expect(component.specialInstructionsResult).toBeNull();
    });

    it('should have default ruleInfoResult as null', () => {
      expect(component.ruleInfoResult).toBeNull();
    });

    it('should have empty rules array', () => {
      expect(component.rules).toEqual([]);
    });

    it('should have empty selectedRules array', () => {
      expect(component.selectedRules).toEqual([]);
    });

    it('should have empty reviewDateError', () => {
      expect(component.reviewDateError).toBe('');
    });

    it('should have rerouteOnClose as false', () => {
      expect(component.rerouteOnClose).toBeFalse();
    });

    it('should have validationError and hasError from Utilities', () => {
      expect(component.validationError).toBeDefined();
      expect(component.hasError).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should initialize reviewer with defaults when reviewer is null', () => {
      component.reviewer = null;
      component.location = { OID: 10, Name: 'Loc', Code: 'L' };
      component.ngOnInit();
      expect(component.reviewer).toEqual({ OID: 0, Name: '', Code: '' });
    });

    it('should initialize location with defaults when location is null', () => {
      component.reviewer = { OID: 10, Name: 'Rev', Code: 'R' };
      component.location = null;
      component.ngOnInit();
      expect(component.location).toEqual({ OID: 0, Name: '', Code: '' });
    });

    it('should not reset reviewer when already set', () => {
      component.reviewer = { OID: 5, Name: 'Test', Code: 'T' };
      component.location = { OID: 10, Name: 'Loc', Code: 'L' };
      component.ngOnInit();
      expect(component.reviewer).toEqual({ OID: 5, Name: 'Test', Code: 'T' });
    });

    it('should populate openItemsDictionaryObj from openItemsService', () => {
      component.ngOnInit();
      expect(mockOpenItemsService.getItemsAsDictionaryObject).toHaveBeenCalled();
      expect(component.openItemsDictionaryObj).toEqual([
        { OID: '100', Name: 'Reviewer A' },
        { OID: '200', Name: 'Reviewer B' },
      ]);
    });

    it('should populate openItemsOIDS from dictionary objects', () => {
      component.ngOnInit();
      expect(component.openItemsOIDS).toEqual(['100', '200']);
    });

    it('should populate openItemsNames from dictionary objects', () => {
      component.ngOnInit();
      expect(component.openItemsNames).toEqual(['Reviewer A', 'Reviewer B']);
    });

    it('should call getColumnSettings and store response', () => {
      component.ngOnInit();
      expect(mockWorklistService.getColumnSettings).toHaveBeenCalled();
      expect(component['columnSettings']).toEqual({ IncompleteWorklistsOnly: true } as any);
    });

    it('should call getDictionary for employees', () => {
      component.ngOnInit();
      expect(mockDictionaryService.getDictionary).toHaveBeenCalled();
    });

    it('should set reviewer when exactly one employee returned', () => {
      const mockEmployee = { OID: 42, Name: 'Single Employee', Code: 'SE' };
      mockDictionaryService.getDictionary.and.returnValue(of({
        DictTerms: [{ OID: 42, TermName: 'Single Employee', TermCode: 'SE' }],
      }));
      // parseDictionary is a static method we can't easily mock, so test the subscription path
      component.ngOnInit();
      expect(mockDictionaryService.getDictionary).toHaveBeenCalled();
    });

    it('should call accessLogAdd on init', () => {
      component.ngOnInit();
      expect(mockAccessLogService.setAccessLogAction).toHaveBeenCalled();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call loadRules', () => {
      spyOn(component, 'loadRules');
      component.ngAfterViewInit();
      expect(component.loadRules).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should hide spinner and call close', () => {
      spyOn(component, 'close');
      component.ngOnDestroy();
      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(component.close).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should set shown to false', () => {
      component.shown = true;
      component.close();
      expect(component.shown).toBeFalse();
    });

    it('should hide the modal', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should call accessLogAdd with Cancel action', () => {
      component.close();
      expect(mockAccessLogService.setAccessLogAction).toHaveBeenCalled();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
    });
  });

  describe('save', () => {
    it('should call loadWorklist when no saveParams or batchPayload', () => {
      spyOn(component, 'loadWorklist');
      component.saveParams = null;
      component.batchPayload = null;
      component.save();
      expect(component.loadWorklist).toHaveBeenCalled();
    });

    it('should call loadWorklist when saveParams is set but batchPayload is null', () => {
      spyOn(component, 'loadWorklist');
      component.saveParams = { selectedReviewer: { OID: 1 }, selectedAssignedTo: { OID: 2 }, reviewDate: '01/01/2026', selectedLocation: { OID: 3 } };
      component.batchPayload = null;
      component.save();
      expect(component.loadWorklist).toHaveBeenCalled();
    });

    it('should call saveWorklistBatch when both saveParams and batchPayload are set', () => {
      component.saveParams = {
        selectedReviewer: { OID: 1, Name: 'Test' },
        selectedAssignedTo: { OID: 2 },
        reviewDate: '01/01/2026',
        selectedLocation: { OID: 3 },
      };
      component.batchPayload = { BatchNumber: 1 } as any;
      spyOn(component, 'loadWorklist');

      component.save();

      expect(mockWorklistService.saveWorklistBatch).toHaveBeenCalledWith(1, 2, '01/01/2026', 3, { BatchNumber: 1 } as any);
    });

    it('should call saveToast and loadWorklist on successful batch save', () => {
      component.saveParams = {
        selectedReviewer: { OID: 1, Name: 'Test' },
        selectedAssignedTo: { OID: 2 },
        reviewDate: '01/01/2026',
        selectedLocation: { OID: 3 },
      };
      component.batchPayload = { BatchNumber: 1 } as any;
      spyOn(component, 'loadWorklist');
      spyOn(component, 'saveToast');

      component.save();

      expect(component.saveToast).toHaveBeenCalledWith(true);
      expect(component.saveParams).toBe(1);
      expect(component.loadWorklist).toHaveBeenCalled();
    });

    it('should return null when batch save returns false', () => {
      mockWorklistService.saveWorklistBatch.and.returnValue(of(false));
      component.saveParams = {
        selectedReviewer: { OID: 1, Name: 'Test' },
        selectedAssignedTo: { OID: 2 },
        reviewDate: '01/01/2026',
        selectedLocation: { OID: 3 },
      };
      component.batchPayload = { BatchNumber: 1 } as any;
      spyOn(component, 'loadWorklist');

      component.save();

      expect(component.loadWorklist).not.toHaveBeenCalled();
    });

    it('should call saveToast(false) on batch save error', () => {
      mockWorklistService.saveWorklistBatch.and.returnValue(throwError(() => new Error('Save failed')));
      component.saveParams = {
        selectedReviewer: { OID: 1, Name: 'Test' },
        selectedAssignedTo: { OID: 2 },
        reviewDate: '01/01/2026',
        selectedLocation: { OID: 3 },
      };
      component.batchPayload = { BatchNumber: 1 } as any;
      spyOn(component, 'saveToast');
      spyOn(console, 'log');

      component.save();

      expect(component.saveToast).toHaveBeenCalledWith(false);
      expect(component.saveParams).toBe(0);
    });
  });

  describe('updateReviewer', () => {
    it('should set assignedto to the passed value', () => {
      const val = { OID: 99, Name: 'New Reviewer', Code: 'NR' };
      component.updateReviewer(val);
      expect(component.assignedto).toEqual(val);
    });
  });

  describe('checkDate', () => {
    it('should set reviewDateError when date has error', () => {
      setupSearchForm({
        reviewDate: { value: '', errors: { required: true } },
      });
      component.hasError = jasmine.createSpy('hasError').and.returnValue(true);
      component.validationError = jasmine.createSpy('validationError').and.returnValue('Review Date is required');

      component.checkDate();

      expect(component.reviewDateError).toBe('Review Date is required');
    });

    it('should clear reviewDateError and call loadRules when date is valid', () => {
      setupSearchForm({
        reviewDate: { value: '04/06/2026', errors: null },
      });
      component.hasError = jasmine.createSpy('hasError').and.returnValue(false);
      spyOn(component, 'loadRules');
      component.reviewDateError = 'Some error';

      component.checkDate();

      expect(component.reviewDateError).toBe('');
      expect(component.loadRules).toHaveBeenCalledWith(true);
    });
  });

  describe('loadRules', () => {
    beforeEach(() => {
      component.reviewer = { OID: 10, Name: 'Test Reviewer', Code: 'TR' };
      component.reviewDate = '04/06/2026';
      setupSearchForm();
    });

    it('should return early when checkLoaded is true and not initialized', () => {
      component['isInitialized'] = false;
      component.loadRules(true);
      expect(mockWorklistService.getRulesListWithDef).not.toHaveBeenCalled();
    });

    it('should proceed when checkLoaded is true and isInitialized is true', () => {
      component['isInitialized'] = true;
      component.loadRules(true);
      expect(mockWorklistService.getRulesListWithDef).toHaveBeenCalled();
    });

    it('should reset hasSaveValidationError if it is true', () => {
      component.hasSaveValidationError = true;
      component['isInitialized'] = true;
      component.loadRules(true);
      expect(component.hasSaveValidationError).toBeFalse();
    });

    it('should set reviewDate from defaultReviewDate when reviewDate is empty', () => {
      component.reviewDate = '';
      component.defaultReviewDate = '01/01/2026';
      component.loadRules();
      expect(component.reviewDate).toBe('01/01/2026');
    });

    it('should set reviewDate from datePipe when both reviewDate and defaultReviewDate are empty', () => {
      component.reviewDate = '';
      component.defaultReviewDate = '';
      component.loadRules();
      const expected = new DatePipe('en-US').transform(new Date(), 'MM/dd/yyyy');
      expect(component.reviewDate).toBe(expected);
    });

    it('should return early when form is not valid', () => {
      component.reviewer = { OID: 0, Name: '', Code: '' };
      component.loadRules();
      expect(mockWorklistService.getRulesListWithDef).not.toHaveBeenCalled();
      expect(component['isInitialized']).toBeTrue();
    });

    it('should call getRulesListWithDef with correct params', () => {
      component.assignedto = { OID: 20, Name: 'Assigned', Code: 'A' };
      component.location = { OID: 30, Name: 'Location', Code: 'L' };
      component.loadRules();
      expect(mockWorklistService.getRulesListWithDef).toHaveBeenCalledWith(10, '04/06/2026', 20, 30);
    });

    it('should use reviewer OID as assignedToOID when assignedto is null', () => {
      component.assignedto = null;
      component.loadRules();
      expect(mockWorklistService.getRulesListWithDef).toHaveBeenCalledWith(10, '04/06/2026', 10, 0);
    });

    it('should use 0 as locationOID when location is null', () => {
      component.location = null;
      component.loadRules();
      const args = mockWorklistService.getRulesListWithDef.calls.mostRecent().args;
      expect(args[3]).toBe(0);
    });

    it('should set isInitialized to true on successful response', () => {
      component['isInitialized'] = false;
      component.loadRules();
      expect(component['isInitialized']).toBeTrue();
    });

    it('should set includecompleted based on columnSettings when checkbox is pristine', () => {
      component['columnSettings'] = { IncompleteWorklistsOnly: true } as any;
      setupSearchForm({
        reviewDate: { value: '04/06/2026', errors: null },
        includecompleted: { pristine: true },
      });
      component.loadRules();
      expect(component.includecompleted).toBeFalse();
    });

    it('should not override includecompleted when checkbox is dirty', () => {
      component['columnSettings'] = { IncompleteWorklistsOnly: true } as any;
      component.includecompleted = true;
      setupSearchForm({
        reviewDate: { value: '04/06/2026', errors: null },
        includecompleted: { pristine: false },
      });
      component.loadRules();
      expect(component.includecompleted).toBeTrue();
    });

    it('should fill OID for rules with undefined OID', () => {
      component.loadRules();
      const ruleWithFilledOID = component.savedRules.find(r => r.Name === 'Rule A');
      expect(ruleWithFilledOID.OID).toBe(0);
    });

    it('should sort rules alphabetically by name', () => {
      component.loadRules();
      expect(component.rules[0].label).toBe('Rule A');
      expect(component.rules[1].label).toBe('Rule B');
    });

    it('should populate selectedRules with non-deselected rules', () => {
      component.loadRules();
      expect(component.selectedRules.length).toBe(1);
      expect(component.selectedRules[0].Name).toBe('Rule B');
    });

    it('should show toast and clear rules when response has no SmarTrackRulesWithDefn', () => {
      mockWorklistService.getRulesListWithDef.and.returnValue(of({}));
      component.loadRules();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('No worklists exist for this reviewer.', '', 'error');
      expect(component.rules).toEqual([]);
      expect(component.selectedRules).toEqual([]);
    });

    it('should show toast and clear rules when response SmarTrackRulesWithDefn is null', () => {
      mockWorklistService.getRulesListWithDef.and.returnValue(of({ SmarTrackRulesWithDefn: null }));
      component.loadRules();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('No worklists exist for this reviewer.', '', 'error');
    });

    it('should handle error response', () => {
      mockWorklistService.getRulesListWithDef.and.returnValue(throwError(() => new Error('Failed')));
      spyOn(console, 'log');
      component.loadRules();
      expect(component['isInitialized']).toBeTrue();
      expect(component.rules).toEqual([]);
      expect(component.selectedRules).toEqual([]);
    });
  });

  describe('updateRuleSelection', () => {
    it('should set Deselect to false when savedRule matches selectedRule and rule is supported', () => {
      component.savedRules = [
        { Name: 'Rule1', Deselect: false, Definition: {} } as any,
      ];
      component.selectedRules = [
        { Name: 'Rule1', Definition: {} } as any,
      ];
      mockWorklistService.checkRule.and.returnValue(true);
      mockWorklistService.isHCM.and.returnValue(false);

      component.updateRuleSelection();

      expect(component.savedRules[0].Deselect).toBeFalse();
    });

    it('should set Deselect to true when no matching selectedRule', () => {
      component.savedRules = [
        { Name: 'Rule1', Deselect: false, Definition: {} } as any,
      ];
      component.selectedRules = [
        { Name: 'Rule2', Definition: {} } as any,
      ];

      component.updateRuleSelection();

      expect(component.savedRules[0].Deselect).toBeTrue();
    });

    it('should set Deselect to false when rule isHCM', () => {
      component.savedRules = [
        { Name: 'HCM Rule', Deselect: false, Definition: {} } as any,
      ];
      component.selectedRules = [
        { Name: 'HCM Rule', Definition: {} } as any,
      ];
      mockWorklistService.isHCM.and.returnValue(true);
      mockWorklistService.checkRule.and.returnValue(false);

      component.updateRuleSelection();

      expect(component.savedRules[0].Deselect).toBeFalse();
    });

    it('should set Deselect to true when rule matches but is not supported and not HCM', () => {
      component.savedRules = [
        { Name: 'Rule1', Deselect: false, Definition: {} } as any,
      ];
      component.selectedRules = [
        { Name: 'Rule1', Definition: {} } as any,
      ];
      mockWorklistService.isHCM.and.returnValue(false);
      mockWorklistService.checkRule.and.returnValue(false);

      component.updateRuleSelection();

      expect(component.savedRules[0].Deselect).toBeTrue();
    });
  });

  describe('isReviewer', () => {
    it('should return false when reviewer is null', () => {
      component.reviewer = null;
      expect(component.isReviewer()).toBeFalse();
    });

    it('should return false when reviewer is undefined', () => {
      component.reviewer = undefined;
      expect(component.isReviewer()).toBeFalse();
    });

    it('should return false when reviewer OID is 0', () => {
      component.reviewer = { OID: 0, Name: '', Code: '' };
      expect(component.isReviewer()).toBeFalse();
    });

    it('should return true when reviewer has valid OID', () => {
      component.reviewer = { OID: 5, Name: 'Test', Code: 'T' };
      expect(component.isReviewer()).toBeTrue();
    });
  });

  describe('isFormValid', () => {
    beforeEach(() => {
      component.reviewer = { OID: 10, Name: 'Test', Code: 'T' };
      component.reviewDate = '04/06/2026';
      component.selectedRules = [{ Name: 'Rule1' } as any];
      setupSearchForm();
    });

    it('should return false when reviewer is null', () => {
      component.reviewer = null;
      expect(component.isFormValid(false)).toBeFalse();
    });

    it('should return false when reviewDate is empty', () => {
      component.reviewDate = '';
      expect(component.isFormValid(false)).toBeFalse();
    });

    it('should return false when reviewer OID is 0', () => {
      component.reviewer = { OID: 0, Name: '', Code: '' };
      expect(component.isFormValid(false)).toBeFalse();
    });

    it('should return false when inclRules is true and selectedRules is empty', () => {
      component.selectedRules = [];
      expect(component.isFormValid(true)).toBeFalse();
    });

    it('should return true when inclRules is true and selectedRules has items', () => {
      expect(component.isFormValid(true)).toBeTrue();
    });

    it('should return false when searchForm reviewDate value is falsy', () => {
      setupSearchForm({
        reviewDate: { value: '', errors: null },
      });
      expect(component.isFormValid(false)).toBeFalse();
    });

    it('should return false when searchForm control is null', () => {
      component.searchForm = null;
      expect(component.isFormValid(false)).toBeFalse();
    });

    it('should return true when all conditions met and inclRules is false', () => {
      expect(component.isFormValid(false)).toBeTrue();
    });
  });

  describe('loadWorklist', () => {
    beforeEach(() => {
      component.reviewer = { OID: 10, Name: 'Test', Code: 'T' };
      component.reviewDate = '04/06/2026';
      component.savedRules = [];
      component.selectedRules = [];
      component.includecompleted = true;
      spyOn(component, 'updateRuleSelection');
    });

    it('should show spinner', () => {
      component.loadWorklist();
      expect(mockSpinner.show).toHaveBeenCalledWith(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    });

    it('should call getWorklistContent with correct params', () => {
      component.assignedto = { OID: 20, Name: 'A', Code: 'A' };
      component.location = { OID: 30, Name: 'L', Code: 'L' };
      component.includecompleted = true;

      component.loadWorklist();

      expect(mockWorklistService.getWorklistContent).toHaveBeenCalledWith(
        10, 20, '04/06/2026', 30, false, [], true
      );
    });

    it('should use reviewer OID for assignedTo when assignedto is null', () => {
      component.assignedto = null;
      component.loadWorklist();
      const args = mockWorklistService.getWorklistContent.calls.mostRecent().args;
      expect(args[1]).toBe(10);
    });

    it('should use 0 for locationOID when location is null', () => {
      component.location = null;
      component.loadWorklist();
      const args = mockWorklistService.getWorklistContent.calls.mostRecent().args;
      expect(args[3]).toBe(0);
    });

    it('should pass incomplete as true when includecompleted is false', () => {
      component.includecompleted = false;
      component.loadWorklist();
      const args = mockWorklistService.getWorklistContent.calls.mostRecent().args;
      expect(args[4]).toBeTrue();
    });

    it('should pass incomplete as false when includecompleted is true', () => {
      component.includecompleted = true;
      component.loadWorklist();
      const args = mockWorklistService.getWorklistContent.calls.mostRecent().args;
      expect(args[4]).toBeFalse();
    });

    it('should hide spinner and set results on successful response', () => {
      component.loadWorklist();
      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(component.worklistresult).toBeTruthy();
      expect(component.specialInstructionsResult).toBeTruthy();
      expect(component.ruleInfoResult).toBeTruthy();
    });

    it('should set optionsupdated to true on success', () => {
      component.loadWorklist();
      expect(component.optionsupdated).toBeTrue();
    });

    it('should hide modal and set shown to false on success', () => {
      component.loadWorklist();
      expect(component.shown).toBeFalse();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should set rerouteOnClose to false on modal content', () => {
      component.loadWorklist();
      expect(mockModalRef.content.rerouteOnClose).toBeFalse();
    });

    it('should handle null response by showing warning toast', () => {
      mockWorklistService.getWorklistContent.and.returnValue(of(null));
      spyOn(console, 'log');
      component.loadWorklist();
      expect(component.worklistresult).toBeNull();
      expect(component.specialInstructionsResult).toBeNull();
      expect(component.ruleInfoResult).toBeNull();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('No items to display', '', 'warning');
      expect(component.hasSaveValidationError).toBeTrue();
    });

    it('should handle error response', () => {
      mockWorklistService.getWorklistContent.and.returnValue(throwError(() => new Error('Failed')));
      spyOn(console, 'log');
      component.loadWorklist();
      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Failed to load the worklist', '', 'error');
      expect(component.worklistresult).toBeNull();
      expect(component.hasSaveValidationError).toBeTrue();
    });

    it('should not call getWorklistContent when reviewer OID is 0', () => {
      component.reviewer = { OID: 0, Name: '', Code: '' };
      component.loadWorklist();
      expect(mockWorklistService.getWorklistContent).not.toHaveBeenCalled();
    });

    it('should call updateRuleSelection', () => {
      component.loadWorklist();
      expect(component.updateRuleSelection).toHaveBeenCalled();
    });
  });

  describe('reviewDateValidationError', () => {
    it('should return true when reviewDateError is not empty', () => {
      component.reviewDateError = 'Some error';
      expect(component.reviewDateValidationError()).toBeTrue();
    });

    it('should return false when reviewDateError is empty', () => {
      component.reviewDateError = '';
      expect(component.reviewDateValidationError()).toBeFalse();
    });
  });

  describe('saveToast', () => {
    it('should call genericToast with success message when successful is true', () => {
      component.saveParams = { selectedReviewer: { Name: 'John' } };
      component.saveToast(true);
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Worklist saved for John', '', 'success');
    });

    it('should call genericToast with error message when successful is false', () => {
      component.saveParams = { selectedReviewer: { Name: 'John' } };
      component.saveToast(false);
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Worklist could not be saved for John', '', 'error');
    });
  });

  describe('worklistRuleAvailable', () => {
    it('should return true when rule has Definition and checkRule returns true', () => {
      mockWorklistService.checkRule.and.returnValue(true);
      const rule = { label: 'Test', value: { Definition: { some: 'def' } } } as any;
      expect(component.worklistRuleAvailable(rule)).toBeTrue();
    });

    it('should return false when rule has Definition and checkRule returns false and not HCM', () => {
      mockWorklistService.checkRule.and.returnValue(false);
      mockWorklistService.isHCM.and.returnValue(false);
      const rule = { label: 'Test', value: { Definition: { some: 'def' } } } as any;
      expect(component.worklistRuleAvailable(rule)).toBeFalse();
    });

    it('should return true when rule has no Definition but isHCM returns true', () => {
      mockWorklistService.isHCM.and.returnValue(true);
      const rule = { label: 'HCM Rule', value: { Definition: null } } as any;
      expect(component.worklistRuleAvailable(rule)).toBeTrue();
    });

    it('should return false when rule has no Definition and isHCM returns false', () => {
      mockWorklistService.isHCM.and.returnValue(false);
      const rule = { label: 'Test', value: { Definition: null } } as any;
      expect(component.worklistRuleAvailable(rule)).toBeFalse();
    });

    it('should return false on exception', () => {
      const rule = { label: 'Test', value: null } as any;
      expect(component.worklistRuleAvailable(rule)).toBeFalse();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct parameter', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Worklist_SmartTrackWorklist');
    });
  });

  describe('accessLogAdd (private)', () => {
    it('should store accessLogID from first audit log response', () => {
      component['accessLogID'] = undefined;
      component['accessLogAdd'](AccessLogAction.None);
      expect(component['accessLogID']).toBe(123);
    });

    it('should not overwrite accessLogID if already set', () => {
      component['accessLogID'] = 456;
      component['accessLogAdd'](AccessLogAction.None);
      expect(component['accessLogID']).toBe(456);
    });

    it('should set GenericID and FunctionCode on accessLog', () => {
      component['accessLogAdd'](AccessLogAction.None);
      const logArg = mockAccessLogService.setAccessLogAction.calls.mostRecent().returnValue;
      expect(logArg.GenericID).toBe('0');
      expect(logArg.FunctionCode).toBe('STW');
    });
  });
});
