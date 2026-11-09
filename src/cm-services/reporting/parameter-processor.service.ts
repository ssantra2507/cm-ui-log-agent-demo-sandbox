import { Injectable, inject } from '@angular/core';
import { Observable, of, forkJoin } from 'rxjs';
import { map, catchError, shareReplay } from 'rxjs/operators';
import {
  ReporTrackReportParameter,
  ReporTrackService,
  UserReportDefnUserQuestions,
  CoreService,
  DictDisplayFields,
  DictFilter,
  DictSearchIndices,
} from 'projects/cm-midas-api';
import { ExtendedFormlyFieldConfig } from 'src/cm-services/core/rules.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { indicatorHasMonthRange } from 'src/cm-services/reporting/month-format';

@Injectable({
  providedIn: 'root',
})
export class ParameterProcessorService {
  private reportTrackService = inject(ReporTrackService);
  private coreService = inject(CoreService);

  private readonly dictionaryValueToKey = new Map<string, string>(
    Object.keys(DictionaryEnum).map((key) => [DictionaryEnum[key], key])
  );

  private readonly processedCache = new Map<string, Observable<ExtendedFormlyFieldConfig[]>>();

  private readonly cmValidators = new CMValidators();

  /**
   * Convert ReporTrackReportParameter[] to FormlyFieldConfig[].
   * For dictionary fields, calls the API to resolve the dictionary name.
   *
   * Results are cached per parameter shape: repeat callers (e.g. main screen + schedule
   * sidebar for the same report) share a single network round-trip. Each subscriber
   * receives a shallow clone with `hooks` stripped so consumers can safely attach their
   * own valueChanges hooks without colliding.
   */
  processParameters(parameters: ReporTrackReportParameter[]): Observable<ExtendedFormlyFieldConfig[]> {
    if (!parameters || parameters.length === 0) {
      return of([] as ExtendedFormlyFieldConfig[]);
    }

    const cacheKey = this.cacheKeyFor(parameters);
    let cached = this.processedCache.get(cacheKey);
    if (!cached) {
      cached = this.processParametersUncached(parameters).pipe(shareReplay({ bufferSize: 1, refCount: false }));
      this.processedCache.set(cacheKey, cached);
    }
    return cached.pipe(map((fields) => fields.map((f) => this.cloneFieldConfig(f))));
  }

  /**
   * Per-subscriber clone of a cached field config. Strips `hooks` (so each consumer can
   * attach its own valueChanges hooks) and deep-clones nested `fieldGroup` children.
   * The deep clone matters for `Between`/`NotBetween` date-range params, which render as a
   * fieldGroup of `_start`/`_end` fields: a shallow spread would share those child configs
   * (and the `formControl` Formly attaches to them) between the main screen and the schedule
   * sidebar, so opening the sidebar would steal the controls and wipe the entered dates.
   */
  private cloneFieldConfig(field: ExtendedFormlyFieldConfig): ExtendedFormlyFieldConfig {
    const clone: ExtendedFormlyFieldConfig = { ...field, hooks: undefined };
    if (field.fieldGroup) {
      clone.fieldGroup = field.fieldGroup.map((child) => this.cloneFieldConfig(child));
    }
    // Indicator month pair lives in data.rangeConfig — clone it for the same reason.
    if (field.data?.rangeConfig) {
      clone.data = {
        ...field.data,
        rangeConfig: this.cloneFieldConfig(field.data.rangeConfig as ExtendedFormlyFieldConfig),
      };
    }
    return clone;
  }

  private cacheKeyFor(parameters: ReporTrackReportParameter[]): string {
    return parameters
      .map(
        (p) =>
          `${p.OID ?? ''}|${p.Operator ?? ''}|${p.DataType ?? ''}|${p.ParameterType ?? ''}|${p.DisplayName ?? ''}|${p.PromptForValues ? 1 : 0}`
      )
      .join('~');
  }

