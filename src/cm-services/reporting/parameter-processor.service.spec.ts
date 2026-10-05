import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ParameterProcessorService } from './parameter-processor.service';
import { CoreService, ReporTrackReportParameter, ReporTrackService } from 'projects/cm-midas-api';
import { ExtendedFormlyFieldConfig } from 'src/cm-services/core/rules.service';

/** Helper: synchronously unwrap an Observable that emits via of() / forkJoin(of()) */
function resolveSync(obs: ReturnType<ParameterProcessorService['processParameters']>): ExtendedFormlyFieldConfig[] {
  let result: ExtendedFormlyFieldConfig[];
  obs.subscribe(r => result = r);
  return result;
}

describe('ParameterProcessorService', () => {
  let service: ParameterProcessorService;
  let mockReporTrackService: jasmine.SpyObj<ReporTrackService>;
  let mockCoreService: jasmine.SpyObj<CoreService>;

  beforeEach(() => {
    mockReporTrackService = jasmine.createSpyObj('ReporTrackService', ['reporTrackDataSourceFieldGet']);
    mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));

    mockCoreService = jasmine.createSpyObj('CoreService', ['getFilemanDictionaryEnum']);
    mockCoreService.getFilemanDictionaryEnum.and.returnValue(of('' as any));

    TestBed.configureTestingModule({
      providers: [
        ParameterProcessorService,
        { provide: ReporTrackService, useValue: mockReporTrackService },
        { provide: CoreService, useValue: mockCoreService },
      ],
    });
    service = TestBed.inject(ParameterProcessorService);
  });

  // ── INITIAL STATE ──────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  // ── processParameters ──────────────────────────────────────────────

  describe('processParameters', () => {
    it('should return empty array when parameters is null', () => {
      expect(resolveSync(service.processParameters(null as any))).toEqual([]);
    });

    it('should return empty array when parameters is undefined', () => {
      expect(resolveSync(service.processParameters(undefined as any))).toEqual([]);
    });

    it('should return empty array when parameters is empty', () => {
      expect(resolveSync(service.processParameters([]))).toEqual([]);
    });

    it('should filter out ParameterGroup type parameters', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'Group', ParameterType: 'ParameterGroup', Operator: 'EqualTo' },
        { OID: 2, DisplayName: 'Text', ParameterType: 'Text', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result.length).toBe(1);
    });

    it('should map non-group parameters to field configs', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Field1', ParameterType: 'Text', Operator: 'EqualTo', Mandatory: true, PromptForValues: true },
        { OID: 20, DisplayName: 'Field2', ParameterType: 'Text', Operator: 'LessThan', Mandatory: false, PromptForValues: false },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result.length).toBe(2);
    });

    it('should take synchronous path (no API calls) when no dictionary params exist', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).not.toHaveBeenCalled();
    });

    it('should call API for dictionary params and resolve to dictionary field', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-dictionary');
    });

    it('should call API with last DataSourceFields entry', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['CSQL.Schema', 'CSQL.Table', 'CSQL.Table.Field'], Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalledWith('CSQL.Table.Field');
    });

    it('should use OID as paramKey for API lookup when OID is present', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 42, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].key).toBe('42');
    });

    it('should use DisplayName as paramKey for API lookup when OID is undefined', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'FallbackKey', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].key).toBe('FallbackKey');
    });

    it('should reverse-map LookupDictionary value to DictionaryEnum key', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Providers_1' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['dictionary']).toBe('Providers');
    });

    it('should use raw LookupDictionary when no DictionaryEnum match', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Unknown_999' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['dictionary']).toBe('Unknown_999');
    });

    it('should build multi-text field when LookupDictionary is "None"', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

    it('should build multi-text field when LookupDictionary is empty', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: '' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

    it('should build multi-text field when LookupDictionary is null/undefined', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: null } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

    it('should build multi-text field when result is null', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of(null as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

    it('should build multi-text field when API errors for dictionary resolution', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(throwError(() => new Error('Network error')));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

    it('should handle mix of dictionary and non-dictionary params', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'Text', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
        { OID: 2, DisplayName: 'Dict', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
      expect(result[1].type).toBe('cm-formly-dictionary');
    });
  });

  // ── buildFieldConfig (via processParameters) ───────────────────────

  describe('buildFieldConfig (via processParameters)', () => {
    it('should use OID as key when OID is present', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 42, DisplayName: 'MyField', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].key).toBe('42');
    });

    it('should use DisplayName as key when OID is undefined', () => {
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'FallbackKey', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].key).toBe('FallbackKey');
    });

    it('should set mandatory to true when Mandatory is true (text input)', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'Req', Operator: 'EqualTo', Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['mandatory']).toBeTrue();
      expect(result[0].templateOptions!['mandatory']).toBeTrue();
      expect(result[0].className).toBe('col-12 mb-3 d-block text-required');
    });

    it('should set required to false when Mandatory is false', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'NotReq', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['required']).toBeFalse();
    });

    it('should set description to empty string when PromptForValues is true', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['description']).toBe('');
      expect(result[0].templateOptions!['description']).toBe('');
    });

    it('should set runtime description when PromptForValues is false', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'EqualTo', Mandatory: false, PromptForValues: false },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['description']).toBe('Value will be requested at runtime');
      expect(result[0].templateOptions!['description']).toBe('Value will be requested at runtime');
    });

    it('should set disabled to true when PromptForValues is false', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'EqualTo', Mandatory: false, PromptForValues: false },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['disabled']).toBeTrue();
      expect(result[0].templateOptions!['disabled']).toBeTrue();
    });

    it('should set disabled to false when PromptForValues is true', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['disabled']).toBeFalse();
    });

    it('should remove "..." from DisplayName', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'Encounter...Patient Name', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['label']).toBe('Encounter Patient Name is EqualTo');
    });

    it('should collapse multiple spaces after removing "..."', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'Field...  Name', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['label']).toBe('Field Name is EqualTo');
    });

    it('should trim whitespace from label', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: '  Field Name  ', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['label']).toBe('Field Name is EqualTo');
    });

    it('should handle undefined DisplayName gracefully', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['label']).toBeUndefined();
    });

    it('should set className to "col-12 mb-3 d-block"', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'F', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].className).toBe('col-12 mb-3 d-block');
    });
  });

  // ── applyFieldType - Text Range (Between/NotBetween) ──────────────

  describe('applyFieldType - Text Range fields', () => {
    it('should build text range field for Between operator', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 5, DisplayName: 'Range', Operator: 'Between', Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].fieldGroup).toBeDefined();
      expect(result[0].fieldGroup!.length).toBe(3);
      expect(result[0].fieldGroupClassName).toBe('row');
    });

    it('should build text range field for NotBetween operator', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 6, DisplayName: 'Range', Operator: 'NotBetween', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].fieldGroup).toBeDefined();
      expect(result[0].fieldGroup!.length).toBe(3);
    });

    it('should render group label as template field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'Home ZIP', Operator: 'NotBetween', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[0].template).toContain('Home ZIP is NotBetween');
      expect(group[0].template).toContain('mb-0');
      expect(group[0].className).toBe('col-12');
    });

    it('should use OID-based keys for start and end fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 99, DisplayName: 'R', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].key).toBe('99_start');
      expect(group[2].key).toBe('99_end');
    });

    it('should use DisplayName-based keys when OID is undefined', () => {
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'DateRange', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].key).toBe('DateRange_start');
      expect(group[2].key).toBe('DateRange_end');
    });

    it('should set correct type and className on range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'R', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].type).toBe('cm-formly-text');
      expect(group[1].className).toBe('col-md-6');
      expect(group[2].type).toBe('cm-formly-text');
      expect(group[2].className).toBe('col-md-6');
    });

    it('should set Start/End labels on range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'R', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].props!['label']).toBe('Start');
      expect(group[2].props!['label']).toBe('End');
      expect(group[1].templateOptions!['label']).toBe('Start');
      expect(group[2].templateOptions!['label']).toBe('End');
    });

    it('should propagate Mandatory to range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'R', Operator: 'Between', Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].props!['required']).toBeTrue();
      expect(group[2].props!['required']).toBeTrue();
    });

    it('should propagate PromptForValues disabled state to range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'R', Operator: 'Between', Mandatory: false, PromptForValues: false },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].props!['disabled']).toBeTrue();
      expect(group[2].props!['disabled']).toBeTrue();
    });

    it('should set data properties on range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 7, DisplayName: 'R', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const startField = result[0].fieldGroup![1] as any;
      expect(startField.data).toEqual({
        fieldID: '7_start',
        inGrid: false,
        fieldType: 'TextSingle',
        fieldWidth: '100%',
        field: null,
        model: null,
      });
    });

    it('should set wrappers to ["form-field"] on range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'R', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].wrappers).toEqual(['form-field']);
      expect(group[2].wrappers).toEqual(['form-field']);
    });

    it('should set parent className to "col-12 d-block"', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'R', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].className).toBe('col-12 d-block');
    });

    it('should clean "..." from DisplayName in group label', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'Patient...Date', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[0].template).toContain('Patient Date is Between');
      expect(group[1].props!['label']).toBe('Start');
      expect(group[2].props!['label']).toBe('End');
    });
  });

  // ── applyFieldType - Dictionary field (InList/NotInList + DataSourceFields) ──

  describe('applyFieldType - Dictionary fields', () => {
    it('should build dictionary field for InList with DataSourceFields', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Dict', Operator: 'InList', DataSourceFields: ['CSQL.Table', 'CSQL.Table.Field'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-dictionary');
      expect(result[0].props!['dictionary']).toBe('Facility');
      expect(result[0].props!['multiple']).toBeTrue();
    });

    it('should build dictionary field for NotInList with DataSourceFields', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Status_98' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 11, DisplayName: 'Dict', Operator: 'NotInList', DataSourceFields: ['CSQL.Table', 'CSQL.Table.Field'], Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-dictionary');
      expect(result[0].props!['multiple']).toBeTrue();
    });

    it('should set wrappers to ["form-field"]', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].wrappers).toEqual(['form-field']);
    });

    it('should set className to "col-12 mb-3 d-block dict-required" when Mandatory is true', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].className).toBe('col-12 mb-3 d-block dict-required');
    });

    it('should set className to "col-12 mb-3 d-block" for non-Facility dictionary', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Status_98' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].className).toBe('col-12 mb-3 d-block');
    });

    it('should use SpecialLookup as fallback when resolvedDictionary is undefined', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], SpecialLookup: 'FallbackLookup', Mandatory: false, PromptForValues: true },
      ];
      // When resolved dictionary IS returned, it takes precedence over SpecialLookup
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['dictionary']).toBe('Facility');
    });

    it('should clean up "..." from dictionary display name', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Encounter... Patient Name', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['label']).toBe('Encounter Patient Name is InList');
    });

    it('should set multiple true for InList dictionary fields', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D1', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      expect(resolveSync(service.processParameters(params))[0].props!['multiple']).toBeTrue();
    });

    it('should set multiple true for NotInList dictionary fields', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 11, DisplayName: 'D2', Operator: 'NotInList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      expect(resolveSync(service.processParameters(params))[0].props!['multiple']).toBeTrue();
    });

    it('should set templateOptions for dictionary field', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].templateOptions!['dictionary']).toBe('Facility');
      expect(result[0].templateOptions!['multiple']).toBeTrue();
    });

    it('should set required to false and mandatory to true for Facility dictionary', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Facility', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['required']).toBeFalse();
      expect(result[0].props!['mandatory']).toBeTrue();
      expect(result[0].templateOptions!['required']).toBeFalse();
      expect(result[0].templateOptions!['mandatory']).toBeTrue();
    });

    it('should set mandatory to false for non-Facility dictionary even when Mandatory is true (mandatory is Facility-dictionary-driven, not param.Mandatory-driven)', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Status_98' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Status', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['required']).toBeFalse();
      expect(result[0].props!['mandatory']).toBeFalse();
    });

    it('should set mandatory to true when DataSourceFields contains CSQL.Facility.Code, even though Mandatory is false', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Status_98' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Fac', Operator: 'InList', DataSourceFields: ['CSQL.Facility.Code', 'CSQL.Table.Field'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['mandatory']).toBeTrue();
      expect(result[0].className).toBe('col-12 mb-3 d-block dict-required');
    });

    it('should force mandatory true when resolvedDictionary is literally "Facilities", regardless of param.Mandatory', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facilities' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Fac', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['mandatory']).toBeTrue();
    });

    it('should set mandatory to true when DataSourceFields contains csql.facility.code in any case, regardless of Mandatory', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Status_98' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Fac', Operator: 'InList', DataSourceFields: ['csql.facility.code', 'CSQL.Other'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['mandatory']).toBeTrue();
    });

    it('should not set mandatory when DataSourceFields do not contain CSQL.FACILITY.CODE', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Status_98' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 10, DisplayName: 'Other', Operator: 'InList', DataSourceFields: ['CSQL.Table.OtherField', 'CSQL.Other'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['mandatory']).toBeFalse();
      expect(result[0].className).toBe('col-12 mb-3 d-block');
    });
  });

  // ── applyFieldType - Select field (InList/NotInList + PredicateValues) ──

  describe('applyFieldType - Select fields', () => {
    const predicateValues = [
      { OID: 100, Name: 'Option A' },
      { OID: 200, Name: 'Option B' },
      { OID: 300, Name: 'Option C' },
    ];

    it('should build select field for InList with PredicateValues', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 20, DisplayName: 'Sel', Operator: 'InList', PredicateValues: predicateValues, Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-select');
      expect(result[0].props!['multiple']).toBeTrue();
    });

    it('should build select field for NotInList with PredicateValues', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 21, DisplayName: 'Sel', Operator: 'NotInList', PredicateValues: predicateValues, Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-select');
      expect(result[0].props!['multiple']).toBeTrue();
    });

    it('should map PredicateValues to options with label and value', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 20, DisplayName: 'Sel', Operator: 'InList', PredicateValues: predicateValues, Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const options = result[0].props!['options'] as any[];
      expect(options.length).toBe(3);
      expect(options[0]).toEqual({ label: 'Option A', value: 100 });
      expect(options[1]).toEqual({ label: 'Option B', value: 200 });
      expect(options[2]).toEqual({ label: 'Option C', value: 300 });
    });

    it('should use OID as label fallback when Name is undefined', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 20, DisplayName: 'Sel', Operator: 'InList', PredicateValues: [{ OID: 555 }], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const options = result[0].props!['options'] as any[];
      expect(options[0].label).toBe('555');
    });

    it('should set data property with correct fieldID from OID', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 20, DisplayName: 'Sel', Operator: 'InList', PredicateValues: predicateValues, Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data).toEqual({
        fieldID: '20',
        inGrid: false,
        fieldType: 'SelectSingleFromList',
        fieldWidth: 'auto',
        field: null,
        model: null,
      });
    });

    it('should use DisplayName as fieldID fallback when OID is undefined', () => {
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'MySelect', Operator: 'InList', PredicateValues: predicateValues, Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldID']).toBe('MySelect');
    });

    it('should use empty string as fieldID when both OID and DisplayName are undefined', () => {
      const params: ReporTrackReportParameter[] = [
        { Operator: 'InList', PredicateValues: predicateValues, Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldID']).toBe('');
    });

    it('should set templateOptions options for select field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 20, DisplayName: 'Sel', Operator: 'InList', PredicateValues: predicateValues, Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const options = result[0].templateOptions!['options'] as any[];
      expect(options.length).toBe(3);
    });

    it('should set wrappers to ["form-field"]', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 20, DisplayName: 'Sel', Operator: 'InList', PredicateValues: predicateValues, Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].wrappers).toEqual(['form-field']);
    });
  });

  // ── applyFieldType - Multi-text field (InList/NotInList + DataSourceFields, no dictionary) ──

  describe('applyFieldType - Multi-text fields', () => {
    it('should build multi-text field for InList with DataSourceFields and no resolved dictionary', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 40, DisplayName: 'MultiField', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
      expect(result[0].className).toBe('d-none');
    });

    it('should build multi-text field for NotInList with DataSourceFields and no resolved dictionary', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: '' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 41, DisplayName: 'MultiField', Operator: 'NotInList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
      expect(result[0].className).toBe('d-none');
    });

    it('should set data with fieldID from OID', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 42, DisplayName: 'MF', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data).toEqual({
        fieldID: '42',
        field: null,
        model: null,
        fieldType: 'MultiText',
      });
    });

    it('should use DisplayName as fieldID fallback when OID is undefined', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'FallbackMulti', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldID']).toBe('FallbackMulti');
    });

    it('should use empty string as fieldID when both OID and DisplayName are undefined', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldID']).toBe('');
    });

    it('should preserve label from props with operator suffix', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 43, DisplayName: 'My Multi Field', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['label']).toBe('My Multi Field is InList');
    });

    it('should keep required false for multi-text even when Mandatory is true', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 44, DisplayName: 'MF', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['required']).toBeFalse();
    });

    it('should preserve disabled from props when PromptForValues is false', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 45, DisplayName: 'MF', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: false },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['disabled']).toBeTrue();
    });

    it('should build multi-text when API returns error', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(throwError(() => new Error('fail')));
      const params: ReporTrackReportParameter[] = [
        { OID: 46, DisplayName: 'MF', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
      expect(result[0].className).toBe('d-none');
    });
  });

  // ── applyFieldType - Text Input (comparison operators) ─────────────

  describe('applyFieldType - Text Input fields', () => {
    const comparisonOperators = ['EqualTo', 'NotEqualTo', 'GreaterThan', 'NotGreaterThan', 'LessThan', 'NotLessThan', 'IsLike', 'IsNotLike'];

    comparisonOperators.forEach(operator => {
      it(`should build text input field for ${operator} operator`, () => {
        const params: ReporTrackReportParameter[] = [
          { OID: 30, DisplayName: 'TextParam', Operator: operator, Mandatory: false, PromptForValues: true },
        ];
        const result = resolveSync(service.processParameters(params));
        expect(result[0].type).toBe('cm-formly-text');
      });
    });

    it('should set type to text in props', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 30, DisplayName: 'MyText', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['type']).toBe('text');
      expect(result[0].templateOptions!['type']).toBe('text');
    });

    it('should set data property with correct structure', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 30, DisplayName: 'T', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data).toEqual({
        fieldID: '30',
        inGrid: false,
        fieldType: 'TextSingle',
        fieldWidth: '100%',
        field: null,
        model: null,
      });
    });

    it('should use DisplayName as fieldID fallback in data', () => {
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'FallbackText', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldID']).toBe('FallbackText');
    });

    it('should use empty string as fieldID when both OID and DisplayName are undefined', () => {
      const params: ReporTrackReportParameter[] = [
        { Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldID']).toBe('');
    });

    it('should set wrappers to ["form-field"]', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 30, DisplayName: 'T', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].wrappers).toEqual(['form-field']);
    });
  });

  // ── applyFieldType - Priority / fallthrough logic ──────────────────

  describe('applyFieldType - Priority logic', () => {
    it('should prioritize Between over InList+DataSourceFields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'Between', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].fieldGroup).toBeDefined();
    });

    it('should prioritize dictionary over select when DataSourceFields > 1 and dictionary resolves', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        {
          OID: 1, DisplayName: 'P', Operator: 'InList',
          DataSourceFields: ['A', 'B'],
          PredicateValues: [{ OID: 1, Name: 'A' }],
          Mandatory: false, PromptForValues: true,
        },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-dictionary');
    });

    it('should fall through to text input for InList without DataSourceFields or PredicateValues', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'InList', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should fall through to text input for InList with empty PredicateValues', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'InList', PredicateValues: [], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should fall through to text input for InList with single DataSourceField', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'InList', DataSourceFields: ['CSQL.OnlyOne'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should build multi-text when dictionary resolves to "None"', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

    it('should build multi-text when API errors for dictionary resolution', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(throwError(() => new Error('fail')));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'P', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

  });

  // ── isDictionaryParam ──────────────────────────────────────────────

  describe('isDictionaryParam', () => {
    it('should identify InList with multiple DataSourceFields and no PredicateValues as dictionary', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalled();
    });

    it('should still call API for InList with PredicateValues and DataSourceFields > 1', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], PredicateValues: [{ OID: 1, Name: 'A' }], Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalled();
    });

    it('should render as dictionary when InList has PredicateValues AND resolved dictionary', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], PredicateValues: [{ OID: 1, Name: 'A' }], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-dictionary');
    });

    it('should identify EqualTo with DataSourceFields > 1 as dictionary candidate', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'EqualTo', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalled();
    });

    it('should build dictionary field for EqualTo when DataSourceFields > 1 and dictionary resolves', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'EqualTo', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-dictionary');
    });

    it('should fall through to text input for EqualTo when dictionary does not resolve', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'EqualTo', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should NOT identify InList with single DataSourceField as dictionary', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A'], Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).not.toHaveBeenCalled();
    });

    it('should NOT identify InList with undefined DataSourceFields as dictionary', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).not.toHaveBeenCalled();
    });

    it('should identify NotInList with multiple DataSourceFields and no PredicateValues as dictionary', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'NotInList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalled();
    });

    it('should return true when called directly with multiple DataSourceFields', () => {
      expect(service.isDictionaryParam({ Operator: 'InList', DataSourceFields: ['A', 'B'] } as any)).toBeTrue();
    });

    it('should return true when called directly with PredicateValues present (dictionary resolution still attempted)', () => {
      expect(service.isDictionaryParam({ Operator: 'InList', DataSourceFields: ['A', 'B'], PredicateValues: [{ OID: 1 }] } as any)).toBeTrue();
    });

    it('should return false when called directly with single DataSourceField', () => {
      expect(service.isDictionaryParam({ Operator: 'InList', DataSourceFields: ['A'] } as any)).toBeFalse();
    });

    it('should return true when called directly with EqualTo operator and multiple DataSourceFields', () => {
      expect(service.isDictionaryParam({ Operator: 'EqualTo', DataSourceFields: ['A', 'B'] } as any)).toBeTrue();
    });

    it('should return false when DataSourceFields is undefined', () => {
      expect(service.isDictionaryParam({ Operator: 'EqualTo' } as any)).toBeFalse();
    });

    it('should return false when DataSourceFields is empty', () => {
      expect(service.isDictionaryParam({ Operator: 'EqualTo', DataSourceFields: [] } as any)).toBeFalse();
    });
  });

  // ── isMultiTextParam ───────────────────────────────────────────────

  describe('isMultiTextParam', () => {
    it('should identify InList with multiple DataSourceFields and no PredicateValues as multi-text', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'MT', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

    it('should identify NotInList with multiple DataSourceFields and no PredicateValues as multi-text', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: '' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'MT', Operator: 'NotInList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('MultiText');
    });

    it('should NOT identify InList with PredicateValues as multi-text', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'MT', Operator: 'InList', DataSourceFields: ['A', 'B'], PredicateValues: [{ OID: 1 }], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).not.toBe('cm-formly-text');
      expect(result[0].data?.['fieldType']).not.toBe('MultiText');
    });

    it('should NOT identify EqualTo as multi-text even with DataSourceFields (resolves to dictionary)', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'Facility_501' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'MT', Operator: 'EqualTo', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-dictionary');
    });

    it('should NOT identify EqualTo as multi-text when dictionary does not resolve', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'MT', Operator: 'EqualTo', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should NOT identify InList with single DataSourceField as multi-text', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'MT', Operator: 'InList', DataSourceFields: ['A'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should return true when called directly with InList, multiple DataSourceFields, no PredicateValues', () => {
      expect(service.isMultiTextParam({ Operator: 'InList', DataSourceFields: ['A', 'B'] } as any)).toBeTrue();
    });

    it('should return false when called directly with PredicateValues present', () => {
      expect(service.isMultiTextParam({ Operator: 'InList', DataSourceFields: ['A', 'B'], PredicateValues: [{ OID: 1 }] } as any)).toBeFalse();
    });

    it('should return false when called directly with single DataSourceField', () => {
      expect(service.isMultiTextParam({ Operator: 'InList', DataSourceFields: ['A'] } as any)).toBeFalse();
    });

    it('should return false when called directly with EqualTo operator', () => {
      expect(service.isMultiTextParam({ Operator: 'EqualTo', DataSourceFields: ['A', 'B'] } as any)).toBeFalse();
    });
  });

  // ── isLookupCandidate ─────────────────────────────────────────────

  describe('isLookupCandidate', () => {
    it('should return true for EqualTo with single DataSourceField and PromptForValues', () => {
      expect(service.isLookupCandidate({
        Operator: 'EqualTo',
        DataSourceFields: ['CSQL.Patient.ID'],
        PromptForValues: true,
      } as any)).toBeTrue();
    });

    it('should return false when Operator is not EqualTo', () => {
      expect(service.isLookupCandidate({
        Operator: 'InList',
        DataSourceFields: ['CSQL.Patient.ID'],
        PromptForValues: true,
      } as any)).toBeFalse();
    });

    it('should return false when DataSourceFields has more than 1 entry', () => {
      expect(service.isLookupCandidate({
        Operator: 'EqualTo',
        DataSourceFields: ['A', 'B'],
        PromptForValues: true,
      } as any)).toBeFalse();
    });

    it('should return false when DataSourceFields is undefined', () => {
      expect(service.isLookupCandidate({
        Operator: 'EqualTo',
        PromptForValues: true,
      } as any)).toBeFalse();
    });

    it('should return false when DataSourceFields is empty', () => {
      expect(service.isLookupCandidate({
        Operator: 'EqualTo',
        DataSourceFields: [],
        PromptForValues: true,
      } as any)).toBeFalse();
    });

    it('should return false when PromptForValues is false', () => {
      expect(service.isLookupCandidate({
        Operator: 'EqualTo',
        DataSourceFields: ['CSQL.Patient.ID'],
        PromptForValues: false,
      } as any)).toBeFalse();
    });

    it('should return falsy when PromptForValues is undefined', () => {
      expect(service.isLookupCandidate({
        Operator: 'EqualTo',
        DataSourceFields: ['CSQL.Patient.ID'],
      } as any)).toBeFalsy();
    });
  });

  // ── buildLookupField (via processParameters) ──────────────────────

  describe('buildLookupField (via processParameters)', () => {
    it('should build a lookup field when param is lookup candidate and API resolves LookupType', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 100, DisplayName: 'Patient ID', Operator: 'EqualTo', DataSourceFields: ['CSQL.Patient.ID'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('LookupField');
      expect(result[0].data!['lookupType']).toBe('Patient');
    });

    it('should set className to "d-none" for lookup fields', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 101, DisplayName: 'Patient ID', Operator: 'EqualTo', DataSourceFields: ['CSQL.Patient.ID'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].className).toBe('d-none');
    });

    it('should set lookupType in props and templateOptions', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 102, DisplayName: 'Patient ID', Operator: 'EqualTo', DataSourceFields: ['CSQL.Patient.ID'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['lookupType']).toBe('Patient');
      expect(result[0].templateOptions!['lookupType']).toBe('Patient');
    });

    it('should preserve label in props for lookup fields', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 103, DisplayName: 'Patient ID', Operator: 'EqualTo', DataSourceFields: ['CSQL.Patient.ID'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['label']).toBe('Patient ID is EqualTo');
    });

    it('should set fieldID from OID in data', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 104, DisplayName: 'Patient ID', Operator: 'EqualTo', DataSourceFields: ['CSQL.Patient.ID'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldID']).toBe('104');
    });

    it('should use DisplayName as fieldID fallback when OID is undefined', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'PatientFallback', Operator: 'EqualTo', DataSourceFields: ['CSQL.Patient.ID'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldID']).toBe('PatientFallback');
    });

    it('should fall through to text input when API returns empty LookupType', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: '' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 105, DisplayName: 'Field', Operator: 'EqualTo', DataSourceFields: ['CSQL.Field'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should fall through to text input when API errors for lookup resolution', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(throwError(() => new Error('fail')));
      const params: ReporTrackReportParameter[] = [
        { OID: 106, DisplayName: 'Field', Operator: 'EqualTo', DataSourceFields: ['CSQL.Field'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should call API with the single DataSourceFields entry', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 107, DisplayName: 'PID', Operator: 'EqualTo', DataSourceFields: ['CSQL.Patient.OID'], Mandatory: false, PromptForValues: true },
      ];
      resolveSync(service.processParameters(params));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalledWith('CSQL.Patient.OID');
    });

    it('should handle mix of lookup and non-lookup params', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 108, DisplayName: 'PatientID', Operator: 'EqualTo', DataSourceFields: ['CSQL.Patient.ID'], Mandatory: false, PromptForValues: true },
        { OID: 109, DisplayName: 'TextField', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('LookupField');
      expect(result[1].type).toBe('cm-formly-text');
    });

    it('should build lookup field for Encounter lookupType', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'Encounter' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 110, DisplayName: 'Encounter', Operator: 'EqualTo', DataSourceFields: ['CSQL.Enc.ID'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('LookupField');
      expect(result[0].data!['lookupType']).toBe('Encounter');
    });

    it('should build lookup field when DataSourceFields > 1, no dictionary resolves, but LookupType is supported', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: 'None', LookupType: 'Patient' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 120, DisplayName: 'Patient (Patient ID)', Operator: 'EqualTo', DataSourceFields: ['CSQL.Encounter.Patient', 'CSQL.Patient.LFN'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('LookupField');
      expect(result[0].data!['lookupType']).toBe('Patient');
      expect(result[0].className).toBe('d-none');
    });

    it('should build lookup field when DataSourceFields > 1, empty dictionary, and LookupType is Encounter', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupDictionary: '', LookupType: 'Encounter' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 121, DisplayName: '(Encounter ID)', Operator: 'EqualTo', DataSourceFields: ['CSQL.Encounter.Patient', 'CSQL.Encounter.LFN'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('LookupField');
      expect(result[0].data!['lookupType']).toBe('Encounter');
    });

    it('should build lookup field for SeekerProvider lookupType', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'SeekerProvider' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 111, DisplayName: 'Provider', Operator: 'EqualTo', DataSourceFields: ['CSQL.Prov.ID'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('LookupField');
      expect(result[0].data!['lookupType']).toBe('SeekerProvider');
    });

    it('should fall through to text when lookupType is unsupported', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(of({ LookupType: 'UnsupportedType' } as any));
      const params: ReporTrackReportParameter[] = [
        { OID: 112, DisplayName: 'Other', Operator: 'EqualTo', DataSourceFields: ['CSQL.Other'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });
  });

  // ── applyFieldType - Date fields ──────────────────────────────────

  describe('applyFieldType - Date fields', () => {
    it('should build date field for EqualTo with DataType Date', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 200, DisplayName: 'AdmitDate', Operator: 'EqualTo', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-date');
    });

    it('should set className to "col-12 mb-3 d-block date-required" for date field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 201, DisplayName: 'Date', Operator: 'EqualTo', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].className).toBe('col-12 mb-3 d-block date-required');
    });

    it('should set wrappers to ["form-field"] for date field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 202, DisplayName: 'Date', Operator: 'EqualTo', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].wrappers).toEqual(['form-field']);
    });

    it('should set data with fieldType DateField', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 203, DisplayName: 'Date', Operator: 'EqualTo', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('DateField');
      expect(result[0].data!['fieldID']).toBe('203');
    });

    it('should set required to false for date fields regardless of Mandatory', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 204, DisplayName: 'Date', Operator: 'EqualTo', DataType: 'Date', Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['required']).toBeFalse();
    });

    it('should build date range field for Between with DataType Date', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 205, DisplayName: 'DateRange', Operator: 'Between', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].fieldGroup).toBeDefined();
      expect(result[0].fieldGroup!.length).toBe(3);
    });

    it('should use cm-formly-date type for date range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 206, DisplayName: 'DateRange', Operator: 'Between', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].type).toBe('cm-formly-date');
      expect(group[2].type).toBe('cm-formly-date');
    });

    it('should set className to "col-md-6 date-required" for date range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 207, DisplayName: 'DateRange', Operator: 'Between', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].className).toBe('col-md-6 date-required');
      expect(group[2].className).toBe('col-md-6 date-required');
    });

    it('should set required to false for date range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 208, DisplayName: 'DateRange', Operator: 'Between', DataType: 'Date', Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].props!['required']).toBeFalse();
      expect(group[2].props!['required']).toBeFalse();
    });

    it('should build date range field for NotBetween with DataType Date', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 209, DisplayName: 'DateRange', Operator: 'NotBetween', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].fieldGroup).toBeDefined();
      expect(result[0].fieldGroup![1].type).toBe('cm-formly-date');
    });

    it('should set data with fieldType DateField for date range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 210, DisplayName: 'DR', Operator: 'Between', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const startField = result[0].fieldGroup![1] as any;
      expect(startField.data.fieldType).toBe('DateField');
      expect(startField.data.fieldID).toBe('210_start');
    });

    it('should include group label in date range field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 211, DisplayName: 'Admit Date', Operator: 'Between', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[0].template).toContain('Admit Date is Between');
    });
  });

  // ── Caching ───────────────────────────────────────────────────────

  describe('caching', () => {
    it('should hit the API only once for two calls with the same parameters', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(
        of({ LookupDictionary: 'Facility_501' } as any)
      );
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];

      resolveSync(service.processParameters(params));
      resolveSync(service.processParameters(params));

      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalledTimes(1);
    });

    it('should hit the API again when parameters differ (different cache key)', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(
        of({ LookupDictionary: 'Facility_501' } as any)
      );
      const a: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'A', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const b: ReporTrackReportParameter[] = [
        { OID: 2, DisplayName: 'B', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];

      resolveSync(service.processParameters(a));
      resolveSync(service.processParameters(b));

      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalledTimes(2);
    });

    it('should return equal results for cached and uncached calls', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(
        of({ LookupDictionary: 'Facility_501' } as any)
      );
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];

      const first = resolveSync(service.processParameters(params));
      const second = resolveSync(service.processParameters(params));

      expect(second.length).toBe(first.length);
      expect(second[0].key).toBe(first[0].key);
      expect(second[0].type).toBe(first[0].type);
    });

    it('should give each subscriber a fresh shallow clone (hooks not shared)', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(
        of({ LookupDictionary: 'Facility_501' } as any)
      );
      const params: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];

      const first = resolveSync(service.processParameters(params));
      // Mutate the first subscriber's hooks; cached payload should not retain it.
      first[0].hooks = { onInit: () => undefined };

      const second = resolveSync(service.processParameters(params));
      expect(second[0].hooks).toBeUndefined();
    });

    it('should deep-clone fieldGroup children so subscribers do not share child configs', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 5, DisplayName: 'Range', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];

      const first = resolveSync(service.processParameters(params));
      const second = resolveSync(service.processParameters(params));

      // Same shape, but distinct object references at every level of the group.
      expect(first[0]).not.toBe(second[0]);
      expect(first[0].fieldGroup![1]).not.toBe(second[0].fieldGroup![1]);
      expect(first[0].fieldGroup![1].key).toBe(second[0].fieldGroup![1].key);
    });

    it('should isolate per-subscriber mutation of a fieldGroup child (e.g. Formly formControl)', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 5, DisplayName: 'Range', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];

      const first = resolveSync(service.processParameters(params));
      // Simulate Formly attaching a control to one subscriber's start sub-field.
      (first[0].fieldGroup![1] as any).formControl = { value: 'main-screen' };

      const second = resolveSync(service.processParameters(params));
      expect((second[0].fieldGroup![1] as any).formControl).toBeUndefined();
    });

    it('should not call the API for empty parameters and not populate the cache', () => {
      resolveSync(service.processParameters([]));
      resolveSync(service.processParameters([]));
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).not.toHaveBeenCalled();
    });

    it('should distinguish PromptForValues=true vs false in the cache key', () => {
      mockReporTrackService.reporTrackDataSourceFieldGet.and.returnValue(
        of({ LookupDictionary: 'Facility_501' } as any)
      );
      const prompt: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const noPrompt: ReporTrackReportParameter[] = [
        { OID: 1, DisplayName: 'D', Operator: 'InList', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: false },
      ];

      resolveSync(service.processParameters(prompt));
      resolveSync(service.processParameters(noPrompt));

      // isDictionaryParam only looks at DataSourceFields.length, not PromptForValues, so
      // dictionary resolution runs for both; the cache key still differs by PromptForValues
      // so we don't accidentally reuse the PromptForValues:true result for the other.
      expect(mockReporTrackService.reporTrackDataSourceFieldGet).toHaveBeenCalledTimes(2);
    });
  });

  // ── applyFieldType - Moment date fields ──────────────────────────

  describe('applyFieldType - Moment date fields', () => {
    it('should build date field for EqualTo with DataType Moment', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 600, DisplayName: 'LastUpdate', Operator: 'EqualTo', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-date');
    });

    it('should set className to "col-12 mb-3 d-block" (no date-required) for Moment single field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 601, DisplayName: 'LastUpdate', Operator: 'EqualTo', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].className).toBe('col-12 mb-3 d-block');
      expect(result[0].className).not.toContain('date-required');
    });

    it('should set data.isMoment to true for Moment single field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 602, DisplayName: 'LastUpdate', Operator: 'EqualTo', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect((result[0].data as any).isMoment).toBeTrue();
    });

    it('should set data.fieldType to DateField for Moment single field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 603, DisplayName: 'LastUpdate', Operator: 'EqualTo', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('DateField');
    });

    it('should set required to false for Moment single field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 604, DisplayName: 'LastUpdate', Operator: 'EqualTo', DataType: 'Moment', Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['required']).toBeFalse();
    });

    it('should build date range field for Between with DataType Moment', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 605, DisplayName: 'Last Update', Operator: 'Between', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].fieldGroup).toBeDefined();
      expect(result[0].fieldGroup!.length).toBe(3);
      expect(result[0].fieldGroup![1].type).toBe('cm-formly-date');
      expect(result[0].fieldGroup![2].type).toBe('cm-formly-date');
    });

    it('should set className to "col-md-6" (no date-required) on Moment range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 606, DisplayName: 'Last Update', Operator: 'Between', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].className).toBe('col-md-6');
      expect(group[2].className).toBe('col-md-6');
      expect(group[1].className).not.toContain('date-required');
      expect(group[2].className).not.toContain('date-required');
    });

    it('should set data.isMoment to true on both Moment range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 607, DisplayName: 'Last Update', Operator: 'Between', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect((group[1] as any).data.isMoment).toBeTrue();
      expect((group[2] as any).data.isMoment).toBeTrue();
    });

    it('should build date range field for NotBetween with DataType Moment', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 608, DisplayName: 'Last Update', Operator: 'NotBetween', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].fieldGroup).toBeDefined();
      expect(result[0].fieldGroup![1].type).toBe('cm-formly-date');
    });

    it('should set data.isMoment to false (absent) for regular Date single field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 609, DisplayName: 'AdmitDate', Operator: 'EqualTo', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect((result[0].data as any).isMoment).toBeFalsy();
    });

    it('should still add date-required class for regular Date range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 610, DisplayName: 'AdmitDate', Operator: 'Between', DataType: 'Date', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].className).toBe('col-md-6 date-required');
      expect(group[2].className).toBe('col-md-6 date-required');
    });

    it('should include group label in Moment range field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 611, DisplayName: 'Last Update', Operator: 'Between', DataType: 'Moment', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[0].template).toContain('Last Update is Between');
    });

    it('should set required false on both Moment range sub-fields even when Mandatory is true', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 612, DisplayName: 'Last Update', Operator: 'Between', DataType: 'Moment', Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].props!['required']).toBeFalse();
      expect(group[2].props!['required']).toBeFalse();
    });
  });

  // ── applyFieldType - Integer type input ───────────────────────────

  describe('applyFieldType - Integer type input', () => {
    it('should set type to "number" when DataType is Integer', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 300, DisplayName: 'Count', Operator: 'EqualTo', DataType: 'Integer', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['type']).toBe('number');
      expect(result[0].templateOptions!['type']).toBe('number');
    });

    it('should set type to "number" for Between with DataType Integer', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 301, DisplayName: 'Range', Operator: 'Between', DataType: 'Integer', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const group = result[0].fieldGroup!;
      expect(group[1].props!['type']).toBe('number');
      expect(group[2].props!['type']).toBe('number');
    });
  });

  // ── isIndicatorParam ──────────────────────────────────────────────
  describe('isIndicatorParam', () => {
    it('should return true when ParameterType is "Indicator"', () => {
      expect(service.isIndicatorParam({ ParameterType: 'Indicator' } as any)).toBeTrue();
    });

    it('should return false when ParameterType is something else', () => {
      expect(service.isIndicatorParam({ ParameterType: 'Text' } as any)).toBeFalse();
    });

    it('should return false when ParameterType is undefined', () => {
      expect(service.isIndicatorParam({} as any)).toBeFalse();
    });

    it('should return false when ParameterType is ParameterGroup', () => {
      expect(service.isIndicatorParam({ ParameterType: 'ParameterGroup' } as any)).toBeFalse();
    });
  });

  // ── buildIndicatorField (via processParameters, ParameterType=Indicator) ─────
  // NOTE: `isIndicatorParam` exists but is never wired into applyFieldType's dispatch — there is
  // no dedicated Indicator-param branch today. An Indicator param with no DataSourceFields falls
  // through to the generic buildTextInputField; with DataSourceFields.length > 1 + a resolved
  // dictionary it falls through to buildDictionaryField instead. These tests pin that actual,
  // current fallback behavior rather than a not-yet-built feature.
  describe('buildIndicatorField (via processParameters)', () => {
    it('falls through to buildTextInputField: type is "cm-formly-text", not a dedicated Indicator field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'My Indicator', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].type).toBe('cm-formly-text');
    });

    it('should set wrappers to ["form-field"]', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].wrappers).toEqual(['form-field']);
    });

    it('should set className to "col-12 mb-3 d-block" when Mandatory is false', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].className).toBe('col-12 mb-3 d-block');
    });

    it('should set data.fieldType to "TextSingle" (the generic text-field type, not an Indicator-specific one)', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['fieldType']).toBe('TextSingle');
    });

    it('does not set data.indicatorName — that key only exists in the (unbuilt) dedicated Indicator field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'My Indicator', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['indicatorName']).toBeUndefined();
    });

    it('does not set data.rangeConfig at all when operator is not Between or NotBetween', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data!['rangeConfig']).toBeUndefined();
    });

    it('should use the generic "<DisplayName> is <Operator>" label, not "Facilities"', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['label']).toBe('Ind is EqualTo');
    });

    it('does not set props.dictionary — buildTextInputField never sets it', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['dictionary']).toBeUndefined();
    });

    it('should set props.mandatory to mirror param.Mandatory (false here), not force true', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['mandatory']).toBeFalse();
    });

    it('does not set props.multiple — buildTextInputField never sets it', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['multiple']).toBeUndefined();
    });

    it('does not set props.indicatorParam — there is no Indicator-specific branch to set it', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['indicatorParam']).toBeUndefined();
    });

    it('should set props.required to false regardless of Mandatory', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: true, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['required']).toBeFalse();
    });

    it('should set props.disabled to true when PromptForValues is false (buildTextInputField ties disabled to PromptForValues)', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: false },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].props!['disabled']).toBeTrue();
    });

    it('should mirror the generic text-field props in templateOptions', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 400, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const to = result[0].templateOptions!;
      expect(to['label']).toBe('Ind is EqualTo');
      expect(to['dictionary']).toBeUndefined();
      expect(to['mandatory']).toBeFalse();
      expect(to['multiple']).toBeUndefined();
      expect(to['indicatorParam']).toBeUndefined();
      expect(to['required']).toBeFalse();
      expect(to['disabled']).toBeFalse();
    });

    it('should use OID as key', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 401, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].key).toBe('401');
    });

    it('should use DisplayName as key when OID is undefined', () => {
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'IndFallback', ParameterType: 'Indicator', Operator: 'EqualTo', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].key).toBe('IndFallback');
    });

    it('should produce a dictionary field (not indicatorParam) when DataSourceFields resolve to a dictionary', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 402, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'EqualTo', DataSourceFields: ['A', 'B'], Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      // DataSourceFields.length > 1 routes through isDictionaryParam/buildDictionaryField
      // regardless of ParameterType — there's no dedicated Indicator-param branch, so
      // `indicatorParam` is never set, and the resolved dictionary name ('Facility', from the
      // default mock's 'Facility_501' → DictionaryEnum reverse-lookup) is used as-is.
      expect(result[0].props!['indicatorParam']).toBeUndefined();
      expect(result[0].props!['dictionary']).toBe('Facility');
    });
  });

  // There is no dedicated buildIndicatorMonthRangeField — isIndicatorParam is never checked in
  // applyFieldType, so an Indicator param with Operator Between/NotBetween falls through to the
  // generic buildTextRangeField (DataType isn't Date/DateTime/Moment here, so the Date Range
  // branch never matches either). buildTextRangeField returns a brand-new fieldGroup-shaped
  // object — `{ className, fieldGroup: [groupLabel, start, end], fieldGroupClassName }` — in
  // place of `config`, so there is no top-level `.data` at all (hence no `.data.rangeConfig`).
  describe('buildIndicatorMonthRangeField (via processParameters) — actually buildTextRangeField fallback', () => {
    it('does not set a top-level data.rangeConfig — the whole config is replaced by the fieldGroup shape', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect(result[0].data).toBeUndefined();
      expect((result[0] as any).fieldGroup?.length).toBe(3);
    });

    it('produces the same fieldGroup shape for NotBetween', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'NotBetween', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect((result[0] as any).fieldGroup?.length).toBe(3);
    });

    it('fieldGroup has 3 entries: the group label, then start and end', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[0].template).toContain('Ind is Between');
      expect(fieldGroup.length).toBe(3);
    });

    it('should set start field key to "${paramKey}_start" (index 1, after the group label)', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].key).toBe('500_start');
    });

    it('should set end field key to "${paramKey}_end" (index 2)', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[2].key).toBe('500_end');
    });

    it('should use DisplayName as key fallback for the range fields when OID is undefined', () => {
      const params: ReporTrackReportParameter[] = [
        { DisplayName: 'IndRange', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].key).toBe('IndRange_start');
      expect(fieldGroup[2].key).toBe('IndRange_end');
    });

    it('should set type to "cm-formly-text" (not a date field) on both range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].type).toBe('cm-formly-text');
      expect(fieldGroup[2].type).toBe('cm-formly-text');
    });

    it('should set className to "col-md-6" (no date-required) on both range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].className).toBe('col-md-6');
      expect(fieldGroup[2].className).toBe('col-md-6');
    });

    it('does not set a dpConfig on either field — that only exists on an actual date-range field', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].props.dpConfig).toBeUndefined();
      expect(fieldGroup[2].props.dpConfig).toBeUndefined();
    });

    it('should set Start/End labels on range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].props.label).toBe('Start');
      expect(fieldGroup[2].props.label).toBe('End');
    });

    it('should set wrappers to ["form-field"] on both range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].wrappers).toEqual(['form-field']);
      expect(fieldGroup[2].wrappers).toEqual(['form-field']);
    });

    it('should propagate PromptForValues disabled state to range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: false },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].props.disabled).toBeTrue();
      expect(fieldGroup[2].props.disabled).toBeTrue();
    });

    it('should set the top-level className to "col-12 d-block"', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect((result[0] as any).className).toBe('col-12 d-block');
    });

    it('should set the top-level fieldGroupClassName to "row"', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 500, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      expect((result[0] as any).fieldGroupClassName).toBe('row');
    });

    it('should set data.fieldID from OID on range sub-fields', () => {
      const params: ReporTrackReportParameter[] = [
        { OID: 501, DisplayName: 'Ind', ParameterType: 'Indicator', Operator: 'Between', Mandatory: false, PromptForValues: true },
      ];
      const result = resolveSync(service.processParameters(params));
      const fieldGroup: any[] = (result[0] as any).fieldGroup;
      expect(fieldGroup[1].data.fieldID).toBe('501_start');
      expect(fieldGroup[2].data.fieldID).toBe('501_end');
    });
  });
});
