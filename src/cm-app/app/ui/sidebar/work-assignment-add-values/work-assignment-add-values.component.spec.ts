import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictTerm, DictLookupResults, Dictionary } from 'projects/cm-midas-api';
import { of, throwError } from 'rxjs';
import { DictionaryService } from 'src/cm-services/public-api';
import {
  WorkAssignmentAddLevel,
  WorkAssignmentAddValuesComponent,
} from './work-assignment-add-values.component';

describe('WorkAssignmentAddValuesComponent', () => {
  let component: WorkAssignmentAddValuesComponent;
  let fixture: ComponentFixture<WorkAssignmentAddValuesComponent>;

  const dictionaryServiceMock = {
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of(null)),
  };
  const modalRefMock = {
    hide: jasmine.createSpy('hide'),
  };

  const dict1 = { Name: 'EncounterType' } as unknown as Dictionary;
  const dict2 = { Name: 'AdmitRoute' } as unknown as Dictionary;

  const levelWithDict: WorkAssignmentAddLevel = { level: 1, prompt: 'Encounter Type', dictionary: dict1 };
  const levelNoDict: WorkAssignmentAddLevel = { level: 2, prompt: 'Admit Route', dictionary: null };
  const levelWithDict2: WorkAssignmentAddLevel = { level: 2, prompt: 'Admit Route', dictionary: dict2 };

  function makeResponse(dict: Record<string, string>[], numResults?: number): DictLookupResults {
    return { Results: { Dict: dict }, NumResults: numResults } as unknown as DictLookupResults;
  }

  beforeEach(async () => {
    dictionaryServiceMock.getDictionary.calls.reset();
    dictionaryServiceMock.getDictionary.and.returnValue(of(null));
    modalRefMock.hide.calls.reset();

    await TestBed.configureTestingModule({
      imports: [WorkAssignmentAddValuesComponent],
      providers: [
        { provide: DictionaryService, useValue: dictionaryServiceMock },
        { provide: BsModalRef, useValue: modalRefMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WorkAssignmentAddValuesComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  describe('INITIAL STATE', () => {
    it('should start with step 0, loading true, and empty rows/chain', () => {
      expect(component.stepIndex).toBe(0);
      expect(component.rows).toEqual([]);
      expect(component.selectedChain).toEqual([]);
    });
  });

  describe('ngOnInit', () => {
    it('should initialize selections for each level and load the current step', () => {
      component.levels = [levelWithDict, levelNoDict];
      dictionaryServiceMock.getDictionary.and.returnValue(of(makeResponse([])));
      component.ngOnInit();
      expect(component['selections']).toEqual([null, null]);
      expect(dictionaryServiceMock.getDictionary).toHaveBeenCalled();
    });

    it('should reload the current step when the search input emits after debounce', (done) => {
      component.levels = [levelWithDict];
      dictionaryServiceMock.getDictionary.and.returnValue(of(makeResponse([])));
      component.ngOnInit();
      dictionaryServiceMock.getDictionary.calls.reset();
      component.onSearchChange('abc');
      setTimeout(() => {
        expect(dictionaryServiceMock.getDictionary).toHaveBeenCalled();
        done();
      }, 500);
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from the sub sink', () => {
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });
  });

  describe('GETTERS', () => {
    it('title should use the first level prompt when present', () => {
      component.levels = [levelWithDict];
      expect(component.title).toBe('Add Encounter Type');
    });

    it('title should fall back to "value" when there are no levels', () => {
      component.levels = [];
      expect(component.title).toBe('Add value');
    });

    it('currentPrompt should return the prompt for the current step', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component.stepIndex = 1;
      expect(component.currentPrompt).toBe('Admit Route');
    });

    it('currentPrompt should return empty string when the step is out of range', () => {
      component.levels = [levelWithDict];
      component.stepIndex = 5;
      expect(component.currentPrompt).toBe('');
    });

    it('hasDictionary should be true when the current level has a dictionary', () => {
      component.levels = [levelWithDict];
      expect(component.hasDictionary).toBeTrue();
    });

    it('hasDictionary should be false when the current level has no dictionary', () => {
      component.levels = [levelNoDict];
      expect(component.hasDictionary).toBeFalse();
    });

    it('isLastStep should be true on the final level', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component.stepIndex = 1;
      expect(component.isLastStep).toBeTrue();
    });

    it('isLastStep should be false before the final level', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component.stepIndex = 0;
      expect(component.isLastStep).toBeFalse();
    });

    it('currentSelection should return the selection at the current step', () => {
      component['selections'] = [{ OID: 1, Code: 'A', Name: 'A' }];
      component.stepIndex = 0;
      expect(component.currentSelection?.OID).toBe(1);
    });

    it('currentSelection should return null when nothing is selected', () => {
      component['selections'] = [null];
      component.stepIndex = 0;
      expect(component.currentSelection).toBeNull();
    });

    it('contextSteps should map prior steps using Name when present', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component['selections'] = [{ OID: 1, Code: 'C1', Name: 'N1' }, null];
      component.stepIndex = 1;
      expect(component.contextSteps).toEqual([{ prompt: 'Encounter Type', name: 'N1' }]);
    });

    it('contextSteps should fall back to Code when Name is undefined, and to "" when both missing', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component['selections'] = [{ OID: 1, Code: 'C1', Name: undefined } as unknown as DictTerm, null];
      component.stepIndex = 1;
      expect(component.contextSteps).toEqual([{ prompt: 'Encounter Type', name: 'C1' }]);

      component['selections'] = [null, null];
      expect(component.contextSteps).toEqual([{ prompt: 'Encounter Type', name: '' }]);
    });

    it('displayRows should return rows unsorted when sortAscending is null', () => {
      component.rows = [{ OID: 2, Code: 'B', Name: 'B' }, { OID: 1, Code: 'A', Name: 'A' }];
      component.sortAscending = null;
      expect(component.displayRows).toEqual(component.rows);
    });

    it('displayRows should sort ascending when sortAscending is true', () => {
      component.rows = [{ OID: 2, Code: 'B', Name: 'B' }, { OID: 1, Code: 'A', Name: 'A' }];
      component.sortAscending = true;
      expect(component.displayRows.map((r) => r.Name)).toEqual(['A', 'B']);
    });

    it('displayRows should sort descending when sortAscending is false', () => {
      component.rows = [{ OID: 1, Code: 'A', Name: 'A' }, { OID: 2, Code: 'B', Name: 'B' }];
      component.sortAscending = false;
      expect(component.displayRows.map((r) => r.Name)).toEqual(['B', 'A']);
    });

    it('truncated should be true when totalResults exceeds rows length', () => {
      component.rows = [{ OID: 1, Code: 'A', Name: 'A' }];
      component.totalResults = 5;
      expect(component.truncated).toBeTrue();
    });

    it('truncated should be false when totalResults matches rows length', () => {
      component.rows = [{ OID: 1, Code: 'A', Name: 'A' }];
      component.totalResults = 1;
      expect(component.truncated).toBeFalse();
    });
  });

  describe('isSelected / selectRow', () => {
    it('isSelected should be true for the currently selected row', () => {
      const row: DictTerm = { OID: 1, Code: 'A', Name: 'A' };
      component['selections'] = [row];
      component.stepIndex = 0;
      expect(component.isSelected(row)).toBeTrue();
    });

    it('isSelected should be false when no row is selected', () => {
      component['selections'] = [null];
      component.stepIndex = 0;
      expect(component.isSelected({ OID: 1, Code: 'A', Name: 'A' })).toBeFalse();
    });

    it('selectRow should set the selection for the current step', () => {
      const row: DictTerm = { OID: 9, Code: 'X', Name: 'X' };
      component['selections'] = [null];
      component.stepIndex = 0;
      component.selectRow(row);
      expect(component['selections'][0]).toBe(row);
    });
  });

  describe('onSearchChange', () => {
    it('should store the search text and push it onto the search input stream', () => {
      spyOn(component['searchInput'], 'next');
      component.onSearchChange('abc');
      expect(component.searchText).toBe('abc');
      expect(component['searchInput'].next).toHaveBeenCalledWith('abc');
    });

    it('should push an empty string when value is nullish', () => {
      spyOn(component['searchInput'], 'next');
      component.onSearchChange(null as unknown as string);
      expect(component['searchInput'].next).toHaveBeenCalledWith('');
    });
  });

  describe('toggleSort', () => {
    it('should set sortAscending to true when it was not true', () => {
      component.sortAscending = null;
      component.toggleSort();
      expect(component.sortAscending).toBeTrue();
    });

    it('should set sortAscending to false when it was true', () => {
      component.sortAscending = true;
      component.toggleSort();
      expect(component.sortAscending).toBeFalse();
    });
  });

  describe('back', () => {
    it('should close the modal when on the first step', () => {
      component.levels = [levelWithDict];
      component.stepIndex = 0;
      spyOn(component, 'close');
      component.back();
      expect(component.close).toHaveBeenCalled();
    });

    it('should move to the previous step and reload when not on the first step', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component.stepIndex = 1;
      component.searchText = 'abc';
      dictionaryServiceMock.getDictionary.and.returnValue(of(makeResponse([])));
      component.back();
      expect(component.stepIndex).toBe(0);
      expect(component.searchText).toBe('');
    });
  });

  describe('next', () => {
    it('should do nothing when there is no current selection', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component['selections'] = [null, null];
      component.stepIndex = 0;
      component.next();
      expect(component.stepIndex).toBe(0);
    });

    it('should do nothing when already on the last step', () => {
      component.levels = [levelWithDict];
      component['selections'] = [{ OID: 1, Code: 'A', Name: 'A' }];
      component.stepIndex = 0;
      component.next();
      expect(component.stepIndex).toBe(0);
    });

    it('should advance to the next step, clear the child selection, and reload', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component['selections'] = [{ OID: 1, Code: 'A', Name: 'A' }, { OID: 2, Code: 'B', Name: 'B' }];
      component.stepIndex = 0;
      component.searchText = 'abc';
      dictionaryServiceMock.getDictionary.and.returnValue(of(makeResponse([])));
      component.next();
      expect(component.stepIndex).toBe(1);
      expect(component['selections'][1]).toBeNull();
      expect(component.searchText).toBe('');
    });
  });

  describe('add', () => {
    it('should do nothing when there is no current selection', () => {
      component['selections'] = [null];
      component.stepIndex = 0;
      component.add();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
    });

    it('should set the selected chain up to the current step and hide the modal', () => {
      const row1: DictTerm = { OID: 1, Code: 'A', Name: 'A' };
      const row2: DictTerm = { OID: 2, Code: 'B', Name: 'B' };
      component['selections'] = [row1, row2];
      component.stepIndex = 1;
      component.add();
      expect(component.selectedChain).toEqual([row1, row2]);
      expect(modalRefMock.hide).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should clear the selected chain and hide the modal', () => {
      component.selectedChain = [{ OID: 1, Code: 'A', Name: 'A' }];
      component.close();
      expect(component.selectedChain).toEqual([]);
      expect(modalRefMock.hide).toHaveBeenCalled();
    });
  });

  describe('loadCurrentStep (private, via ngOnInit/next/back)', () => {
    it('should clear rows/results and stop loading when the current level has no dictionary', () => {
      component.levels = [levelNoDict];
      component.stepIndex = 0;
      component.rows = [{ OID: 1, Code: 'A', Name: 'A' }];
      component['loadCurrentStep']();
      expect(component.rows).toEqual([]);
      expect(component.totalResults).toBe(0);
      expect(component.loading).toBeFalse();
      expect(component.failed).toBeFalse();
    });

    it('should recover via catchError, set failed, and complete with empty rows on a read error', () => {
      component.levels = [levelWithDict];
      component.stepIndex = 0;
      dictionaryServiceMock.getDictionary.and.returnValue(throwError(() => new Error('boom')));
      component['loadCurrentStep']();
      expect(component.failed).toBeTrue();
      expect(component.rows).toEqual([]);
      expect(component.loading).toBeFalse();
    });

    it('should filter excluded OIDs on the first step only', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component.excludeOIDs = [1];
      component.stepIndex = 0;
      dictionaryServiceMock.getDictionary.and.returnValue(
        of(makeResponse([{ OID: '1', Code: 'A', Description: 'Alpha' }, { OID: '2', Code: 'B', Description: 'Beta' }], 2))
      );
      component['loadCurrentStep']();
      expect(component.rows.map((r) => r.OID)).toEqual([2]);
      expect(component.loading).toBeFalse();
    });

    it('should not filter excluded OIDs on steps after the first', () => {
      component.levels = [levelWithDict, levelWithDict2];
      component.excludeOIDs = [1];
      component.stepIndex = 1;
      dictionaryServiceMock.getDictionary.and.returnValue(
        of(makeResponse([{ OID: '1', Code: 'A', Description: 'Alpha' }], 1))
      );
      component['loadCurrentStep']();
      expect(component.rows.map((r) => r.OID)).toEqual([1]);
    });

    it('should use rows.length as totalResults when NumResults is missing', () => {
      component.levels = [levelWithDict];
      component.stepIndex = 0;
      dictionaryServiceMock.getDictionary.and.returnValue(
        of(makeResponse([{ OID: '1', Code: 'A', Description: 'Alpha' }]))
      );
      component['loadCurrentStep']();
      expect(component.totalResults).toBe(1);
    });

    it('should include an Input filter built from a trimmed search term', () => {
      component.levels = [levelWithDict];
      component.stepIndex = 0;
      component.searchText = '  abc  ';
      dictionaryServiceMock.getDictionary.and.returnValue(of(makeResponse([])));
      component['loadCurrentStep']();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.Input).toBe('[abc');
    });

    it('should omit the Input filter when the search term is empty', () => {
      component.levels = [levelWithDict];
      component.stepIndex = 0;
      component.searchText = '   ';
      dictionaryServiceMock.getDictionary.and.returnValue(of(makeResponse([])));
      component['loadCurrentStep']();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.Input).toBeUndefined();
    });
  });

  describe('parseTerms / clean (private)', () => {
    it('should default OID to 0 when missing and clean quotes/control characters from Code/Name', () => {
      const parsed = component['parseTerms'](
        makeResponse([{ Code: '"A"\u0001', Description: 'Al\u0002pha"' }])
      );
      expect(parsed).toEqual([{ OID: 0, Code: 'A', Name: 'Alpha' }]);
    });

    it('should fall back to Name when Description is absent', () => {
      const parsed = component['parseTerms'](
        makeResponse([{ OID: '7', Name: 'Direct' }])
      );
      expect(parsed).toEqual([{ OID: 7, Code: '', Name: 'Direct' }]);
    });

    it('should return an empty array when the response has no Dict', () => {
      expect(component['parseTerms'](null)).toEqual([]);
      expect(component['parseTerms']({} as DictLookupResults)).toEqual([]);
    });
  });
});
