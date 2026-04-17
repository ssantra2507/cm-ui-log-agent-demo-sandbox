import { Injectable, inject } from '@angular/core';
import { Observable, of, forkJoin } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { ReporTrackReportParameter, ReporTrackService } from 'projects/cm-midas-api';
import { ExtendedFormlyFieldConfig } from 'src/cm-services/core/rules.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

@Injectable({
  providedIn: 'root'
})
export class ParameterProcessorService {
  private reportTrackService = inject(ReporTrackService);

  /** Reverse map: DictionaryEnum value → key name (e.g. 'Facility_501' → 'Facilities') */
  private readonly dictionaryValueToKey: Map<string, string>;

  constructor() {
    this.dictionaryValueToKey = new Map<string, string>();
    for (const key of Object.keys(DictionaryEnum)) {
      this.dictionaryValueToKey.set(DictionaryEnum[key], key);
    }
  }

  /**
   * Convert ReporTrackReportParameter[] to FormlyFieldConfig[].
   * For dictionary fields, calls the API to resolve the dictionary name.
   */
  processParameters(parameters: ReporTrackReportParameter[]): Observable<ExtendedFormlyFieldConfig[]> {
    if (!parameters || parameters.length === 0) {
      return of([] as ExtendedFormlyFieldConfig[]);
    }

    const filtered = parameters.filter(p => p.ParameterType !== 'ParameterGroup');

    // Identify dictionary params that need API resolution
    const dictionaryParams = filtered.filter(p => this.isDictionaryParam(p));

    if (dictionaryParams.length === 0) {
      return of(filtered.map(param => this.buildFieldConfig(param)));
    }

    // Build API calls for each dictionary param in parallel
    const apiCalls: Record<string, Observable<string>> = {};
    for (const param of dictionaryParams) {
      const lastField = param.DataSourceFields[param.DataSourceFields.length - 1];
      const paramKey = param.OID?.toString() || param.DisplayName;
      apiCalls[paramKey] = this.reportTrackService.reporTrackDataSourceFieldGet(lastField).pipe(
        map(result => {
          const lookupDictionary = result?.LookupDictionary;
          if (lookupDictionary) {
            return this.dictionaryValueToKey.get(lookupDictionary) || lookupDictionary;
          }
          return '';
        }),
        catchError(() => of(''))
      );
    }

    return forkJoin(apiCalls).pipe(
      map(resolvedDictionaries => {
        return filtered.map(param => {
          const paramKey = param.OID?.toString() || param.DisplayName;
          if (this.isDictionaryParam(param) && resolvedDictionaries[paramKey]) {
            return this.buildFieldConfig(param, resolvedDictionaries[paramKey]);
          }
          return this.buildFieldConfig(param);
        });
      })
    );
  }

  private isDictionaryParam(param: ReporTrackReportParameter): boolean {
    return (param.Operator === 'InList' || param.Operator === 'NotInList')
      && param.DataSourceFields?.length > 1
      && !param.PredicateValues?.length;
  }

  private buildFieldConfig(param: ReporTrackReportParameter, resolvedDictionary?: string): ExtendedFormlyFieldConfig {
    const baseConfig: ExtendedFormlyFieldConfig = {
      key: param.OID?.toString() || param.DisplayName,
      className: 'col-12 mb-3 d-block',
      props: {
        label: param.DisplayName,
        required: param.Mandatory,
        description: param.PromptForValues ? '' : 'Value will be requested at runtime',
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: param.DisplayName,
        required: param.Mandatory,
        description: param.PromptForValues ? '' : 'Value will be requested at runtime',
        disabled: !param.PromptForValues,
      },
    };

    // Determine field type based on operator and lookup configuration
    return this.applyFieldType(baseConfig, param, resolvedDictionary);
  }

  private applyFieldType(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter,
    resolvedDictionary?: string
  ): ExtendedFormlyFieldConfig {
    const operator = param.Operator;

    // Text Range (Between/NotBetween operators) - 2 text fields
    if (operator === 'Between' || operator === 'NotBetween') {
      return this.buildTextRangeField(config, param);
    }


    // List Selection (InList/NotInList with PredicateValues)
    if ((operator === 'InList' || operator === 'NotInList') && param.PredicateValues?.length) {
      return this.buildSelectField(config, param);
    }

    // Dictionary Lookup (InList/NotInList with DataSourceFields)
    if ((operator === 'InList' || operator === 'NotInList') && param.DataSourceFields?.length > 1) {
      return this.buildDictionaryField(config, param, resolvedDictionary);
    }


    // All other comparison operators - 1 text field
    // EqualTo, NotEqualTo, GreaterThan, NotGreaterThan, LessThan, NotLessThan, IsLike, IsNotLike
    return this.buildTextInputField(config, param);
  }

