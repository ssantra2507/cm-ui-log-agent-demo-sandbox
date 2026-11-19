import { Injectable, signal } from '@angular/core';
import { AbstractControl, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import _remove from 'lodash/remove';
import {
  CoreService as ApiCoreService,
  Dictionary,
  DictItem,
  DictProperty,
  DictTerm,
  EncounterSecurityMessage,
  EpisodeLUParameters,
  EpisodeLUResults,
  FunctionType,
  MidasFunctions,
  UserFormField,
  UserFormFieldData,
  UserFormForm,
  UserFormGetParams,
  SecureCommentInfo,
  CommentTemplateFunction,
  ReporTrackDocumentListItem,
} from 'projects/cm-midas-api';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { FunctionDefn } from 'projects/cm-midas-api/model/functionDefn';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { UserFieldsModel } from 'src/cm-model/user-fields';
/** The part of a FormGroup the ExtScreenData builders read from - lets hidden-tab controls be resolved alongside theForm's */
type FormLookup = Pick<UntypedFormGroup, 'get'>;

/** Injectable declarator */
@Injectable({
  providedIn: 'root',
})
/** Core Service declarator */
export class CoreService {
  // Set common codes
  public setCommonCodes(functionCode: MidasFunctions, episodeOID: number, patientOID: number, encounterOID: number) {
    this.functionCode = functionCode;
    this.episodeOID = episodeOID;
    this.patientOID = patientOID;
    this.encounterOID = encounterOID;
  }
  // Get common codes
  public getCommonCodes() {
    return {
      functionCode: this.functionCode,
      episodeOID: this.episodeOID,
      patientOID: this.patientOID,
      encounterOID: this.encounterOID,
    };
  }

  /** The model on user fields */
  private theModel: UserFieldsModel;
  private functionCode: MidasFunctions;
  private episodeOID: number;
  private patientOID: number;
  private encounterOID: number;
  private static parametersCache = new Map<string, string>();

  /** Constructor for current instance */
  constructor(private apiCoreService: ApiCoreService) {}

  /** Get Site Parameter Value
   * @param name is the site parameter name
   * @returns site parameter value
   */
  public getSiteParameter(name: string) {
    if (CoreService.parametersCache.has(name)) {
      return of(CoreService.parametersCache.get(name));
    } else {
      return this.apiCoreService?.getSiteParameter(name).pipe(
        tap((param) => {
          CoreService.parametersCache.set(name, param);
        })
      );
    }
  }

  public countOfDocument = signal<boolean>(null);

  public listOfDocument = signal<boolean>(null);

  public fileDirty = new BehaviorSubject<Boolean>(false);

  public focusFunctionCode = new BehaviorSubject<string>(null);

  /** Delete Uploaded File
   * @param itemOID File ID
   * @returns Delete result
   */
  public documentListDelete(itemOID: number) {
    return this.apiCoreService.documentListDelete(itemOID);
  }

  /** Save Document List
   * @param itemOID File ID
   * @returns Save result
   */
  public documentCMDocListSet(item: ReporTrackDocumentListItem) {
    return this.apiCoreService.documentCMDocListSet(item);
  }
  public closePill = new BehaviorSubject<boolean>(null);

  /** loadPayerRequirement retrieves payer requirements.
   * @param patientOID is the database OID for the patient
   * @param payerOID is the database OID for the payer
   * @returns get output
   */
  public loadPayerRequirement(patientOID: number, payerOID: number) {
    return this.apiCoreService.getPayerRequirements(patientOID, payerOID);
  }

  /** "/v1/core/extendedscreen/get/:ExtScreenID":
   * @param extendedScreenID Extended Screen ID
   * @returns Extended Screen App variables
   */
  public extendedScreenAppVarsGet(extendedScreenID: string) {
    return this.apiCoreService.getExtendedScreenAppVars(extendedScreenID);
  }

  /** "/v1/core/extendedscreen/get/:ExtScreenID":
   * @param extendedScreenID Extended Screen ID
   * @returns Extended Screen App data
   */
  public extendedScreenGet(extendedScreenID: string) {
    return this.apiCoreService.getExtendedScreen(extendedScreenID);
  }

  /** POST "/v1/core/extendedscreen/set/:ExtScreenID":
   * @param extData Extended Screen Data
   * @returns Save result
   */
  public saveExtendedScreen(extData: UserFormForm) {
    return this.apiCoreService.saveExtendedScreen(extData);
  }

  /** initial rest call for user form init to get back the work id
   * @param params User Form Params
   * @returns User Form initialization result
   */
  public requestUserFormInit(params: UserFormGetParams): Observable<UserFormForm> {
    return this.apiCoreService.initUserForm(params);
  }

  /** 2nd call to define user forms once we get back work id */
  public requestUserFormGet(params: UserFormGetParams): Observable<UserFormForm> {
    return this.apiCoreService.getUserForm(params);
  }

  /** Method will look up the JSON being returned from the lookupepisoderesults call.
   *  This will be used to determine which form to open.
   *  Method requires Patient ID, Encounter ID, Function Code, Session ID, User ID, Focus ID
   * @param functionCode is the Function Code
   * @param encounterOID is the Encounter OID
   * @param patientOID is the Patient OID
   * @param focusOID is the Focus OID
   * @param userOID user OID
   * @return HTTP post object
   */
  public getEpisodes(
    functionCode: MidasFunctions,
    encounterOID: number,
    patientOID: number,
    userOID: number,
    focusOID: number,
    searchByQMNumber: boolean,
    addlParams?: EpisodeLUParameters
  ): Observable<EpisodeLUResults> {
    let tPayload = {
      FunctionCode: functionCode,
      EncounterOID: encounterOID,
      PatientOID: patientOID,
      InquiryMode: false,
      UserOID: userOID,
      FocusOID: focusOID,
    };

    if (addlParams) {
      tPayload = { ...tPayload, ...addlParams };
    }

    return this.apiCoreService.episodeLookup(tPayload, searchByQMNumber);
  }

  /** Method will look to determine if a given episode exists for a provided focus form
   * @param pFocusOID - string - The OID for the Focus Form Definition
   * @param pEpisodeOID - number - The instance ID for this particular Focus Form instance
   * @return Result of episode check
   */
  public doesFocusEpisodeExist(focusOID: number, episodeOID: number) {
    return this.apiCoreService.isFocusEpisodeExists(focusOID, episodeOID);
  }

  /** Method will look to determine if a given OID exists for a provided dictionary
   * @param dictionary - Dictionary - The dictionary the user is accessing
   * @param entryOID - number - The entry ID for the dictionary.
   * @return Result of dictionary check
   */

  public doesDictionaryOIDExist(dictionary: Dictionary, entryOID: number) {
    return this.apiCoreService.dictionaryExists(dictionary, entryOID);
  }

  /**
   * Function will check to see if user has security to access patient in question
   * @param functionCode - string - Function Code to access
   * @param patientOID - number - OID for patient
   * @returns Result of security check as Observable(string)
   */
  public userHasSecurityForPatient(functionCode: MidasFunctions, patientOID: number): Observable<string> {
    return this.apiCoreService.userHasSecurityForPatient(patientOID, functionCode);
  }

  /**
   * Function will check to see if user has security to access patient in question
   * @param functionCode - string - Function Code to access
   * @param encounterOID - number - OID for encounter
   * @param moduleType - string - This is optional parameter but for Encounter Security from Worklist this value will be sent as '1'
   * and Cache will check this value and assign security accordingly
   * @returns Result of security check as Observable(EncounterSecurityMessage)
   */

  public userHasSecurityForEncounter(
    functionCode: MidasFunctions,
    encounterOID: number,
    moduleType: string = ''
  ): Observable<EncounterSecurityMessage> {
    return this.apiCoreService.userHasSecurityForEncounter(encounterOID, functionCode, moduleType);
  }

  /**
   * Function will check to see if user has security to access patient in question
   * @param functionType - Function Type ("Entry" | "Inquiry" | "Reporting")
   * @param facilityId - Facility ID
   * @returns Result of security check as Observable(boolean)
   */

  public userHasSecurityForFacility(functionType: FunctionType, facilityId: number): Observable<boolean> {
    return this.apiCoreService.userHasSecurityForFacility(functionType, facilityId);
  }

  /**
   * Flattens array
   * @param data array
   * @param newArray array
   * @returns flattened array
   */
  private flattenArray(data: UserFormField[], newArray: UserFormField[] = []): UserFormField[] {
    const nestedArray: UserFormField[] = [];
    for (let userField of data) {
      newArray = [userField, ...newArray];
      if (userField.Fields?.length > 0) {
        nestedArray.push(...userField.Fields);
      }
    }
    if (nestedArray?.length > 0) {
      return this.flattenArray(nestedArray, newArray);
    } else {
      return newArray;
    }
  }

  /** buildExtScreenData - A function that maps User Fields values to ExtScreenData so they can be sent back to cache and saved
   * @param theForm The form
   * @param theModel The model
   * @param extScreenData User From data
   * @param detachedControls controls of fields inside a hidden tab. Formly unregisters them from theForm on hide,
   * but they still hold the live value and must be saved (legacy saves invisible fields' values too).
   * @returns Extended Screen Data
   */
  public buildExtScreenData(
    theForm: UntypedFormGroup,
    theModel: UserFieldsModel,
    extScreenData: UserFormForm,
    detachedControls?: Map<string, AbstractControl>
  ): UserFormForm {
    this.theModel = theModel;

    try {
      if (extScreenData?.RootField?.Fields) {
        const data = extScreenData.Data ?? [];
        const fieldTypes = this.flattenArray(extScreenData.RootField.Fields);

        // Update new form value to match model to send back to cache.
        this.buildData(Object.keys(theForm.controls), data, theForm, fieldTypes, theModel);
        this.buildDetachedData(detachedControls, data, theForm, fieldTypes, theModel);

        extScreenData.Data = data;
      }
    } finally {
      // Only the synchronous build helpers above read `this.theModel`. Holding it afterwards kept the last User
      // Fields model on this root service, and ngx-formly turns model properties (e.g. `isRequired`) into
      // getter/setters whose closures reference that form's field configs, FormControls and, through their
      // EventEmitters' DestroyRef, the whole destroyed User Fields view and DOM (AB#1804700).
      this.theModel = null;
    }

    return extScreenData;
  }

  /**
   * Builds data for the fields of a hidden tab. Runs as its own pass, one field at a time, so a field that cannot be
   * serialized is logged and skipped instead of aborting the whole save (that field then keeps its loaded value).
   * @param detachedControls controls unregistered from theForm, keyed by FieldID
   * @param data data to build
   * @param theForm the form
   * @param fieldTypes fieldtypes
   * @param theModel Model for the form
   */
  private buildDetachedData(
    detachedControls: Map<string, AbstractControl> | undefined,
    data: UserFormFieldData[],
    theForm: UntypedFormGroup,
    fieldTypes: UserFormField[],
    theModel: UserFieldsModel
  ): void {
    if (!detachedControls?.size) {
      return;
    }
    const formLookup: FormLookup = {
      get: (path: string) => theForm.get(path) ?? detachedControls.get(path) ?? null,
    };
    detachedControls.forEach((_control, fieldID) => {
      if (!fieldTypes.some((field) => field.FieldID === fieldID)) {
        return;
      }
      try {
        const theField = data.find((field) => field.FieldID === fieldID);
        this.buildField(theField, data, fieldID, formLookup, fieldTypes, 0, null, false, theModel);
      } catch (error) {
        console.error('[buildExtScreenData] Could not save hidden-tab field', fieldID, error);
      }
    });
  }

  /**
   * Builds data
   * @param fields fields to iterate through
   * @param data data to build
   * @param theForm the form
   * @param fieldTypes fieldtypes
   * @param theModel Model for the form
   */
  private buildData(
    fields: string[],
    data: UserFormFieldData[],
    theForm: UntypedFormGroup,
    fieldTypes: UserFormField[],
    theModel: UserFieldsModel
  ): void {
    fields.forEach((fieldID) => {
      const theField = data.find((field) => field.FieldID === fieldID);
      this.buildField(theField, data, fieldID, theForm, fieldTypes, 0, null, false, theModel);
    });

    this.theModel?.isVisible.forEach((isVisible, fieldID) => {
      //exclude the fields which are memberof Grid , as the buildInvsiblefield for them has been called in buildGridData
      if (!isVisible && (!fields || fields.indexOf(fieldID) < 0) && !this.isMemberOfGrid(fieldTypes, fieldID)) {
        const theField = data.find((field) => field.FieldID === fieldID);
        this.buildInvisibleField(theField, data, fieldTypes, theModel, fieldID);
      }
    });
  }

  /**
   * check if the field is memer of grid
   * @param fieldTypes - isMemberOfGrid
   * @param fieldID - fieldId to check
   * @returns - true if field is member of Grid
   */
  private isMemberOfGrid(fieldTypes: UserFormField[], fieldID: string): boolean {
    const originalField = fieldTypes.find((field) => field.FieldID === fieldID);
    return (
      originalField?.MemberOf &&
      fieldTypes.find((field) => field.FieldID === originalField?.MemberOf)?.Type === BaseFieldTypes.Grid
    );
  }

  /**
   * Builds grid data
   * @param array of fields to iterate through
   * @param data data to build
   * @param theForm the form
   * @param fieldTypes fieldtypes
   * @param parentID the parent element ID
   * @param theModel theModel object
   */
  private buildGridData(
    array: unknown[],
    data: UserFormFieldData[],
    theForm: FormLookup,
    fieldTypes: UserFormField[],
    parentID: string,
    theModel: UserFieldsModel = null
  ): void {
    if (array !== undefined && array?.length > 0) {
      if (array[0] !== undefined) {
        const fields = Object.keys(array[0]);
        fields.forEach((fieldID) => {
          _remove(data, (field) => {
            return field.FieldID === fieldID;
          });
        });

        const gridRowCount = Math.max(array.length - 1, 1);
        for (let i = 0; i < gridRowCount; i++) {
          // Formly removes a grid's row controls when a parent tab is hidden, while the model keeps the rows
          // (resetOnHide is off) - such rows can only be built from the model
          const rowControlMissing = !(theForm?.get(parentID) as UntypedFormArray)?.controls?.[i];
          // const fields = Object.keys(array[i]);
          fields.forEach((fieldID) => {
            const theField = data.find((field) => field.FieldID === fieldID && field.RowID === i);
            //in case the grid is invisible or column inside the grid is invisble
            if (
              rowControlMissing ||
              (theModel.isVisible?.has(parentID) && !theModel.isVisible?.get(parentID)) ||
              (theModel.isVisible?.has(fieldID) && !theModel.isVisible?.get(fieldID))
            ) {
              this.buildInvisibleField(theField, data, fieldTypes, theModel, fieldID, i, parentID);
            } else {
              this.buildField(theField, data, fieldID, theForm, fieldTypes, i, parentID, false, theModel);
            }
          });
        }
      }
    }
  }

  /**
   * Builds multi select data
   * @param array of fields to iterate through
   * @param data data to build
   * @param theForm the form
   * @param fieldTypes fieldtypes
   */
  private buildMultiSelectData(
    array: unknown[],
    data: UserFormFieldData[],
    theForm: FormLookup,
    fieldTypes: UserFormField[],
    fieldID: string
  ): void {
    _remove(data, (field) => {
      return field.FieldID === fieldID;
    });
    for (let i = 0; i < array?.length; i++) {
      const theField = data.find((field) => field.FieldID === fieldID && field.RowID === i);
      this.buildField(theField, data, fieldID, theForm, fieldTypes, i, null, true);
    }
  }

  /**
   * Builds text multiple data - creates separate rows for each value
   * @param array of field values to iterate through
   * @param data data to build
   * @param fieldTypes fieldtypes
   * @param fieldID the field ID
   */
  private buildTextMultipleData(
    array: unknown[],
    data: UserFormFieldData[],
    fieldTypes: UserFormField[],
    fieldID: string
  ): void {
    // Remove all existing entries for this field
    _remove(data, (field) => {
      return field.FieldID === fieldID;
    });

    // Extract string values from array
    const values = array
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }
        if (typeof item === 'object' && item !== null) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const obj = item as any;
          // Try common field names: value, then any other string property
          if (obj.value !== undefined && typeof obj.value === 'string') {
            return obj.value as string;
          }
          // Find first string property
          for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
              const val = obj[key];
              if (typeof val === 'string') {
                return val;
              }
            }
          }
        }
        return null;
      })
      .filter((val) => val && val.trim().length > 0);

    // Create a separate entry for each value with incrementing RowID
    values.forEach((value, index) => {
      const newItem = {
        DisplayValue: value,
        LogicalValue: '',
        FieldID: fieldID,
        ParentRowID: 0,
        RowID: index,
        OID: 0,
        ApplicationVariableOID: 0,
      };
      data.push(newItem);
    });
  }

  /**
   * Builds field
   * @param theField theField
   * @param data the Data
   * @param fieldID the FieldID
   * @param theForm the Form
   * @param fieldTypes the fieldTypes
   */
  private buildField(
    theField: UserFormFieldData,
    data: UserFormFieldData[],
    fieldID: string,
    theForm,
    fieldTypes: UserFormField[],
    row = 0,
    parentID: string = null,
    fromMultiSelect = false,
    theModel: UserFieldsModel = null
  ): void {
    let baseForm;
    if (parentID) {
      baseForm = theForm.get(parentID)?.controls[row]?.get(fieldID);
    } else {
      baseForm = theForm.get(fieldID);
    }
    // theForm/theModel can be mid-rebuild (e.g. re-entering a pill) so the control described
    // by theModel/fieldTypes may not exist yet in theForm - nothing to build in that case.
    if (!baseForm) {
      return;
    }
    if (theField) {
      const originalField = fieldTypes.find((field) => field.FieldID === theField.FieldID);
      if (baseForm.value && (baseForm.value === 'null#null' || baseForm.value === undefined)) {
        return;
      }
      switch (originalField.Type) {
        case BaseFieldTypes.SelectSingleFromList:
          if (baseForm.value) {
            theField.DisplayValue = baseForm.value?.label;
            if (baseForm.value.value) {
              theField.LogicalValue = baseForm.value.value?.toString();
              theField.OID = Number(baseForm.value?.value);
            }
            theField.ApplicationVariableOID = 0;
          } else {
            _remove(data, (field) => {
              return field.FieldID === fieldID;
            });
          }
          break;
        case BaseFieldTypes.SelectSingleFromLookup:
          if (baseForm?.value?.value) {
            theField.DisplayValue = baseForm.value?.label;
            theField.LogicalValue = baseForm.value.value?.toString();
            theField.ApplicationVariableOID = 0;
            theField.OID = Number(baseForm.value?.value);
          } else if (baseForm?.value) {
            const baseFormValue: DictTerm = baseForm.value;
            theField.DisplayValue = baseFormValue?.Name;
            theField.LogicalValue = baseFormValue?.OID?.toString();
            theField.OID = baseFormValue?.OID;
            theField.ApplicationVariableOID = 0;
          } else {
            _remove(data, (field) => {
              return field.FieldID === fieldID;
            });
          }
          break;
        case BaseFieldTypes.Categorical:
          /// Bug 982860 (2/24/2025, TLB) 'theModel.categoricalFields' has the wrong data within.
          ///   Updating 'theField' data results in setting incorrect data in openItem.
          ///   Testing multiple scenarios found 'theField' data is already accurate for Categorical Fields
          ///   Removing un-necessary code and updating the similar logic in below 'else' statement.
          break;
        case BaseFieldTypes.SelectMultipleFromLookup:
          if (!fromMultiSelect) {
            this.buildMultiSelectData(baseForm.value, data, theForm, fieldTypes, fieldID);
          } else {
            if (baseForm.value[row]) {
              theField.DisplayValue = baseForm.value[row]?.label;
              if (baseForm.value[row].value) {
                theField.LogicalValue = baseForm.value[row]?.value?.toString();
                theField.OID = Number(baseForm.value[row]?.value);
              }
              theField.ApplicationVariableOID = 0;
            }
          }
          break;
        case BaseFieldTypes.Grid:
          this.buildGridData(theModel[fieldID], data, theForm, fieldTypes, fieldID, theModel);
          break;
        case BaseFieldTypes.RadioGroup:
          if (baseForm?.value) {
            const selectedOption = originalField.Fields.find((field) => field.RadioButtonValue === baseForm.value);
            theField.DisplayValue = selectedOption?.RadioButtonValue;
            theField.LogicalValue = baseForm.value;
          } else {
            theField.DisplayValue = '';
            theField.LogicalValue = '';
          }
          theField.ApplicationVariableOID = 0;
          break;
        case BaseFieldTypes.YesNo:
        case BaseFieldTypes.YesNoUnknownBlank:
        case BaseFieldTypes.YesNoUnknown:
        case BaseFieldTypes.YesNoBlank:
        case BaseFieldTypes.YesNoNABlank:
          theField.DisplayValue = baseForm.value;
          break;
        case BaseFieldTypes.CheckBox: {
          let checkValue = baseForm.value;
          if (checkValue === null || checkValue === undefined) {
            checkValue = false;
          }
          theField.DisplayValue = checkValue.toString().charAt(0).toUpperCase() + checkValue.toString().slice(1);
          theField.LogicalValue = '';
          theField.ParentRowID = 0;
          theField.RowID = 0;
          theField.OID = 0;
          theField.ApplicationVariableOID = 0;
          break;
        }
        case BaseFieldTypes.TextMultiple:
          // Create separate rows for each value (similar to SelectMultipleFromLookup)
          if (Array.isArray(baseForm.value)) {
            this.buildTextMultipleData(baseForm.value, data, fieldTypes, fieldID);
          } else {
            theField.DisplayValue = baseForm.value || '';
            theField.LogicalValue = '';
            theField.ParentRowID = 0;
            theField.RowID = 0;
            theField.OID = 0;
            theField.ApplicationVariableOID = 0;
          }
          break;
        default:
          theField.DisplayValue = baseForm.value;
          // theField.LogicalValue = baseForm.value;
          theField.ParentRowID = 0;
          theField.RowID = 0;
          theField.OID = 0;
          theField.ApplicationVariableOID = 0;
          break;
      }
    } else {
      const originalField = fieldTypes.find((field) => field.FieldID === fieldID);
      let newDisplayValue;
      let newLogicalValue;
      if (originalField) {
        switch (originalField.Type) {
          case BaseFieldTypes.Grid:
            this.buildGridData(theModel[fieldID], data, theForm, fieldTypes, fieldID, theModel);
            break;
          case BaseFieldTypes.SelectMultipleFromLookup:
            if (!fromMultiSelect) {
              this.buildMultiSelectData(baseForm.value, data, theForm, fieldTypes, fieldID);
            } else {
              if (baseForm?.value[row]) {
                const baseFormValue: DictTerm = baseForm?.controls
                  ? baseForm.controls[row]?.get(fieldID)?.value
                  : baseForm?.value[row];
                if (baseFormValue) {
                  newDisplayValue = baseFormValue.Name;
                  newLogicalValue = baseFormValue.OID;
                }
              }
            }
            break;
          case BaseFieldTypes.SelectSingleFromList:
            if (baseForm?.value) {
              newDisplayValue = baseForm.value?.label;
              if (baseForm.value.value) {
                newLogicalValue = baseForm.value?.value?.toString();
              }
            }
            break;
          case BaseFieldTypes.SelectSingleFromLookup:
            if (baseForm?.value) {
              const baseFormValue: DictTerm = baseForm.value;
              newDisplayValue = baseFormValue?.Name;
              newLogicalValue = baseFormValue?.OID?.toString();
            }
            if (baseForm?.value?.value) {
              newDisplayValue = baseForm.value?.label;
              newLogicalValue = baseForm.value.value?.toString();
            }

            break;
          case BaseFieldTypes.Categorical:
            /// Bug 982860 (2/24/2025, TLB) 'theModel.categoricalFields' has the wrong data within.
            ///   (See notes in above 'if' statement)
            ///   Testing multiple scenarios found the case statement is not executed for Categorical Fields (removing)
            break;
          case BaseFieldTypes.RadioGroup:
            if (baseForm.value || baseForm.value === 0) {
              const selectedOption = originalField.Fields.find((field) => field.RadioButtonValue === baseForm.value);
              newDisplayValue = originalField?.Fields[baseForm?.value]
                ? selectedOption?.RadioButtonValue || baseForm?.value?.toString()
                : baseForm.value.toString();
              newLogicalValue = baseForm?.value?.toString();
            }
            break;
          case BaseFieldTypes.YesNo:
          case BaseFieldTypes.YesNoUnknownBlank:
          case BaseFieldTypes.YesNoUnknown:
          case BaseFieldTypes.YesNoBlank:
          case BaseFieldTypes.YesNoNABlank:
            {
              const fieldParent = fieldTypes.find((field) => field.FieldID === parentID);
              newDisplayValue = fieldParent?.Type === BaseFieldTypes.Grid ? baseForm.value?.value : baseForm.value;
            }
            break;
          case BaseFieldTypes.CheckBox:
            if (baseForm?.value !== null && baseForm?.value !== '') {
              if (baseForm.value) {
                newDisplayValue = 'True';
              } else {
                newDisplayValue = 'False';
              }
            }
            break;
          case BaseFieldTypes.TextMultiple:
            // Create separate rows for each value
            if (Array.isArray(baseForm?.value)) {
              this.buildTextMultipleData(baseForm.value, data, fieldTypes, fieldID);
            } else {
              newDisplayValue = baseForm?.value || '';
            }
            break;
          default:
            newDisplayValue = baseForm?.value;
            break;
        }

        if (newDisplayValue || newLogicalValue) {
          const newItem = {
            DisplayValue: newDisplayValue,
            LogicalValue: newLogicalValue ? newLogicalValue : '',
            FieldID: fieldID,
            ParentRowID: 0,
            RowID: row,
            OID: newLogicalValue ? Number(newLogicalValue) : 0,
            ApplicationVariableOID: 0,
          };
          data.push(newItem);
        }
      }
    }
  }

  /**
   * Builds field
   * @param theField theField
   * @param data the Data
   * @param fieldID the FieldID
   * @param theModel Form data model
   * @param fieldTypes the fieldTypes
   */
  private buildInvisibleField(
    theField: UserFormFieldData,
    data: UserFormFieldData[],
    fieldTypes: UserFormField[],
    theModel: UserFieldsModel,
    fieldID: string,
    row = 0,
    parentID: string = null
  ): void {
    let newField = false;
    if (!theField) {
      newField = true;
      theField = {
        DisplayValue: '',
        LogicalValue: '',
        FieldID: fieldID,
        ParentRowID: 0,
        RowID: 0,
        OID: 0,
        ApplicationVariableOID: 0,
      };
    }
    const originalField = fieldTypes.find((field) => field.FieldID === theField.FieldID);
    let fieldValue;
    //parentId will be present only if the invisible field is a grid
    if (parentID && theModel[parentID] && theModel[parentID][row] && theModel[parentID][row][fieldID]) {
      fieldValue = theModel[parentID][row][fieldID];
    } else {
      fieldValue = theModel[theField.FieldID];
    }

    if (fieldValue === null || fieldValue === undefined) {
      _remove(data, (field) => {
        return field.FieldID === theField.FieldID && field.RowID === row;
      });
      return;
    }

    switch (originalField.Type) {
      case BaseFieldTypes.Grid: {
        this.buildGridData(fieldValue, data, null, fieldTypes, fieldID, theModel);
        break;
      }
      case BaseFieldTypes.SelectSingleFromList:
        theField.DisplayValue = fieldValue.label;
        if (fieldValue.value) {
          theField.LogicalValue = fieldValue.value?.toString();
          theField.OID = Number(fieldValue?.value);
        }
        theField.ApplicationVariableOID = 0;
        break;
      case BaseFieldTypes.SelectSingleFromLookup:
        if (fieldValue?.value) {
          theField.DisplayValue = fieldValue.label;
          theField.LogicalValue = fieldValue.value?.toString();
          theField.ApplicationVariableOID = 0;
          theField.OID = Number(fieldValue.value);
        } else {
          const baseFormValue: DictTerm = fieldValue;
          theField.DisplayValue = baseFormValue?.Name;
          theField.LogicalValue = baseFormValue?.OID?.toString();
          theField.OID = baseFormValue?.OID;
          theField.ApplicationVariableOID = 0;
        }
        break;
      case BaseFieldTypes.Categorical:
        if (this.theModel.categoricalFields.has(theField.FieldID)) {
          theField.DisplayValue = this.theModel.categoricalFields.get(theField.FieldID).label;
          if (this.theModel.categoricalFields.get(theField.FieldID).value) {
            theField.LogicalValue = this.theModel.categoricalFields.get(theField.FieldID).value as string;
          } else {
            theField.DisplayValue = '';
            theField.LogicalValue = '';
          }
        }
        break;
      // case BaseFieldTypes.SelectMultipleFromLookup:
      //that case handled automatically
      case BaseFieldTypes.RadioGroup:
        if (fieldValue) {
          const selectedOption = originalField.Fields.find((field) => field.RadioButtonValue === fieldValue);
          theField.DisplayValue = selectedOption?.RadioButtonValue;
          theField.LogicalValue = fieldValue;
        }
        theField.ApplicationVariableOID = 0;
        break;
      case BaseFieldTypes.YesNo:
      case BaseFieldTypes.YesNoUnknownBlank:
      case BaseFieldTypes.YesNoUnknown:
      case BaseFieldTypes.YesNoBlank:
      case BaseFieldTypes.YesNoNABlank:
        theField.DisplayValue = fieldValue?.value ?? fieldValue;
        break;
      case BaseFieldTypes.CheckBox: {
        let checkValue = fieldValue;
        theField.DisplayValue = checkValue.toString().charAt(0).toUpperCase() + checkValue.toString().slice(1);
        theField.LogicalValue = '';
        theField.ParentRowID = 0;
        theField.RowID = 0;
        theField.OID = 0;
        theField.ApplicationVariableOID = 0;
        break;
      }
      default:
        theField.DisplayValue = fieldValue;
        theField.ParentRowID = 0;
        theField.RowID = 0;
        theField.OID = 0;
        theField.ApplicationVariableOID = 0;
        break;
    }

    if (newField && (theField.DisplayValue || theField.LogicalValue)) {
      theField.RowID = row;
      data.push(theField);
    }
  }

  private static commentsCache = new Map<string, SecureCommentInfo>();

  /** getSecureComment retrieves the flag that indicates whether a specific comment is secured
   * @param commentName is the name of the comment to be evaluated
   */
  public getSecureComment(commentName: string) {
    if (CoreService.commentsCache.has(commentName)) {
      return of(CoreService.commentsCache.get(commentName));
    } else {
      return this.apiCoreService.getSecureCommentInfo(commentName).pipe(
        tap((param) => {
          CoreService.commentsCache.set(commentName, param);
        })
      );
    }
  }

  /**
   * Clean up secure comments
   * @param screenData parameter value containing screen data
   */
  public cleanupSecureCommentsFrom(screenData: UserFormForm): void {
    if (screenData?.Data?.length > 0) {
      screenData.Data.forEach((controlData) => {
        if (typeof controlData?.DisplayValue === 'string') {
          // This should be the case already, but it is not guaranteed.
          if (controlData?.DisplayValue?.charCodeAt(0) === 4) {
            controlData.DisplayValue = controlData.DisplayValue.substr(1);
          }
        }
      });
    }
  }

  /** getDictKeyByValue - some use cases get dictionaries from the database. In these cases, we need to get the key from the value
   * @param value - The value of a certain dictionary enum.
   * @returns string - The key for the enum in question.
   */
  public getDictKeyByValue(value: string): string {
    const keys = Object.keys(DictionaryEnum).filter((x) => DictionaryEnum[x] === value);
    return keys.length > 0 ? keys[0] : '';
  }

  /** Find Invalid Controls
   * @param form - a FormGroup object
   * @returns array of invalid control Field IDs
   */
  public getInvalidControlNames(form: UntypedFormGroup): string[] {
    const invalid: string[] = [];
    this.findInvalidControls(form, invalid);
    return invalid;
  }

  /**
   * Iterate form controls and find out the invalid controls.
   * @param form - a FormGroup or FormArray object
   * @param invalidControls - array of invalid controls keys.
   */
  private findInvalidControls(form: UntypedFormGroup | UntypedFormArray, invalidControls: string[]): void {
    Object.keys(form.controls).forEach((key: string) => {
      const abstractControl = form.controls[key];

      if (abstractControl instanceof UntypedFormGroup || abstractControl instanceof UntypedFormArray) {
        this.findInvalidControls(abstractControl, invalidControls);
      } else if (abstractControl.invalid) {
        invalidControls.push(key);
      }
    });
  }

  /** get Function Definition Info for a given Function Code
   * @param functionCode - Function Code ex: RI, QAI, RE etc
   * @returns FunctionDefn object
   */
  public getFunctionDefn(functionCode: MidasFunctions): Observable<FunctionDefn> {
    return this.apiCoreService.getFunctionDefn(functionCode);
  }

  /** get the Dictionary Property for a given dictionary OID and the property Name
   * @param dictionary
   * @param oid
   * @param propertyname
   * @param param
   * @returns dictionary Property
   */
  public dictPropertyGet(
    dictionary: Dictionary,
    oid: number,
    propertyname: DictProperty,
    param: string
  ): Observable<string> {
    return this.apiCoreService.dictPropertyGet(dictionary, oid, propertyname, param);
  }

  /** get the Dictionary Item for a given dictionary OID
   * @param dictionary
   * @param oid
   * @param fileManNo - This is not required for Angular, but Cache Server Method expects this as a Parameter which is set to 0 as default
   * @returns dictionary Item
   */
  public dictItemGet(dictionary: Dictionary, oid: number, fileManNo: number): Observable<DictItem> {
    return this.apiCoreService.dictItemGet(dictionary, oid, fileManNo);
  }
  /** getRiskMgmtIncTypeClass retrieves the Risk Event Class OID from the Risk Event Type OID.
   * @param eventTypeOID the risk event Type OID
   * @return the risk event Type Class OID
   */
  public getRiskMgmtIncTypeCLass(eventTypeOID: number = 0) {
    return this.apiCoreService.riskMgmtIncTypeClass(eventTypeOID);
  }

  public getCommentTemplateData(templateName: CommentTemplateFunction, OID: number) {
    return this.apiCoreService?.getCommentTemplateInfo(templateName, OID);
  }

  public getPayerInfo(patientOID, payerOID) {
    return this.apiCoreService?.getPayerRequirements(patientOID, payerOID);
  }
}