  private processParametersUncached(parameters: ReporTrackReportParameter[]): Observable<ExtendedFormlyFieldConfig[]> {
    if (!parameters || parameters.length === 0) {
      return of([] as ExtendedFormlyFieldConfig[]);
    }

    const filtered = parameters.filter((p) => p.ParameterType !== 'ParameterGroup');

    // Identify dictionary params that need API resolution
    const dictionaryParams = filtered.filter((p) => this.isDictionaryParam(p));
    // Identify lookup params (EqualTo with single DataSourceField) that need LookupType resolution
    const lookupParams = filtered.filter((p) => this.isLookupCandidate(p));

    const needsApiCalls = dictionaryParams.length > 0 || lookupParams.length > 0;
    if (!needsApiCalls) {
      return of(filtered.map((param) => this.buildFieldConfig(param)));
    }

    // Build API calls for dictionary params
    const apiCalls: Record<string, Observable<{ dictionary: string; lookupType: string }>> = {};
    for (const param of dictionaryParams) {
      const lastField = param.DataSourceFields[param.DataSourceFields.length - 1];
      const paramKey = param.OID?.toString() || param.DisplayName;
      apiCalls[paramKey] = this.reportTrackService.reporTrackDataSourceFieldGet(lastField).pipe(
        map((result) => {
          const lookupDictionary = result?.LookupDictionary;
          const lt = result?.LookupType || '';
          if (lookupDictionary && lookupDictionary !== 'None') {
            return { dictionary: this.dictionaryValueToKey.get(lookupDictionary) || lookupDictionary, lookupType: lt };
          }
          return { dictionary: '', lookupType: lt };
        }),
        catchError(() => of({ dictionary: '', lookupType: '' }))
      );
    }

    // Build API calls for lookup type resolution (single-field EqualTo params)
    // Also resolve LookupDictionary - a Name field can have both LookupType AND LookupDictionary
    const lookupTypeCalls: Record<string, Observable<{ dictionary: string; lookupType: string }>> = {};
    for (const param of lookupParams) {
      const field = param.DataSourceFields[0];
      const paramKey = param.OID?.toString() || param.DisplayName;
      lookupTypeCalls[paramKey] = this.reportTrackService.reporTrackDataSourceFieldGet(field).pipe(
        map((result) => {
          const lookupDictionary = result?.LookupDictionary;
          const lt = result?.LookupType || '';
          if (lookupDictionary && lookupDictionary !== 'None') {
            return { dictionary: this.dictionaryValueToKey.get(lookupDictionary) || lookupDictionary, lookupType: lt };
          }
          return { dictionary: '', lookupType: lt };
        }),
        catchError(() => of({ dictionary: '', lookupType: '' }))
      );
    }

    return forkJoin({
      dictResults: Object.keys(apiCalls).length > 0 ? forkJoin(apiCalls) : of({}),
      lookupTypes: Object.keys(lookupTypeCalls).length > 0 ? forkJoin(lookupTypeCalls) : of({}),
    }).pipe(
      map(({ dictResults, lookupTypes }) => {
        return filtered.map((param) => {
          const paramKey = param.OID?.toString() || param.DisplayName;
          if (this.isDictionaryParam(param) && dictResults[paramKey]) {
            const { dictionary, lookupType: lt } = dictResults[paramKey];
            if (dictionary) {
              return this.buildFieldConfig(param, dictionary);
            }
            if (lt && this.isSupportedLookupType(lt)) {
              return this.buildFieldConfig(param, undefined, lt);
            }
          }
          // Single-field EqualTo params - check for dictionary FIRST, then lookup type
          if (this.isLookupCandidate(param) && lookupTypes[paramKey]) {
            const { dictionary, lookupType: lt } = lookupTypes[paramKey];
            if (dictionary) {
              return this.buildFieldConfig(param, dictionary);
            }
            if (lt) {
              return this.buildFieldConfig(param, undefined, lt);
            }
          }
          return this.buildFieldConfig(param);
        });
      })
    );
  }

  isDictionaryParam(param: ReporTrackReportParameter): boolean {
    return param.DataSourceFields?.length > 1;
  }

  isLookupCandidate(param: ReporTrackReportParameter): boolean {
    return param.Operator === 'EqualTo' && param.DataSourceFields?.length === 1 && param.PromptForValues;
  }