  private buildTextRangeField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    // Use unique keys for each text field at the top level
    const paramKey = param.OID?.toString() || param.DisplayName;

    const startTextField: ExtendedFormlyFieldConfig = {
      key: `${paramKey}_start`,
      type: 'cm-formly-text',
      wrappers: ['form-field'],
      className: 'col-md-6',
      data: {
        fieldID: `${paramKey}_start`,
        inGrid: false,
        fieldType: 'TextSingle',
        fieldWidth: '100%',
        field: null,
        model: null,
      },
      props: {
        label: `${param.DisplayName} - Start`,
        type: 'text',
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: `${param.DisplayName} - Start`,
        type: 'text',
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
    };

    const endTextField: ExtendedFormlyFieldConfig = {
      key: `${paramKey}_end`,
      type: 'cm-formly-text',
      wrappers: ['form-field'],
      className: 'col-md-6',
      data: {
        fieldID: `${paramKey}_end`,
        inGrid: false,
        fieldType: 'TextSingle',
        fieldWidth: '100%',
        field: null,
        model: null,
      },
      props: {
        label: `${param.DisplayName} - End`,
        type: 'text',
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: `${param.DisplayName} - End`,
        type: 'text',
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
    };

    // Field group without a key - children are at top level of form model
    return {
      className: 'col-12 d-block',
      fieldGroup: [startTextField, endTextField],
      fieldGroupClassName: 'row',
    };
  }

  private buildDictionaryField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter,
    resolvedDictionary?: string
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-dictionary';
    config.wrappers = ['form-field'];
    config.className = 'col-12 mb-3 d-block w-99';

    // Remove "..." from display name (e.g. "Encounter... Patient Name" → "Encounter Patient Name")
    const label = param.DisplayName?.replace('...', ' ').replace(/\s+/g, ' ').trim();

    // Use resolved dictionary name from API, fallback to SpecialLookup
    const dictionary = resolvedDictionary || param.SpecialLookup;

    config.props = {
      ...config.props,
      label,
      dictionary,
      multiple: param.Operator === 'InList' || param.Operator === 'NotInList',
    };
    config.templateOptions = {
      ...config.templateOptions,
      label,
      dictionary,
      multiple: param.Operator === 'InList' || param.Operator === 'NotInList',
    };
    return config;
  }

  private buildSelectField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-select';
    config.wrappers = ['form-field'];

    // Initialize data property for formly components expecting FieldData structure
    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      inGrid: false,
      fieldType: 'SelectSingleFromList',
      fieldWidth: 'auto',
      field: null,
      model: null,
    };

    const options = param.PredicateValues?.map(pv => ({
      label: pv.Name || pv.OID?.toString(),
      value: pv.OID,
    })) || [];

    config.props = {
      ...config.props,
      multiple: param.Operator === 'InList' || param.Operator === 'NotInList',
      options,
    };
    config.templateOptions = {
      ...config.templateOptions,
      multiple: param.Operator === 'InList' || param.Operator === 'NotInList',
      options,
    };
    return config;
  }

  private buildTextInputField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-text';
    config.wrappers = ['form-field'];

    // Initialize data property for formly components expecting FieldData structure
    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      inGrid: false,  // Report parameters are never in grids
      fieldType: 'TextSingle',  // Appropriate for text inputs
      fieldWidth: '100%',  // Let component calculate proper width
      field: null,  // User Field metadata not applicable for reports
      model: null,  // Managed by formly
    };

    config.props = {
      ...config.props,
      type: 'text',
      label: param.DisplayName,
    };
    config.templateOptions = {
      ...config.templateOptions,
      type: 'text',
      label: param.DisplayName,
    };
    return config;
  }

  /**
   * Check if parameters array has any visible fields
   */
  hasVisibleParameters(parameters: ReporTrackReportParameter[]): boolean {
    return parameters?.some(p => p.PromptForValues) || false;
  }
}
