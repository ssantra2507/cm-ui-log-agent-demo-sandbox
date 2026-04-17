import { Injectable } from '@angular/core';
import { ReporTrackReportParameter } from 'projects/cm-midas-api';
import { ExtendedFormlyFieldConfig } from 'src/cm-services/core/rules.service';

@Injectable({
  providedIn: 'root'
})
export class ParameterProcessorService {

  /**
   * Convert ReporTrackReportParameter[] to FormlyFieldConfig[]
   */
  processParameters(parameters: ReporTrackReportParameter[]): ExtendedFormlyFieldConfig[] {
    if (!parameters || parameters.length === 0) {
      return [];
    }

    return parameters
      .filter(p => p.ParameterType !== 'ParameterGroup')
      .map(param => this.buildFieldConfig(param));
  }

  private buildFieldConfig(param: ReporTrackReportParameter): ExtendedFormlyFieldConfig {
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
    return this.applyFieldType(baseConfig, param);
  }

  private applyFieldType(
    config: ExtendedFormlyFieldConfig,
    param: ReporTrackReportParameter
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
    // TODO: Once ReporTrackDataSourceFieldGet API is merged, pass the last entry of
    // param.DataSourceFields to the API to resolve LookupDictionary and map to DictionaryEnum
    if ((operator === 'InList' || operator === 'NotInList') && param.DataSourceFields?.length > 1) {
      return this.buildDictionaryField(config, param);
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
        placeholder: `Enter start value of ${param.DisplayName}`,
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: `${param.DisplayName} - Start`,
        type: 'text',
        placeholder: `Enter start value of ${param.DisplayName}`,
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
        placeholder: `Enter end value of ${param.DisplayName}`,
        required: param.Mandatory,
        disabled: !param.PromptForValues,
      },
      templateOptions: {
        label: `${param.DisplayName} - End`,
        type: 'text',
        placeholder: `Enter end value of ${param.DisplayName}`,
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
    param: ReporTrackReportParameter
  ): ExtendedFormlyFieldConfig {
    config.type = 'cm-formly-dictionary';
    config.wrappers = ['form-field'];

    // Remove "..." from display name (e.g. "Encounter... Patient Name" → "Encounter Patient Name")
    const label = param.DisplayName?.replace('...', ' ').replace(/\s+/g, ' ').trim();

    config.props = {
      ...config.props,
      label,
      required: true,
      dictionary: param.SpecialLookup,
      multiple: param.Operator === 'InList' || param.Operator === 'NotInList',
    };
    config.templateOptions = {
      ...config.templateOptions,
      label,
      required: true,
      dictionary: param.SpecialLookup,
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
      placeholder: `Enter ${param.DisplayName}`,
      label: param.DisplayName,
    };
    config.templateOptions = {
      ...config.templateOptions,
      type: 'text',
      placeholder: `Enter ${param.DisplayName}`,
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