  private buildFieldConfig(
    param: ReporTrackReportParameter,
    resolvedDictionary?: string,
    lookupType?: string
  ): ExtendedFormlyFieldConfig {
    const displayName = param.DisplayName?.replace('...', ' ').replace(/\s+/g, ' ').trim();
    const isBetween = param.Operator === 'Between' || param.Operator === 'NotBetween';
    const label = displayName && param.Operator && !isBetween ? `${displayName} is ${param.Operator}` : displayName;

    const baseConfig: ExtendedFormlyFieldConfig = {
      key: param.OID?.toString() || param.DisplayName,
      className: 'col-12 mb-3 d-block',
      props: {
        label,
        required: false,
        description: param.PromptForValues ? '' : 'Value will be requested at runtime',
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label,
        required: false,
        description: param.PromptForValues ? '' : 'Value will be requested at runtime',
        disabled: !param.PromptForValues,
      },
    };

    // Determine field type based on operator and lookup configuration
    return this.applyFieldType(baseConfig, param, resolvedDictionary, lookupType);
  }

  private applyFieldType(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter,
    resolvedDictionary?: string,
    lookupType?: string
  ): ExtendedFormlyFieldConfig {
    const operator = param.Operator;
    const isDate = param.DataType === 'Date' || param.DataType === 'DateTime' || param.DataType === 'Moment';
    const isNumeric = param.DataType === 'Integer' || param.DataType === 'Numeric';

    // Indicator — Start/End month + facilities, as legacy ParameterAsk. Must be first: the Operator is 'Between'.
    if (this.isIndicatorParam(param)) {
      return this.buildIndicatorField(config, param);
    }

    // IsEntered/IsNotEntered - No input needed
    if (operator === 'IsEntered' || operator === 'IsNotEntered') {
      return this.buildNoInputField(config, param);
    }

    // Date Range (Between/NotBetween with Date/DateTime/Moment) - 2 date fields
    if ((operator === 'Between' || operator === 'NotBetween') && isDate) {
      return this.buildDateRangeField(config, param);
    }

    // Text Range (Between/NotBetween operators for non-date fields) - 2 text/number fields
    if (operator === 'Between' || operator === 'NotBetween') {
      return this.buildTextRangeField(config, param);
    }

    // Dictionary Lookup (resolved dictionary key — highest priority after range)
    // Handles: EqualTo, NotEqualTo, InList, NotInList with dictionary fields
    // Works for both multi-field (traversal) AND single-field (e.g. "Name is EqualTo") when dict is resolved
    // NOTE: InList/NotInList with dictionary fields should use dictionary lookup even if PredicateValues is empty
    if (resolvedDictionary) {
      return this.buildDictionaryField(config, param, resolvedDictionary);
    }

    // Entity Lookup (Patient/Encounter/SeekerProvider resolved from DataSourceField)
    // Handles: EqualTo (single), InList (multiple) for entity lookups
    if (lookupType && this.isSupportedLookupType(lookupType)) {
      return this.buildLookupField(config, param, lookupType);
    }

    // List Selection (InList/NotInList with PredicateValues dropdown options)
    if ((operator === 'InList' || operator === 'NotInList') && param.PredicateValues?.length > 0) {
      return this.buildSelectField(config, param);
    }

    // InList/NotInList for dates without dictionary - multiple date picker
    if ((operator === 'InList' || operator === 'NotInList') && isDate) {
      return this.buildMultiDateField(config, param);
    }

    // InList/NotInList for numbers without dictionary - multiple number input
    if ((operator === 'InList' || operator === 'NotInList') && isNumeric) {
      return this.buildMultiNumericField(config, param);
    }

    // Multi-text input (InList/NotInList with text/string type, no dictionary, no PredicateValues)
    if (this.isMultiTextParam(param)) {
      return this.buildMultiTextField(config, param);
    }

    // IsLike/IsNotLike - Always text input (pattern matching)
    if (operator === 'IsLike' || operator === 'IsNotLike') {
      return this.buildTextInputField(config, param, 'text');
    }

    // Date field (single date input for comparison operators: EqualTo, NotEqualTo, GreaterThan, etc.)
    if (isDate) {
      return this.buildDateField(config, param);
    }

    // Numeric field (single number input for comparison operators)
    if (isNumeric) {
      return this.buildNumericInputField(config, param);
    }

    // All other operators with String/TimeAsString - text input
    // EqualTo, NotEqualTo, GreaterThan, NotGreaterThan, LessThan, NotLessThan
    return this.buildTextInputField(config, param);
  }

