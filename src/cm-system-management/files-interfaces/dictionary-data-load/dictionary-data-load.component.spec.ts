import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { DictionaryDataLoadComponent } from './dictionary-data-load.component';
import { SystemManagerService, FileLoadDictionary } from 'src/cm-services/system-manager/system-manager.service';

describe('DictionaryDataLoadComponent', () => {
  let component: DictionaryDataLoadComponent;
  let fixture: ComponentFixture<DictionaryDataLoadComponent>;
  let mockSystemManagerService: jasmine.SpyObj<SystemManagerService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  const mockDictionaries: FileLoadDictionary[] = [
    { OID: 1, Name: 'Cost Centers', Code: 'CC' },
    { OID: 2, Name: 'Countries', Code: 'CTRY' },
    { OID: 3, Name: 'Employees', Code: 'EMP' },
  ];

  beforeEach(async () => {
    mockSystemManagerService = jasmine.createSpyObj('SystemManagerService', ['getFileLoadDictionaries']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);

    mockSystemManagerService.getFileLoadDictionaries.and.returnValue(of(mockDictionaries));

    await TestBed.configureTestingModule({
      imports: [DictionaryDataLoadComponent],
      providers: [
        { provide: SystemManagerService, useValue: mockSystemManagerService },
        { provide: BsModalService, useValue: mockModalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DictionaryDataLoadComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    /** Verify default property values */
    it('should initialize with empty dictionaries array', () => {
      expect(component.dictionaries).toEqual([]);
    });

    it('should initialize with empty searchFilter', () => {
      expect(component.searchFilter).toBe('');
    });

    it('should initialize with isLoading false', () => {
      expect(component.isLoading).toBe(false);
    });
  });

  describe('ngOnInit', () => {
    /** ngOnInit calls loadDictionaries */
    it('should load dictionaries on init', () => {
      fixture.detectChanges(); // triggers ngOnInit
      expect(mockSystemManagerService.getFileLoadDictionaries).toHaveBeenCalled();
    });

    /** ngOnInit sets dictionaries on success */
    it('should set dictionaries on successful load', () => {
      fixture.detectChanges();
      expect(component.dictionaries).toEqual(mockDictionaries);
      expect(component.isLoading).toBeFalse();
    });

    /** ngOnInit handles null response */
    it('should handle null dictionaries response', () => {
      mockSystemManagerService.getFileLoadDictionaries.and.returnValue(of(null));
      fixture.detectChanges();
      expect(component.dictionaries).toEqual([]);
      expect(component.isLoading).toBeFalse();
    });

    /** ngOnInit handles error */
    it('should handle load error', () => {
      mockSystemManagerService.getFileLoadDictionaries.and.returnValue(
        throwError(() => new Error('Load error'))
      );
      fixture.detectChanges();
      expect(component.dictionaries).toEqual([]);
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('filteredDictionaries getter', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    /** Returns all dictionaries when no filter */
    it('should return all dictionaries when search filter is empty', () => {
      component.searchFilter = '';
      expect(component.filteredDictionaries).toEqual(mockDictionaries);
    });

    /** Returns all dictionaries when filter is whitespace */
    it('should return all dictionaries when search filter is whitespace', () => {
      component.searchFilter = '   ';
      expect(component.filteredDictionaries).toEqual(mockDictionaries);
    });

    /** Filters by name case-insensitively */
    it('should filter dictionaries by name case-insensitively', () => {
      component.searchFilter = 'cost';
      const result = component.filteredDictionaries;
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Cost Centers');
    });

    /** Filters with uppercase */
    it('should filter with uppercase search term', () => {
      component.searchFilter = 'COUNTRIES';
      const result = component.filteredDictionaries;
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Countries');
    });

    /** Filters with partial match */
    it('should filter with partial name match', () => {
      component.searchFilter = 'emp';
      const result = component.filteredDictionaries;
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Employees');
    });

    /** Returns empty array when no matches */
    it('should return empty array when no matches found', () => {
      component.searchFilter = 'xyz';
      expect(component.filteredDictionaries).toEqual([]);
    });

    /** Handles undefined Name gracefully */
    it('should handle dictionaries with undefined Name', () => {
      component.dictionaries = [{ OID: 99, Name: undefined, Code: 'TEST' }];
      component.searchFilter = 'test';
      expect(component.filteredDictionaries).toEqual([]);
    });
  });

  describe('upload', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    /** upload returns early when dictionary is null */
    it('should return early when dictionary is null', () => {
      component.upload(null);
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    /** upload returns early when dictionary OID is 0 */
    it('should return early when dictionary OID is 0', () => {
      component.upload({ OID: 0, Name: 'Test', Code: 'T' });
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    /** upload opens modal with correct parameters */
    it('should open modal with correct dictionary OID and name', () => {
      const dict = mockDictionaries[0];
      component.upload(dict);
      expect(mockModalService.show).toHaveBeenCalled();
      const callArgs = mockModalService.show.calls.argsFor(0);
      const initialState = callArgs[1].initialState as any;
      expect(initialState.dictionaryOID).toBe(dict.OID);
      expect(initialState.dictionaryName).toBe(dict.Name);
    });

    /** upload provides onDataSaved callback */
    it('should provide onDataSaved callback that emits dataSaved event', () => {
      const dict = mockDictionaries[1];
      spyOn(component.dataSaved, 'emit');
      component.upload(dict);
      const callArgs = mockModalService.show.calls.argsFor(0);
      const initialState = callArgs[1].initialState as any;
      const onDataSaved = initialState.onDataSaved;
      onDataSaved();
      expect(component.dataSaved.emit).toHaveBeenCalled();
    });

    /** upload sets correct modal class */
    it('should set correct modal class', () => {
      component.upload(mockDictionaries[0]);
      const callArgs = mockModalService.show.calls.argsFor(0);
      expect(callArgs[1].class).toBe('file-load-upload-modal');
    });
  });

  describe('trackByOID', () => {
    /** trackByOID returns the OID */
    it('should return the OID of the dictionary', () => {
      const dict = mockDictionaries[0];
      expect(component.trackByOID(0, dict)).toBe(dict.OID);
    });

    /** trackByOID ignores position */
    it('should return same OID regardless of position', () => {
      const dict = mockDictionaries[1];
      expect(component.trackByOID(0, dict)).toBe(dict.OID);
      expect(component.trackByOID(99, dict)).toBe(dict.OID);
    });
  });
});