  private buildDateField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    const isMoment = param.DataType === 'Moment';
    config.type = 'cm-formly-date';
    config.wrappers = ['form-field'];

    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      inGrid: false,
      fieldType: 'DateField',
      fieldWidth: '100%',
      field: null,
      model: null,
      isMoment,
    };

    config.props = {
      ...config.props,
      required: false,
    };
    config.templateOptions = {
      ...config.templateOptions,
      required: false,
    };
    config.className = isMoment ? 'col-12 mb-3 d-block' : 'col-12 mb-3 d-block date-required';
    return config;
  }

  private buildDateRangeField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    const paramKey = param.OID?.toString() || param.DisplayName;
    const displayName = config.props.label;
    const groupLabel = `${displayName} is ${param.Operator}`;
    const isMoment = param.DataType === 'Moment';
    const dateClassName = isMoment ? 'col-md-6' : 'col-md-6 date-required';

    const startDateField: ExtendedFormlyFieldConfig = {
      key: `${paramKey}_start`,
      type: 'cm-formly-date',
      wrappers: ['form-field'],
      className: dateClassName,
      data: {
        fieldID: `${paramKey}_start`,
        inGrid: false,
        fieldType: 'DateField',
        fieldWidth: '100%',
        field: null,
        model: null,
        isMoment,
      },
      props: {
        label: 'Start',
        required: false,
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: 'Start',
        required: false,
        disabled: !param.PromptForValues,
      },
    };

    const endDateField: ExtendedFormlyFieldConfig = {
      key: `${paramKey}_end`,
      type: 'cm-formly-date',
      wrappers: ['form-field'],
      className: dateClassName,
      data: {
        fieldID: `${paramKey}_end`,
        inGrid: false,
        fieldType: 'DateField',
        fieldWidth: '100%',
        field: null,
        model: null,
        isMoment,
      },
      props: {
        label: 'End',
        required: false,
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: 'End',
        required: false,
        disabled: !param.PromptForValues,
      },
    };

    const groupLabelField: ExtendedFormlyFieldConfig = {
      template: `<label class="form-label col-12 mb-0">${groupLabel}</label>`,
      className: 'col-12',
    };

    return {
      className: 'col-12 d-block',
      fieldGroup: [groupLabelField, startDateField, endDateField],
      fieldGroupClassName: 'row',
    };
  }

  private buildTextRangeField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    // Use unique keys for each text field at the top level
    const paramKey = param.OID?.toString() || param.DisplayName;
    const displayName = config.props.label;
    const groupLabel = `${displayName} is ${param.Operator}`;
    const validators = this.numericValidators(param);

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
        label: 'Start',
        type: 'text',
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: 'Start',
        type: 'text',
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
      validators,
      ...(validators && { validation: this.inlineNumberMessages() }),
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
        label: 'End',
        type: 'text',
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: 'End',
        type: 'text',
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
      validators,
      ...(validators && { validation: this.inlineNumberMessages() }),
    };

    const groupLabelField: ExtendedFormlyFieldConfig = {
      template: `<label class="form-label col-12 mb-0">${groupLabel}</label>`,
      className: 'col-12',
    };

    return {
      className: 'col-12 d-block',
      fieldGroup: [groupLabelField, startTextField, endTextField],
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

    const label = config.props.label;
    const dictionary = resolvedDictionary || param.SpecialLookup;
    const isMandatory = this.isMandatoryFacilityDictionary(param, resolvedDictionary);
    const hasCodeField = (param.DataSourceFields || []).some(
      f => f?.toUpperCase().endsWith('.CODE')
    );
    const displayFields = hasCodeField ? ['Code'] : ['Name'];

    config.className = isMandatory ? 'col-12 mb-3 d-block dict-required' : 'col-12 mb-3 d-block';

    config.props = {
      ...config.props,
      label,
      dictionary,
      required: false,
      mandatory: isMandatory,
      multiple: param.Operator === 'InList' || param.Operator === 'NotInList',
      displayFields,
    };
    config.templateOptions = {
      ...config.templateOptions,
      label,
      dictionary,
      required: false,
      mandatory: isMandatory,
      multiple: param.Operator === 'InList' || param.Operator === 'NotInList',
      displayFields,
    };

    return config;
  }

  private isMandatoryFacilityDictionary(param: ReporTrackReportParameter, resolvedDictionary?: string): boolean {
    if (resolvedDictionary === 'Facilities' || resolvedDictionary === 'Facility' || resolvedDictionary === DictionaryEnum.Facilities) {
      return true;
    }
    const facilityFields = param.DataSourceFields || [];
    return facilityFields.some(f => f?.toUpperCase() === 'CSQL.FACILITY.CODE');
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

    const options =
      param.PredicateValues?.map((pv) => ({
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

  isIndicatorParam(param: ReporTrackReportParameter): boolean {
    return param.ParameterType === 'Indicator';
  }

  /**
   * Indicator prompt — legacy Report Data Transfer: Start/End month (`data.rangeConfig`) plus a Facilities
   * multi-dictionary with an "All facilities" option, filtered like the design-time indicator criterion.
   */
  private buildIndicatorField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-dictionary';
    config.wrappers = ['form-field'];
    config.className = 'col-12 mb-3 d-block';

    const indicatorName =
      param.SmarTrackIndicator?.Name || (param.DisplayName ?? '').replace(/^Ind\.\s*-\s*/, '').trim();

    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      field: null,
      model: null,
      fieldType: 'IndicatorFacilities',
      rangeConfig: indicatorHasMonthRange(param.Operator)
        ? this.buildIndicatorMonthRangeField(config.key as string, param)
        : null,
      indicatorName,
    };

    const facilityProps = {
      label: 'Facilities',
      dictionary: 'Facilities',
      filter: 'FacilitiesForUser',
      filterParameter: 'R',
      required: false,
      mandatory: true,
      multiple: true,
      indicatorParam: true,
      disabled: !param.PromptForValues,
    };
    config.props = { ...config.props, ...facilityProps };
    config.templateOptions = { ...config.templateOptions, ...facilityProps };

    return config;
  }

  private buildIndicatorMonthRangeField(paramKey: string, param: ReporTrackReportParameter): ExtendedFormlyFieldConfig {
    const monthField = (suffix: 'start' | 'end', label: string): ExtendedFormlyFieldConfig => {
      const props = {
        label,
        required: false,
        disabled: !param.PromptForValues,
        dpConfig: { minMode: 'month', dateInputFormat: 'MM/YYYY' },
      };
      return {
        key: `${paramKey}_${suffix}`,
        type: 'cm-formly-date',
        wrappers: ['form-field'],
        className: 'col-md-6 date-required',
        data: {
          fieldID: `${paramKey}_${suffix}`,
          inGrid: false,
          fieldType: 'DateField',
          fieldWidth: '100%',
          field: null,
          model: null,
        },
        props,
        templateOptions: { ...props },
      };
    };

    return {
      className: 'col-12 d-block',
      fieldGroup: [monthField('start', 'Start month'), monthField('end', 'End month')],
      fieldGroupClassName: 'row',
    };
  }

  isMultiTextParam(param: ReporTrackReportParameter): boolean {
    return (
      (param.Operator === 'InList' || param.Operator === 'NotInList') &&
      param.DataSourceFields?.length > 1 &&
      !param.PredicateValues?.length
    );
  }

  private buildMultiTextField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.className = 'd-none';
    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      field: null,
      model: null,
      fieldType: 'MultiText',
    };
    return config;
  }

  private buildTextInputField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter,
    forceType?: 'text' | 'number'
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-text';
    config.wrappers = ['form-field'];

    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      inGrid: false,
      fieldType: 'TextSingle',
      fieldWidth: '100%',
      field: null,
      model: null,
    };

    const isMandatory = !!param.Mandatory;
    const inputType = forceType || (param.DataType === 'Integer' || param.DataType === 'Numeric' ? 'number' : 'text');
    config.className = isMandatory ? 'col-12 mb-3 d-block text-required' : 'col-12 mb-3 d-block';
    config.props = {
      ...config.props,
      type: inputType,
      mandatory: isMandatory,
    };
    config.templateOptions = {
      ...config.templateOptions,
      type: inputType,
      mandatory: isMandatory,
    };
    return config;
  }

  private buildNumericInputField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-text';
    config.wrappers = ['form-field'];

    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      inGrid: false,
      fieldType: 'Numeric',
      fieldWidth: '100%',
      field: null,
      model: null,
    };

    // Plain text + validator: a native number input accepts exponent notation ("e45") and
    // reports it as an empty value, so the bad entry would be silently dropped on Run.
    config.props = {
      ...config.props,
      type: 'text',
    };
    config.templateOptions = {
      ...config.templateOptions,
      type: 'text',
    };
    config.validators = this.numericValidators(param);
    config.validation = this.inlineNumberMessages();
    return config;
  }

  /** Integer params must be whole numbers; Numeric params accept decimals. */
  private numericValidators(param: ReporTrackReportParameter): ExtendedFormlyFieldConfig['validators'] {
    if (param.DataType === 'Integer') return { validation: [this.cmValidators.integer()] };
    if (param.DataType === 'Numeric') return { validation: [this.cmValidators.validNumber()] };
    return undefined;
  }

  /**
   * cm-formly-text already shows number errors inline (as on user fields, where the wrapper defers
   * real-time errors to it); blank the form-field wrapper's copy so the message isn't repeated.
   */
  private inlineNumberMessages(): ExtendedFormlyFieldConfig['validation'] {
    return { messages: { integer: () => '', invalidNumber: () => '' } };
  }

  private buildNoInputField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.className = 'd-none';
    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      field: null,
      model: null,
      fieldType: 'NoInput',
    };
    config.props = {
      ...config.props,
      disabled: true,
      description: `${
        param.Operator === 'IsEntered' ? 'Only records with values' : 'Only records without values'
      } will be included`,
    };
    config.templateOptions = {
      ...config.templateOptions,
      disabled: true,
      description: `${
        param.Operator === 'IsEntered' ? 'Only records with values' : 'Only records without values'
      } will be included`,
    };
    return config;
  }

  private buildMultiDateField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.className = 'd-none';
    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      field: null,
      model: null,
      fieldType: 'MultiDate',
    };
    return config;
  }

  private buildMultiNumericField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.className = 'd-none';
    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      field: null,
      model: null,
      fieldType: 'MultiNumeric',
    };
    config.validators = this.numericValidators(param);
    return config;
  }

  private isSupportedLookupType(lookupType: string): boolean {
    return lookupType === 'Patient' || lookupType === 'Encounter' || lookupType === 'SeekerProvider';
  }

  private buildLookupField(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter,
    lookupType: string
  ): ExtendedFormlyFieldConfig {
    config.className = 'd-none';
    config.data = {
      fieldID: param.OID?.toString() || param.DisplayName || '',
      field: null,
      model: null,
      fieldType: 'LookupField',
      lookupType,
    };
    config.props = {
      ...config.props,
      label: config.props.label,
      lookupType,
    };
    config.templateOptions = {
      ...config.templateOptions,
      label: config.templateOptions.label,
      lookupType,
    };
    return config;
  }

  processQuestions(questions: UserReportDefnUserQuestions[]): Observable<ExtendedFormlyFieldConfig[]> {
    if (!questions || questions.length === 0) {
      return of([] as ExtendedFormlyFieldConfig[]);
    }

    // Identify dictionary params that need API resolution
    const dictionaryParams = questions.filter((p) => this.isDictionaryQuestion(p));
    if (dictionaryParams.length === 0) {
      return of(questions.map((param) => this.buildUserReportFieldConfig(param)));
    }

    // Build API calls for each dictionary param in parallel
    const apiCalls: Record<string, Observable<string>> = {};
    for (const param of dictionaryParams) {
      const parts: string[] = param.DataType.split('\\');
      const paramKey = param.Prompt.replace(' ', '');
      let dict: string;
      if (parts.length === 1) {
        if (parts[0] === 'CRED') {
          // CRED is a special case: the legacy VB code hardcodes this to "Credentialing" rather than using the LookupDictionary from the DataSourceField.
          dict = 'Credentialing';
        } else if (parts[0] === 'ENC') {
          dict = 'Encounter';
        } else if (parts[0] === 'PAT') {
          dict = 'Patient';
        } else {
          dict = '';
        }
        apiCalls[paramKey] = of(dict);
      } else if (parts[0] === 'MDICT' || parts[0] === 'DICT') {
        const dictNumber = Number(parts[1]);
        const fmNum = dictNumber < 999 ? dictNumber + 100 : dictNumber;
        //If CType(sDictNum, Integer) = 501 Then base.Mandatory = True
        apiCalls[paramKey] = this.coreService.getFilemanDictionaryEnum(fmNum).pipe(
          map((result) => {
            return this.dictionaryValueToKey.get(result);
          }),
          catchError(() => of(''))
        );
      }
    }

    return forkJoin(apiCalls).pipe(
      map((resolvedDictionaries) => {
        return questions.map((param) => {
          const paramKey = param.Prompt.replace(' ', '');
          if (this.isDictionaryQuestion(param) && resolvedDictionaries[paramKey]) {
            return this.buildUserReportFieldConfig(param, resolvedDictionaries[paramKey]);
          }
          return this.buildUserReportFieldConfig(param);
        });
      })
    );
  }

  private buildUserReportFieldConfig(
    param: UserReportDefnUserQuestions,
    resolvedDictionary?: string
  ): ExtendedFormlyFieldConfig {
    const label = param.Prompt;
    const labelId = label.replace('...', ' ');

    const baseConfig: ExtendedFormlyFieldConfig = {
      key: labelId,
      className: 'col-12 mb-3 d-block',
      props: {
        label,
        required: false,
        description: '',
        disabled: false,
      },
      templateOptions: {
        label,
        required: false,
        description: '',
        disabled: false,
      },
    };

    return this.applyUserReportFieldType(baseConfig, param, resolvedDictionary);
  }

  /**
   * A "dictionary question" is one that renders as a dictionary picker (single or multi
   * select). Per legacy UserRptProcessing.vb:2236-2318:
   *   - MDICT\<n> / DICT\<n> — resolve to a Fileman dictionary
   *   - CRED — Providers dictionary
   *   - ENC — Encounter dictionary
   *   - PAT — Patient dictionary
   * PromptType.OID 3 (grid) picks the multi-select variant for CRED/ENC/PAT; MDICT is
   * always multi; DICT is always single.
   */
  isDictionaryQuestion(param: UserReportDefnUserQuestions): boolean {
    const dataType = param.DataType || '';
    return (
      dataType.indexOf('MDICT\\') > -1 ||
      dataType.indexOf('DICT\\') > -1 ||
      dataType === 'CRED' ||
      dataType === 'ENC' ||
      dataType === 'PAT'
    );
  }

  isMultiDictionaryQuestion(param: UserReportDefnUserQuestions): boolean {
    const dataType = param.DataType || '';
    if (dataType.indexOf('MDICT\\') > -1) return true;
    // CRED/ENC/PAT default to multi (grid) when PromptType is 3, per legacy VB.
    if (dataType === 'CRED' || dataType === 'ENC' || dataType === 'PAT') {
      return param.PromptType?.OID === 3;
    }
    return false;
  }

  private applyUserReportFieldType(
    config: ExtendedFormlyFieldConfig,
    param: UserReportDefnUserQuestions,
    resolvedDictionary?: string
  ): ExtendedFormlyFieldConfig {
    const dataType = param.DataType || '';
    const promptTypeOID = param.PromptType?.OID;

    if (dataType === 'DATE') {
      return this.buildQuestionDateField(config, param);
    }

    if (this.isDictionaryQuestion(param)) {
      return this.buildUserReportDictionaryField(config, param, resolvedDictionary);
    }

    if (dataType === 'UP') {
      return this.buildQuestionTextField(config, param);
    }

    if (promptTypeOID === 2) {
      return this.buildQuestionLiteralField(config, param);
    }

    if (promptTypeOID === 1) {
      return this.buildQuestionYesNoField(config, param);
    }

    return this.buildQuestionTextField(config, param);
  }

  private buildUserReportDictionaryField(
    config: ExtendedFormlyFieldConfig,
    param: UserReportDefnUserQuestions,
    resolvedDictionary?: string
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-dictionary';
    config.wrappers = ['form-field'];
    config.className = 'col-12 mb-3 d-block';

    const label = config.props.label;
    const dictionary = resolvedDictionary;
    const multiple = this.isMultiDictionaryQuestion(param);

    config.props = {
      ...config.props,
      label,
      dictionary,
      multiple,
    };
    config.templateOptions = {
      ...config.templateOptions,
      label,
      dictionary,
      multiple,
    };

    // Special case for CRED (Providers) dictionary: add ProviderLookupBoth filter and requestDisplayFields
    if (param.DataType === 'CRED') {
      const providerLookup = {
        filter: DictFilter.ProviderLookupBoth,
        filterParameter: '^~~^N',
        requestDisplayFields: DictDisplayFields.ProviderLookup,
        searchIndices: DictSearchIndices.Name,
      };
      config.props = { ...config.props, ...providerLookup };
      config.templateOptions = { ...config.templateOptions, ...providerLookup };
    }
    return config;
  }

  private buildQuestionDateField(
    config: ExtendedFormlyFieldConfig,
    param: UserReportDefnUserQuestions
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-date';
    config.wrappers = ['form-field'];
    config.className = 'col-12 mb-3 d-block date-required';
    config.data = {
      fieldID: param.Prompt || '',
      inGrid: false,
      fieldType: 'DateField',
      fieldWidth: '100%',
      field: null,
      model: null,
    };
    return config;
  }

  private buildQuestionYesNoField(
    config: ExtendedFormlyFieldConfig,
    param: UserReportDefnUserQuestions
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-select';
    config.wrappers = ['form-field'];
    config.data = {
      fieldID: param.Prompt || '',
      inGrid: false,
      fieldType: 'SelectSingleFromList',
      fieldWidth: 'auto',
      field: null,
      model: null,
    };
    const options = [
      { label: 'Yes', value: 'Yes' },
      { label: 'No', value: 'No' },
    ];
    config.props = { ...config.props, multiple: false, options };
    config.templateOptions = { ...config.templateOptions, multiple: false, options };
    return config;
  }

  private buildQuestionLiteralField(
    config: ExtendedFormlyFieldConfig,
    param: UserReportDefnUserQuestions
  ): ExtendedFormlyFieldConfig {
    config.className = 'd-none';
    config.data = {
      fieldID: param.Prompt || '',
      field: null,
      model: null,
      fieldType: 'NoInput',
    };
    config.props = { ...config.props, disabled: true, required: false };
    config.templateOptions = { ...config.templateOptions, disabled: true, required: false };
    return config;
  }

  private buildQuestionTextField(
    config: ExtendedFormlyFieldConfig,
    param: UserReportDefnUserQuestions
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-text';
    config.wrappers = ['form-field'];
    config.data = {
      fieldID: param.Prompt || '',
      inGrid: false,
      fieldType: 'TextSingle',
      fieldWidth: '100%',
      field: null,
      model: null,
    };
    config.props = { ...config.props, type: 'text' };
    config.templateOptions = { ...config.templateOptions, type: 'text' };
    return config;
  }
}
