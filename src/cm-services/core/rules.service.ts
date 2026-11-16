import { Injectable, signal } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { FormlyFieldConfig, FormlyTemplateOptions } from '@ngx-formly/core';
import _each from 'lodash/each';
import _find from 'lodash/find';
import _includes from 'lodash/includes';
import _cloneDeep from 'lodash/cloneDeep';
import moment from 'moment';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import {
  HCMConcurrentReviewConcurrentReviewsInterQualMRS,
  RuleAction,
  RuleEvent,
  RuleLogicalOperator,
  RuleOnLoadBehavior,
  RuleOperator,
  UserFormField,
  UserFormFieldData,
  UserFormForm,
  UserFormRule,
  UserFormRuleAction,
  UserFormRuleActionCategoricalValue,
  UserFormRuleActionComputedField,
  UserFormRuleCondition,
  UserFormRuleConditionValue,
} from 'projects/cm-midas-api';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { BehaviorSubject, Subject } from 'rxjs';
import {
  getElapsedDayTimeValue,
  hasValue,
  isComputedRuleAction,
  ModalResponseButton,
  Utilities,
} from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { gridFieldsState } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { UserFieldsModel } from 'src/cm-model/user-fields';
import { UIControlComponentService } from './UIControlComponent.service';

/** Context Interface */
export interface ContextInterface {
  /** rule control fields */
  ruleControlFields?: Map<string, number[]>;
  /** User Fields form group */
  theForm?: UntypedFormGroup;
  /** User Fields model */
  theModel?: UserFieldsModel;
  /** formRawData is the form data from parent component */
  formRawData?: UserFormForm;
  /** The form fields, updated by service response */
  fields?: FormlyFieldConfig[][];
  /** Determines whether we can save data or not. */
  canSave?: boolean;
  /** ViewChild Handler to allow system to programmatically select tabs */
  formTabs?: TabsetComponent;
  /** App var data of user fields component */
  appVarData?: {};
  /** flat list of user fields */
  userFields: Map<string, UserFormField>;
}

interface GridNewRowFields {
  GridName: string;
  GridFields: string[];
}

export interface ExtendedFormlyFieldConfig extends FormlyFieldConfig {
  data?: FieldData;
}

export interface interQualDataType {
  data: HCMConcurrentReviewConcurrentReviewsInterQualMRS;
  labelName: string;
}

/**This interface is used to handle addition fields to the formcontrol abstarct  */
export interface ExtendedFormControl extends UntypedFormGroup {
  _fields?: [
    {
      data?: {
        field?: {
          FirstTabElement?: boolean;
        };
      };
    }
  ];
}
/**Ends */

export interface FieldData {
  fieldName?: string;
  fieldType?: string;
  fieldWidth?: string;
  inGrid?: boolean;
  isDisplayValidation?: boolean;
  isInquiry?: boolean;
  isSecureComments?: boolean;
  isCurrency?: boolean;
  isComputed?: boolean;
  parentFieldID?: string;
  onChange?;
  onBlur?;
  promptWidth?: string;
  rulesDisplayData?;
  fieldID: string;
  model;
  inGroup?: boolean;
  field: UserFormField;
  gridFields?: string[];
  lookupType?: string;
  rangeConfig?: FormlyFieldConfig | null;
  indicatorName?: string;
  isMoment?: boolean;
  /** Reads the live Focus study OID from a sibling control — used by
   *  ProcessFocusMultiselectComponent to scope its search to the selected Focus. */
  getFocusOID?: () => number;
  /** Reads the live Focus study Name from a sibling control — used by
   *  ProcessFocusMultiselectComponent for its "Focus ID - <id> does not exist in <FocusName>
   *  process." message. */
  getFocusName?: () => string;
}
/** custom Type to check the grid field visibility */
export type gridFieldVisibility = {
  gridId: string;
  fieldId: string;
  action: 'hidden' | 'mandatory' | 'gridVisible';
  value: boolean;
};
/** Injectable declarator */
@Injectable({
  providedIn: 'root',
})

/** Rules Service declarator */
export class RulesService {
  /** utils set of shared, commonly used functions */
  public utils = new Utilities();

  /** context used to simplify set of user fields data coming in for processing */
  public context: ContextInterface;

  /** object containing message panel */
  private messageRef: BsModalRef;

  /** Determines whether any Warnings with Action ='Warning' on OnSave event */
  public onActionWarnings: string;

  /** Determines whether any Warnings with Action='PreventSave'on OnSave event */
  public onPreventSaveWarnings: string;
  /**
   * Integration status of desktop icon service
   */
  private validationDisplayStatus = new BehaviorSubject<boolean>(false);
  /**
   * InterQual Pop up value change trigger
   */
  private interQualOnChange = new Subject();
  /**
   * Integration status$ of desktop icon service
   */
  readonly validationDisplayStatus$ = this.validationDisplayStatus;

  /**
   * page completed status
   * */
  private completedStatusSubject = new BehaviorSubject<boolean>(false);
  completedStatus$ = this.completedStatusSubject.asObservable();

  /** warnings */
  private warnings = [];

  /** Grid ID of selected grid control */
  private gridName: string = '';

  /** Grid Current Row Index*/
  private gridCurentRowIndex: number = -1;

  private readonly enableInvisibleDeleteFix = true;

  private readonly enableContainerMemberRecursion = true;

  /** Grid Type Form Group */
  private gridRows: UntypedFormGroup[] = null;

  /** Using to verify the onloading */
  private isLoading = false;

  /** Private grid new row fields */
  private _gridNewRowFields: GridNewRowFields;

  /**
   * Getter for grid new row fields
   */
  get gridNewRowFields(): GridNewRowFields {
    return this._gridNewRowFields;
  }

  /**
   * Grid New Row Fields
   */
  set gridNewRowFields(value: GridNewRowFields) {
    this._gridNewRowFields = value;
  }
  /** Behvaiour Subject to handle grid-type validations */
  private isGridTypeValid = new BehaviorSubject<boolean>(null);

  /**  Subject to handle grid-type visbility */
  private isGridFieldVisibilityChange = new Subject<gridFieldVisibility>();

  readonly isGridFieldVisibilityChange$ = this.isGridFieldVisibilityChange.asObservable();
  /** Trigger when rules change the mandatory status of field */
  private mandatoryStatusChange = new Subject<string>();
  /** If mandatory status is changed based on rule. Notify */
  readonly mandatoryStatusChange$ = this.mandatoryStatusChange.asObservable();

  /** Used to validate the grid while save */
  public canCheckGridValidations = false;

  /** Grid Fields state */
  private gridFieldsState: gridFieldsState = new Map();

  /**toaccess the model to access the tab isvisible map */
  public tabIsVisibleModel = new Subject();
  tabIsVisibleModel$ = this.tabIsVisibleModel.asObservable();

  /** Subject to notify when field visibility changes */
  private fieldVisibilityChange = new Subject<string>();
  /** Observable for field visibility change notifications */
  readonly fieldVisibilityChange$ = this.fieldVisibilityChange.asObservable();

  public pageName = signal<string>('');

  /** getter for gridFieldState: get the grid field state (disable/mandatory) for a given grid id,
   *  grid row and the field inside a row
    @param rowIndex: Grid Row Index
    @param fieldId: Id of the field inside a grid
    @param state: state of the grid field, disabled or mandatory
    @param value: boolean indicating if the state (disabled/mandatory) to be set true or false based on the condition met
  **/
  public getGridFieldsState(
    gridId: string,
    rowIndex: number,
    fieldId: string
  ): { disabled: boolean; mandatory: boolean } {
    return this.gridFieldsState?.get(gridId)?.get(rowIndex)?.get(fieldId);
  }
  /** Setter for gridFieldState: sets the grid field state (disable/mandatory) for a given grid id,
   *  grid row and the field inside a row based on the rule condition met
    @param gridId: Grid Id
    @param rowIndex: Grid Row Index
    @param fieldId: Id of the field inside a grid
    @param state: state of the grid field, disabled or mandatory
    @param value: boolean indicating if the state (disabled/mandatory) to be set true or false based on the condition met
  **/
  public setGridFieldsState(
    gridId: string,
    rowIndex: number,
    fieldId: string,
    state: 'disabled' | 'mandatory',
    value: boolean
  ): void {
    let gridFieldState: { disabled: boolean; mandatory: boolean } = { disabled: false, mandatory: false };
    //if the map value already exist then update the same
    if (this.gridFieldsState.get(gridId)?.get(rowIndex)?.get(fieldId)) {
      gridFieldState = this.gridFieldsState.get(gridId).get(rowIndex).get(fieldId);
      gridFieldState[state] = value;
      this.gridFieldsState.get(gridId)?.get(rowIndex)?.set(fieldId, gridFieldState);
    } else {
      //set grid
      if (!this.gridFieldsState.get(gridId)) {
        this.gridFieldsState.set(gridId, new Map());
      }
      //set row in grid
      if (!this.gridFieldsState.get(gridId)?.get(rowIndex)) {
        this.gridFieldsState.get(gridId).set(rowIndex, new Map());
      }
      //set field in row
      if (!this.gridFieldsState.get(gridId).get(rowIndex)?.get(fieldId)) {
        gridFieldState[state] = value;
        this.gridFieldsState.get(gridId)?.get(rowIndex)?.set(fieldId, gridFieldState);
      }
    }
  }
  public formsaveclickedStatus = new BehaviorSubject<boolean>(false);

  public formcancelclickedStatus = new BehaviorSubject<boolean>(false);

  /** Constructor for rules service used to process user fields rules
   * @param modalService BsModalService - Used to provide modal popups, specifically for MessageComponent
   */
  constructor(protected modalService: BsModalService, private uiControlCompService: UIControlComponentService) { }

  /** Clears Warnings  */
  public clearWarnings(): void {
    this.warnings = [];
  }

  /** Set OnLoad */
  public setOnLoad(isLoading: boolean) {
    this.isLoading = isLoading;
  }

  /** Set OnLoad */
  public setGridName(gridName: string) {
    this.gridName = gridName;
  }

  public setInterQualValue(value: HCMConcurrentReviewConcurrentReviewsInterQualMRS, fieldName: string) {
    const interQualValue: interQualDataType = { data: value, labelName: fieldName };
    this.interQualOnChange?.next(interQualValue);
  }

  public getInterQualValue() {
    return this.interQualOnChange;
  }

  /**
   * Sets context
   * @param context state from parent Component
   */
  public setContext(context: ContextInterface): void {
    this.context = context;
    if (context) {
      // Most recent claim last, so `releaseContext` can hand the context back to whoever held it before.
      this.liveContexts = this.liveContexts.filter((ref) => {
        const live = ref.deref();
        return live !== undefined && live !== context;
      });
      this.liveContexts.push(new WeakRef(context));
    }
  }

  /**
   * Every context that has claimed this service and not yet released it, oldest first.
   *
   * Held as `WeakRef`s so this list can never be what keeps an owner alive. `cm-tab-user-fields` releases
   * itself in `ngOnDestroy`, but an owner that claimed and never released (none today: `setContext` has a
   * single caller) would otherwise be pinned by this root service, which is the leak `releaseContext` exists
   * to fix. Such an entry drops out once its owner is collected.
   */
  private liveContexts: WeakRef<ContextInterface>[] = [];

  /**
   * Releases a context whose owner is being destroyed.
   *
   * This service is `providedIn: 'root'`, so a `context` left pointing at a destroyed `cm-tab-user-fields`
   * keeps that component — its whole form, model and raw data — reachable for the life of the app. For a
   * 1000-field Form Definition preview that was tens of MB per close, held until another surface happened
   * to claim the context.
   *
   * When the released owner holds the context, it goes back to the most recent owner still alive (another
   * user-fields on screen behind a modal, say), so that surface keeps working without having to re-claim;
   * with no live owner left it is `null`, which every claim site already treats as "re-claim on next use"
   * (`formRawData?.Name !== context?.formRawData?.Name`).
   * @param context - the context whose owner is going away
   */
  public releaseContext(context: ContextInterface): void {
    this.liveContexts = this.liveContexts.filter((ref) => {
      const live = ref.deref();
      return live !== undefined && live !== context;
    });
    if (this.context === context) {
      this.context = this.liveContexts[this.liveContexts.length - 1]?.deref() ?? null;
    }
  }
  /**
   * Set Grid Curent Row
   * @param rowIndex
   */
  public setGridCurentRowIndex(currentRowIndex: number): void {
    this.gridCurentRowIndex = currentRowIndex;
  }
  /**
   * Gets conditional fields
   * @param rules rules to get fileds from
   */
  public getConditionalFields(rules: UserFormRule[]): void {
    if (rules) {
      rules.forEach((rule, index) => {
        if (rule && rule.Actions && rule.Active && rule.EventType === RuleEvent.OnLoadChange) {
          rule.Actions.forEach((action: UserFormRuleAction) => {
            this.getConditionalActionIDs(action, index);
          });
        }
        if (rule?.RootCondition?.Conditions && rule?.Active) {
          this.addConditions(rule.RootCondition.Conditions, index);
        }
      });
    }
  }

  private addConditions(conditions: UserFormRuleCondition[], index: number): void {
    conditions.forEach((condition: UserFormRuleCondition) => {
      if (condition.FieldID) {
        this.addConditionalFieldId(condition.FieldID, index);
      } else if (condition.ApplicationVariableOID) {
        this.addAppVarID(condition.ApplicationVariableOID, index);
      }

      if (condition.Values?.length > 0) {
        for (let conditionalValue of condition.Values) {
          if (conditionalValue.FieldID) {
            this.addConditionalFieldId(conditionalValue.FieldID, index);
          } else if (conditionalValue.ApplicationVariableOID) {
            this.addAppVarID(conditionalValue.ApplicationVariableOID, index);
          }
        }
      }
      if (condition.Conditions) {
        this.addConditions(condition.Conditions, index);
      }
    });
  }

  /**
   * Gets conditional acition ids
   * @param action rule action
   * @param ruleIndex rule index
   */
  getConditionalActionIDs(action: UserFormRuleAction, ruleIndex: number): void {
    if (action?.Action) {
      switch (action.Action) {
        case RuleAction.ComputeElapsedDate:
        case RuleAction.ComputeElapsedCombo:
        case RuleAction.ComputeElapsedTime:
          if (action.EndFieldID) {
            this.addConditionalFieldId(action.EndFieldID, ruleIndex);
          }
          if (action.StartFieldID) {
            this.addConditionalFieldId(action.StartFieldID, ruleIndex);
          }
          if (action.EndAppVarOID) {
            this.addAppVarID(action.EndAppVarOID, ruleIndex);
          }
          if (action.StartAppVarOID) {
            this.addAppVarID(action.StartAppVarOID, ruleIndex);
          }
          break;
        case RuleAction.ComputeCategorical:
          if (action.CategoricalSourceFieldID) {
            this.addConditionalFieldId(action.CategoricalSourceFieldID, ruleIndex);
          }
          if (action.CategoricalSourceAppVarOID) {
            this.addAppVarID(action.CategoricalSourceAppVarOID, ruleIndex);
          }
          break;
        case RuleAction.ComputeComputed:
          if (action.ComputedFields && action.ComputedFields.length > 0) {
            action.ComputedFields.forEach((field) => {
              if (field.FieldID) {
                this.addConditionalFieldId(field.FieldID, ruleIndex);
              }
              if (field.AppVarOID) {
                this.addAppVarID(field.AppVarOID, ruleIndex);
              }
            });
          }
          break;
      }
    }
  }

  /**
   * Adds conditional field id
   * @param fieldID Id of field
   * @param ruleIndex rule index
   */
  addConditionalFieldId(fieldID: string, ruleIndex: number): void {
    if (!this.context.ruleControlFields.get(fieldID)) {
      this.context.ruleControlFields.set(fieldID, []);
    }
    this.context.ruleControlFields.set(fieldID, [...this.context.ruleControlFields.get(fieldID), ruleIndex]);
  }

  /**
   * Adds conditional appVar id
   * @param appVarID string or number Id of appVar
   * @param ruleIndex number rule index
   */
  addAppVarID(appVarID: number, ruleIndex: number): void {
    if (!this.context.appVarData[appVarID]) {
      this.context.appVarData[appVarID] = { data: {}, rules: [] };
    }
    this.context.appVarData[appVarID].rules.push(ruleIndex);
    //in case of multitext appvar the array value is sent in multiple object which have same ApplicationVariableOID with different rowid
    const valueArray = this.context.formRawData?.Data?.filter((x) => x.ApplicationVariableOID === appVarID);
    if (valueArray?.length === 1) {
      const value: UserFormFieldData = _find(this.context.formRawData.Data, { ApplicationVariableOID: appVarID });
      if (value?.DisplayValue) {
        this.context.appVarData[appVarID].data.DisplayValue = value.DisplayValue;
      }
      if (value?.LogicalValue) {
        this.context.appVarData[appVarID].data.LogicalValue = value.LogicalValue;
      }
    } else if (valueArray?.length > 1) {
      this.context.appVarData[appVarID].data.DisplayValue = valueArray.map((x) => x.DisplayValue);
      this.context.appVarData[appVarID].data.LogicalValue = valueArray.map((x) =>
        x.LogicalValue !== '' ? x.LogicalValue : x.DisplayValue
      );
    }
  }

  /**
   * Updates conditional appVar id
   * @param appVarID string or number Id of appVar
   * @param value new value
   */
  public updateAppVarIDValue(appVarID: number, value: string): void {
    if (this.context?.appVarData[appVarID]?.data) {
      this.context.appVarData[appVarID].data.DisplayValue = value;
    }
  }

  public updateAppVarIDDisplayNameValue(appVarID: number, value: string): void {
    if (this.context?.appVarData) {
      this.context.appVarData = Object.assign({}, this.context.appVarData, {
        [appVarID]: {
          data: value !== '' ? { DisplayValue: value } : {},
          rules: []
        }
      });
    }
  }

  /**
   * processAppVarRuleByFieldId - runs the assosiated appvar rule which have the fieldId(parameter) in the rule.affectedFieldId
   * @param fieldId - fieldId
   */
  public processAppVarRuleByFieldId(fieldId: string): void {
    if (fieldId) {
      let affectedAppVarIds = new Set<number>();
      let fieldIds: Set<string>;

      //push value in the FieldIds array - this will compared against rule.FieldIDsAffected
      if (this.context.userFields.get(fieldId)?.Type === BaseFieldTypes.Grid) {
        fieldIds = new Set<string>([...this.getMemberFields(fieldId), fieldId]);
      } else {
        fieldIds = new Set<string>([fieldId]);
      }

      //push value in affectedAppVarId based on the condition if the fieldIds is in the rule.FieldIDsAffected
      Object.entries(this.context?.appVarData as { [key: number]: { data: {}; rules: number[] } })?.forEach(
        ([key, value]) => {
          //loop rules array of the appvarId
          value.rules.forEach((ruleIndex) => {
            let rule = this.context.formRawData.Rules[ruleIndex];
            if (rule?.FieldIDsAffected) {
              // check for some common fielId in both the array
              if (rule?.FieldIDsAffected?.split(',')?.some((_fieldId) => fieldIds.has(_fieldId))) {
                affectedAppVarIds?.add(+key);
              }
            } else {
              //in case of Appvarid rule for computed fields ,rule?.FieldIDsAffected is empty, manually we have to loop and check
              rule?.Actions?.forEach((action) => {
                if (action?.FieldIDs?.some((_fieldId) => fieldIds.has(_fieldId))) {
                  affectedAppVarIds?.add(+key);
                }
              });
            }
          });
        }
      );

      //run the rule for affectedAppVarId
      affectedAppVarIds?.forEach((appVarId) => {
        this.processRuleByAppVarID(appVarId);
      });
    }
  }

  /**
   * processRuleByAffectedFieldID - process the rules which contains FieldIDsAffected same as the passed fielID
   * @param fieldId - affected field ID
   */
  public processRuleByAffectedFieldID(fieldId: string): void {
    if (fieldId) {
      let ruleIndexs = new Set<number>();
      let fieldIds: Set<string>;

      //push value in the FieldIds array - this will compared against rule.FieldIDsAffected
      if (this.context.userFields.get(fieldId)?.Type === BaseFieldTypes.Grid) {
        fieldIds = new Set<string>([...this.getMemberFields(fieldId), fieldId]);
      } else {
        fieldIds = new Set<string>([fieldId]);
      }
      //get the rulesIndex for each field from the ruleControlFields and check if the rule.FieldIDsAffected contains the passed fieldID
      // eslint-disable-next-line no-unsafe-optional-chaining
      [...this.context?.ruleControlFields?.values()]?.forEach((rules) => {
        rules.forEach((ruleIndex) => {
          let rule = this.context.formRawData.Rules[ruleIndex];
          if (rule?.FieldIDsAffected?.split(',')?.some((_fieldId) => fieldIds.has(_fieldId))) {
            ruleIndexs.add(ruleIndex);
          }
        });
      });
      //run the rules which contain the fieldIds in rule.FieldIDsAffected
      if (ruleIndexs.size > 0) {
        Promise.all(
          [...ruleIndexs].map(async (ruleIndex: number) => {
            await this.processRule(this.context.formRawData.Rules[ruleIndex], true);
          })
        );
      }
    }
  }

  /**
   * Process rule by appVar id
   * @param appVarID string appVar ID
   */
  processRuleByAppVarID(appVarID: number): void {
    if (this.context?.appVarData[appVarID]?.rules?.length > 0) {
      Promise.all(
        this.context.appVarData[appVarID].rules.map(async (ruleIndex: number) => {
          await this.processRule(this.context.formRawData.Rules[ruleIndex], false);
        })
      );
    }
  }

  /**
   * Process rule by conditional id
   * @param fieldID string Field ID
   */
  processRuleByConditionalID(fieldID: string): void {
    this.setGridControls(this.gridName);
    if (this.context?.ruleControlFields.get(fieldID)?.length > 0) {
      Promise.all(
        this.context.ruleControlFields.get(fieldID).map(async (ruleIndex: number) => {
          await this.processRule(this.context.formRawData.Rules[ruleIndex], true);
        })
      );
    }
  }

  /** Process on load rules */
  async processOnLoadRules(isFromOnInit: boolean = true): Promise<void> {
    if (this.context?.formRawData?.Rules) {
      //get the rules sorted by business logic
      let rules = this.getSortedRules();
      await Promise.all(
        rules.map(async (rule: UserFormRule) => {
          if (rule?.Active && rule?.EventType === RuleEvent.OnLoadChange) {
            await this.processRule(rule, false, isFromOnInit);
          }
        })
      );
    }
  }

  /** Process on save rules */
  async processOnSaveRules(): Promise<void> {
    this.clearWarnings();
    let rule: UserFormRule;
    this.onActionWarnings = '';
    this.onPreventSaveWarnings = '';
    if (this.context?.formRawData?.Rules) {
      for (rule of this.context.formRawData.Rules) {
        if (rule?.Active && rule?.EventType === RuleEvent.OnSave) {
          await this.processRule(rule, false);
        }
      }
      if (this.onActionWarnings?.length > 0) {
        await this.processActionWarnings();
      }
      if (this.onPreventSaveWarnings?.length > 0) {
        await this.processPreventSaveWarnings();
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async processRule(rule: UserFormRule, onlyCurrentGridRow: boolean, isFromOnInit: boolean = true): Promise<void> {
    if (!rule) {
      return;
    }

    let executeAction = !this.isLoading || rule.OnLoadBehavior !== RuleOnLoadBehavior.DoNotRun;
    if (
      rule.OnLoadBehavior === RuleOnLoadBehavior.GridRowBased ||
      rule.OnLoadBehavior === RuleOnLoadBehavior.DoNotRun ||
      // for computed type RuleOnLoadBehavior is coming as Normal ,if field is inside the grid then processFieldsRecursively is require
      this.isComputedMemberFieldOfGrid(rule)
    ) {
      if (this.context.formRawData.RootField.Fields.length > 0) {
        this.processFieldsRecursively(
          this.context.formRawData.RootField.Fields,
          rule,
          rule.RootCondition,
          null,
          executeAction,
          onlyCurrentGridRow,
          isFromOnInit
        );
      }
    } else {
      this.processFields(rule, rule.RootCondition, null, executeAction, isFromOnInit);
    }
  }

  /** Process the User Field Rules for a given Rule
   * @param rule UserFormRule to process
   * @param condition rule condition
   * @param index row number of the Grid rows and this can be null in case of non grid based fields
   * @param executeAction boolean to execute the Action on the fields
   */
  private processFields(
    rule: UserFormRule,
    condition: UserFormRuleCondition,
    index,
    executeAction: boolean,
    isFromOnInit: boolean = true
  ) {
    let conditionMet = false;
    if (condition) {
      conditionMet = this.processConditions(condition, index);
    }
    //Migrated the rule reverse code from 11.0.1 and fixed the negative condition rule issue
    if (
      condition?.Conditions?.some(
        (cond) =>
          this.context?.appVarData[cond?.ApplicationVariableOID]?.data?.DisplayValue === '' &&
          ['HasAnyValue', 'Equal', 'InList'].includes(cond?.Operator)
      )
    ) {
      conditionMet = false;
    }
    if (rule.Actions && executeAction) {
      for (const action of rule.Actions) {
        this.processAction(action, rule, conditionMet, index, isFromOnInit);
      }
    }
  }
  /**
   * Process the User Fields Recurisvely for the Grid Field type and to process the rules
   * on Grid Row based
   * @param fields Array of UserFormFields
   * @param rule UserFormRule to process
   * @param condition rule condition
   * @param index row number of the Grid rows
   * @param executeAction boolean to execute the Action on the fields
   */
  private processFieldsRecursively(
    fields: UserFormField[],
    rule: UserFormRule,
    condition: UserFormRuleCondition,
    index,
    executeAction: boolean,
    onlyCurrentGridRow: boolean,
    isFromOnInit: boolean = true
  ) {
    if (fields?.length > 0) {
      for (let field of fields) {
        if (field.Type === 'Grid') {
          if (!onlyCurrentGridRow || this.gridName === field.FieldID) {
            this.gridRows = (this.context.theForm.get(field.FieldID) as UntypedFormArray)
              ?.controls as UntypedFormGroup[]; //}
            if (this.gridRows) {
              for (let fieldIndex = 0; fieldIndex < this.gridRows.length; fieldIndex++) {
                if (!onlyCurrentGridRow || fieldIndex === this.gridCurentRowIndex) {
                  this.processFields(rule, condition, fieldIndex, executeAction, isFromOnInit);
                }
              }
            }
          }
        } else {
          this.processFieldsRecursively(
            field.Fields,
            rule,
            condition,
            index,
            executeAction,
            onlyCurrentGridRow,
            isFromOnInit
          );
        }
      }
    }
  }

  /**
   * Process conditions
   * @param rootCondition Rule Conditions
   * @param index grid row number and can be null for non grid fields
   * @returns boolean based on whether conditions are met or not.
   */
  processConditions(rootCondition: UserFormRuleCondition, index?: number): boolean {
    let conditionMet = true;
    if (rootCondition?.Conditions) {
      for (let condition of rootCondition.Conditions) {
        conditionMet = this.processCondition(condition, index);
        if (conditionMet && rootCondition.LogicalOperator === RuleLogicalOperator.Or) {
          break;
        }
        if (!conditionMet && rootCondition.LogicalOperator === RuleLogicalOperator.And) {
          break;
        }
      }
    }

    return conditionMet;
  }

  /**
   * Process condition
   * @param condition rule condition
   * @param index grid row number and can be null for non grid based fields
   * @returns whether condition was met or not
   */
  processCondition(condition: UserFormRuleCondition, index: number): boolean {
    switch (condition.Operator) {
      case RuleOperator.Equal:
      case RuleOperator.NotEqual:
      case RuleOperator.GreaterThan:
      case RuleOperator.GreaterThanOrEqual:
      case RuleOperator.LessThan:
      case RuleOperator.LessThanOrEqual:
        return this.comparisonCondition(condition, index);
      case RuleOperator.InList:
      case RuleOperator.NotInList:
        return this.listCheckCondition(condition, index);
      case RuleOperator.HasAnyValue:
      case RuleOperator.HasNoValue:
        return this.valueCheckCondition(condition, index);
      case RuleOperator.Group:
        return this.processConditions(condition, index);
    }
    return true;
  }

  /** Parses a CheckBox value, handling the literal string "True"/"False"/"Yes"/"No"/"Y"/"N" — `Boolean('False')` is `true` in JS. */
  private toCheckboxBoolean(value: unknown): unknown {
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'false' || normalized === 'no' || normalized === 'n') {
        return false;
      }
      if (normalized === 'true' || normalized === 'yes' || normalized === 'y') {
        return true;
      }
      // Empty string should be treated as falsy
      if (normalized === '') {
        return false;
      }
    }
    // For boolean values, return as-is
    if (typeof value === 'boolean') {
      return value;
    }
    // For other truthy values, convert to boolean
    return value ? Boolean(value) : value;
  }

  /**
   * Equals condition
   * @param condition rule condition
   * @returns wheter condition is met or not
   */
  comparisonCondition(condition: UserFormRuleCondition, index: number): boolean {
    let value;
    let isMet = false;
    let isFound = false;
    value = this.getFieldValue(condition, index);
    value = this.setNullForDefaultValue(value, condition?.FieldID);
    if (condition && condition.Values && condition.Values[0]) {
      let checkValue = this.processValue(condition.Values[0]);
      if (checkValue?.hasOwnProperty('OID') || value?.hasOwnProperty('OID')) {
        checkValue = Array.isArray(checkValue) ? checkValue : Number(checkValue?.OID ?? checkValue ?? 0);
        value = Array.isArray(value) ? value : Number(value?.OID ?? value ?? 0);
      }

      // this is a case when what we get back is array of objects like {FieldID, FieldName} with only one empty entry.
      if (Array.isArray(checkValue) && checkValue?.length === 1 && !checkValue[0].hasOwnProperty('OID')) {
        if (checkValue[0][condition.Values[0].FieldID] === '') {
          checkValue = null;
        }
      }

      if (Array.isArray(value) && value?.length === 1 && !value[0].hasOwnProperty('OID')) {
        if (value[0][condition.FieldID] === '') {
          checkValue = undefined;
        }
      }

      let userFieldType = this.context.userFields.get(condition.FieldID)?.Type;
      if (!userFieldType) {
        userFieldType = condition.ApplicationVariableType;
      }

      if (userFieldType) {
        switch (userFieldType) {
          case BaseFieldTypes.CheckBox: {
            checkValue = this.toCheckboxBoolean(checkValue);
            value = this.toCheckboxBoolean(value);
            break;
          }
          case BaseFieldTypes.DateField: {
            checkValue = checkValue ? new Date(checkValue) : checkValue;
            value = value ? new Date(value) : value;
            break;
          }
          case BaseFieldTypes.Numeric:
          case BaseFieldTypes.ElapsedDays: {
            checkValue = checkValue ? Number(checkValue) : checkValue;
            value = value ? Number(value) : value;
            break;
          }
          case BaseFieldTypes.CombinedDateTime: {
            if (!(typeof checkValue === 'object') && isNaN(checkValue)) {
              let combined = checkValue ? (checkValue as string).replace('#', ' ').replace('null', '').trim() : null;

              checkValue =
                combined?.length > 0 ? ((checkValue as string)?.startsWith('#') ? null : new Date(combined)) : null;
            }

            if (!(typeof value === 'object') && isNaN(value)) {
              let combinedValue = value ? (value as string).replace('#', ' ').replace('null', '').trim() : null;

              if ((value as string)?.startsWith('#') && value?.length > 1) {
                const currentDate = new Date();

                // Get Month, Date, and Year with leading zeros
                const month = String(currentDate.getMonth() + 1).padStart(2, '0'); // Months are zero-based
                const day = String(currentDate.getDate()).padStart(2, '0');
                const year = currentDate.getFullYear();

                // Format as MM/DD/YYYY
                value = `${month}/${day}/${year}` + value;
              }
              value =
                combinedValue?.length > 0
                  ? (value as string)?.startsWith('#')
                    ? null
                    : new Date(combinedValue)
                  : null;
            }
            break;
          }
          case BaseFieldTypes.ElapsedCombinedDateTime: {
            checkValue = getElapsedDayTimeValue(checkValue);
            value = getElapsedDayTimeValue(value);
            break;
          }
          case BaseFieldTypes.ElapsedTime:
          case BaseFieldTypes.TimeField: {
            checkValue = checkValue ? moment(checkValue, 'HH:mm a') : checkValue;
            value = value ? moment(value, 'HH:mm a') : value;
            break;
          }
          case BaseFieldTypes.Categorical: {
            let categoricalValue = this.context.theModel.categoricalFields.get(condition.FieldID)?.value as number;
            if (categoricalValue) {
              value = isNaN(categoricalValue) ? categoricalValue : +categoricalValue;
            }
            break;
          }
          case BaseFieldTypes.YesNo:
          case BaseFieldTypes.YesNoBlank:
          case BaseFieldTypes.YesNoUnknown:
          case BaseFieldTypes.YesNoNABlank:
          case BaseFieldTypes.YesNoUnknownBlank: {
            // A plain screen checkbox (e.g. Priority) bound via AppVar emits a real boolean,
            // but YesNo conditions compare against the legacy 'Y'/'N' UserEntered values.
            if (typeof value === 'boolean') {
              value = value ? 'Y' : 'N';
            }
            if (typeof checkValue === 'boolean') {
              checkValue = checkValue ? 'Y' : 'N';
            }
            //This is a grid-based value, have 'label' and 'value' fields
            if (value?.value !== null && value?.value !== undefined) {
              value = value?.value;
            }
            //replacing nulls and undefined with empty strings
            if (!value) {
              value = '';
            }
            if (!checkValue) {
              checkValue = '';
            }
            break;
          }
          case BaseFieldTypes.SelectSingleFromLookup: {
            if (value && Utilities.isString(value)) {
              value = Number(value);
            }
            if (checkValue && Utilities.isString(checkValue)) {
              checkValue = Number(checkValue);
            }
            break;
          }
          case BaseFieldTypes.TextSingle: {
            if (value && !isNaN(Date.parse(value))) {
              value = new Date(value);
            }
            if (checkValue && !isNaN(Date.parse(checkValue))) {
              checkValue = new Date(checkValue);
            }
            break;
          }
          case BaseFieldTypes.RadioGroup: {
            if (value === 'True') {
              value = this.processValue(condition.Values[0]);
            } else if (value === undefined || value === null) {
              value = '';
            }
            break;
          }
        }
      }
      // set as undefined because Date and Moment compare will threat nulls undesirable ways.
      // i.e. null < new Date() is true, when we need it to be false.
      if (checkValue === null || checkValue === '') {
        checkValue = undefined;
      }
      if (value === null || value === '') {
        value = undefined;
      }

      if (Array.isArray(value) && value?.length > 0) {
        value.forEach((val) => {
          if (val) {
            if (+val?.OID === +checkValue) {
              isFound = true;
            } else if (+val[condition.FieldID]?.OID === +checkValue) {
              isFound = true;
            } else if (typeof val === 'string' && val === checkValue.toString()) {
              isFound = true;
            }
          }
        });
      } else if (Array.isArray(checkValue) && checkValue?.length > 0) {
        checkValue.forEach((val) => {
          if (+val?.OID === +value) {
            isFound = true;
          } else if (+val[condition.Values[0].FieldID]?.OID === +value) {
            isFound = true;
          }
        });
      } else {
        isFound = `${value}` === `${checkValue}` ? true : false;
      }

      switch (condition.Operator) {
        case RuleOperator.Equal:
          isMet = isFound ? true : false;
          break;
        case RuleOperator.NotEqual:
          isMet = isFound ? false : true;
          break;
        case RuleOperator.GreaterThan:
          isMet = value > checkValue ? true : false;
          break;
        case RuleOperator.GreaterThanOrEqual:
          isMet = value >= checkValue ? true : false;
          break;
        case RuleOperator.LessThan:
          isMet = value < checkValue ? true : false;
          break;
        case RuleOperator.LessThanOrEqual:
          isMet = value <= checkValue ? true : false;
          break;
      }
    }
    return isMet;
  }

  /**
   * Equals condition
   * @param condition rule condition
   * @returns boolean for whether condition is met or not
   */
  listCheckCondition(condition: UserFormRuleCondition, index: number): boolean {
    let value;
    let isMet = false;
    value = this.getFieldValue(condition, index);
    // considering the default value of SelectSingleFromLookup as null
    if (typeof value === 'object' && value?.hasOwnProperty('OID')) {
      value = +value?.OID === 0 ? null : value;
    }
    let isInList = false;

    if (condition.Values?.length && value) {
      let checkValues = this.processValues(condition.Values);
      if (Array.isArray(value) && value?.length > 0) {
        isInList = _find(checkValues, (val: UserFormRuleConditionValue) =>
          value?.some((item) => {
            if (+item?.OID) {
              return +item?.OID === +val?.DictionaryTerm?.OID;
            } else if (+item[condition.FieldID]?.OID) {
              return +item[condition.FieldID]?.OID === +val?.DictionaryTerm?.OID;
            } else if (!isNaN(Number(item))) {
              // Specical handling for when array of ApplicationVariable values are being used
              return +item === +val?.DictionaryTerm?.OID;
            }
          })
        );
      } else if (isNaN(Number(value)) && !isNaN(Date.parse(value))) {
        isInList = checkValues.find((val) =>
          !(typeof val === 'object' && val instanceof Object) ? Date.parse(val) === Date.parse(value) : undefined
        );
      } else {
        isInList = _find(
          checkValues,
          (val) =>
            Number(val?.DictionaryTerm?.OID) === (value?.OID ? Number(value.OID) : Number(value)) ||
            Number(val?.OID) === (value?.OID ? Number(value.OID) : Number(value)) ||
            Number(val?.value) === (value?.OID ? Number(value.OID) : Number(value)) ||
            val?.value === value ||
            val === value
        );
      }
    } else if (this.isNullOrDefaultFieldValue(value)) {
      //consider inlist in case the value is null/undefined
      //Only field based condition are considered
      let isFieldBasedCondition = condition?.Values.every((cond) => cond.FieldID);
      if (isFieldBasedCondition) {
        // get the field type of the field
        let fieldType = this.context.userFields.get(condition.FieldID)?.Type;
        //get the checkvalues with field Id, to determine the field type
        let checkValues = this.processValues(condition.Values, true).map((fld) => ({
          fieldId: fld.fieldId,
          checkValue: fld.fieldValue,
          type: this.context.userFields.get(fld.fieldId)?.Type,
        }));
        //check the inList condition of various combination in Bug 376599 history
        if (
          fieldType === BaseFieldTypes.SelectSingleFromList ||
          fieldType === BaseFieldTypes.SelectSingleFromLookup ||
          fieldType === BaseFieldTypes.TextSingle ||
          fieldType === BaseFieldTypes.DateField
        ) {
          isInList = checkValues?.some(
            (fld) => fld.type === fieldType && this.isNullOrDefaultFieldValue(fld.checkValue, fld.type)
          );
        }
        //Multi select condition for SelectSingleFromList, SelectSingleFromLookup, check only if till now not inList
        if (
          (fieldType === BaseFieldTypes.SelectSingleFromList || fieldType === BaseFieldTypes.SelectSingleFromLookup) &&
          !isInList &&
          checkValues.some((fld) => fld.type === BaseFieldTypes.SelectMultipleFromLookup)
        ) {
          const multiSelectFieldCount = [];
          //filter , array it will only contains Multiselect
          //use reduce to count each non-empty occurance based on fieldId
          checkValues
            .filter((fld) => fld.type === BaseFieldTypes.SelectMultipleFromLookup)
            .reduce((res, fld) => {
              if (!res[fld.fieldId]) {
                res[fld.fieldId] = { fieldId: fld.fieldId, count: 0 };
                multiSelectFieldCount.push(res[fld.fieldId]);
              }
              //consider all the values of multiselect where it's not blank
              if (fld.checkValue[fld.fieldId]) {
                res[fld.fieldId].count += 1;
              }
              return res;
            }, {});
          // a blank multiselect will have zero count, as per our reduce logic
          isInList = multiSelectFieldCount?.some((fld) => fld.count === 0);
        }
      }
    }

    switch (condition.Operator) {
      case RuleOperator.InList:
        isMet = isInList ? true : false;
        break;
      case RuleOperator.NotInList:
        isMet = isInList ? false : true;
        break;
    }
    return isMet;
  }

  /**
   * Equals condition
   * @param condition rule condition
   * @param index grid row number and can be null for non grid based fields
   * @returns wheter condition is met or not
   */
  valueCheckCondition(condition: UserFormRuleCondition, index: number): boolean {
    let value;
    let isMet = true;
    value = this.getFieldValue(condition, index);

    //Check for default value of control
    value = this.setNullForDefaultValue(value, condition.FieldID);
    switch (condition.Operator) {
      case RuleOperator.HasAnyValue:
        if (Array.isArray(value)) {
          let dictFieldCondition = value?.some((val) => {
            if (typeof val === 'object' && val !== null) {
              // For grid-based multiselect: val is a row object with fieldID as key
              const nested = val[condition.FieldID];
              if (nested !== undefined) {
                return typeof nested === 'object' && nested !== null
                  ? Number(nested?.OID) > 0
                  : !!nested && nested !== '';
              }

              // For non-grid multiselect: val is a dictionary term object directly
              // Check if it has an OID property (dictionary term)
              if (val.hasOwnProperty('OID')) {
                return Number(val.OID) > 0;
              }
            }
            return !!val; // for primitives in array
          });
          isMet = dictFieldCondition ? true : false;
        } else {
          isMet = value ? true : false;
        }
        break;
      case RuleOperator.HasNoValue:
        if (Array.isArray(value)) {
          // true if all values are empty or OID=0
          let dictFieldCondition = value.every((val) => {
            if (typeof val === 'object' && val !== null) {
              // For grid-based multiselect: val is a row object with fieldID as key
              const nested = val[condition.FieldID];
              if (nested !== undefined) {
                const rowHasValue = typeof nested === 'object' && nested !== null
                  ? Number(nested?.OID) > 0
                  : !!nested && nested !== '';
                return !rowHasValue;
              }

              // For non-grid multiselect: val is a dictionary term object directly
              // Check if it has an OID property (dictionary term)
              if (val.hasOwnProperty('OID')) {
                return Number(val.OID) <= 0;
              }
            }
            return !val; // for primitives in array
          });
          isMet = dictFieldCondition;
        } else {
          // true if falsy scalar
          isMet = !value;
        }
        break;
    }
    return isMet;
  }

  /**
   * setNullForDefaultValue - returns null for default value of the control
   * @param fieldValue - value of the form control
   * @param fieldId - field Id
   * @returns - null in case of default value of control else the current value
   */
  private setNullForDefaultValue(fieldValue: unknown, fieldId: string) {
    //Check for single dictionary
    if (+(fieldValue as { OID: number | string })?.OID === 0) {
      return null;
    }

    //check for multi dictionary
    if (Array.isArray(fieldValue) && fieldValue.length > 0) {
      //incase no items have OID greater then 0
      if (!fieldValue?.some((val) => val && (Number(val[fieldId]?.OID) > 0 || val[fieldId]?.OID !== ''))) {
        return null;
      }
    }
    switch (this.context.userFields.get(fieldId)?.Type) {
      case BaseFieldTypes.YesNo:
      case BaseFieldTypes.YesNoBlank:
      case BaseFieldTypes.YesNoUnknown:
      case BaseFieldTypes.YesNoNABlank:
      case BaseFieldTypes.YesNoUnknownBlank: {
        if (fieldValue !== null && fieldValue !== undefined) {
          return fieldValue;
        }
        //replacing nulls and undefined with empty strings
        if (fieldValue === null || fieldValue === undefined) {
          return '';
        }
      }
    }

    return fieldValue;
  }

  /**
   * Get Grid FieldValue
   * @param fieldId
   * @returns
   */
  private getGridFieldValue(fieldId: string, index: number = 0): string {
    let fieldValue: string = null;
    if (this.gridCurentRowIndex >= 0) {
      if (this.gridRows) {
        fieldValue = this?.gridRows[index]?.get(fieldId)?.value;
      }
    }
    return fieldValue;
  }
  /**
   * Get Field Value
   * @param condition
   * @returns Field Value which may be of any type string, number, json, array etc
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private getFieldValue(condition: UserFormRuleCondition, index?: number): any {
    let fieldValue;
    if (condition.FieldID && this.context?.theForm?.get(condition.FieldID)) {
      if (
        this.context.theForm.get(condition.FieldID) &&
        this.context.theForm?.get(condition.FieldID).value !== null &&
        JSON.stringify(this.context.theForm?.get(condition.FieldID).value)
      ) {
        fieldValue = this.parseFieldValue(this.context.theForm?.get(condition.FieldID).value);
      } else if (
        this.context.theForm.get(condition.FieldID)?.value ||
        typeof this.context.theForm.get(condition.FieldID)?.value === 'boolean'
      ) {
        fieldValue = this.parseFieldValue(this.context.theForm.get(condition.FieldID));
      } else if (this.context.theModel[condition.FieldID]?.value) {
        fieldValue = this.parseFieldValue(this.context.theModel[condition.FieldID]?.value);
      }
    }

    // To address the fields inside a grid and not directly available in this.context.theForm
    else if (condition?.FieldID && !this.context?.theForm?.get(condition.FieldID)) {
      const rawValue = this.getGridFieldValue(condition.FieldID, index);

      // Keep 0, "", false as valid values — only null/undefined become null
      if (rawValue !== null && rawValue !== undefined) {
        fieldValue = this.parseFieldValue(rawValue);
      } else {
        fieldValue = null;
      }

      // Fallback: model visibility
      if (fieldValue === null && !this.context?.theModel?.isVisible.get(condition?.FieldID)) {
        if (this.context?.theModel)
          fieldValue = this.parseFieldValue(this.context?.theModel[condition?.FieldID]);
      }

      // Fallback: raw data (lazy loading case)
      if (fieldValue === null && this.context?.formRawData?.Data) {
        const userFieldData = this.context?.formRawData?.Data.find((d) => d.FieldID === condition?.FieldID);
        if (userFieldData) {
          fieldValue = this.getRawDataFieldValue(condition.FieldID, userFieldData);
        }
      }
    } else if (condition.ApplicationVariableOID) {
      fieldValue = this.getAppVarData(condition.ApplicationVariableOID);
    }
    return this.GenericValue(fieldValue);
  }
  /**
   * Value of a field read from the saved data, shaped like the value its control would give once built.
   * On a deferred User Fields tab the on-load rules can run before formly has created the controls; a single-select
   * control's value is its item value / OID (LogicalValue), not the label (DisplayValue), so comparing the label would
   * make the condition fail on load even though it passes once the control exists.
   * @param fieldID field ID
   * @param userFieldData saved data row of the field
   * @returns the field value
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private getRawDataFieldValue(fieldID: string, userFieldData: UserFormFieldData): any {
    const hasLogicalValue = userFieldData.LogicalValue !== null && userFieldData.LogicalValue !== undefined && userFieldData.LogicalValue !== '';
    switch (this.context?.userFields?.get(fieldID)?.Type) {
      case BaseFieldTypes.SelectSingleFromList:
        if (hasLogicalValue) {
          return userFieldData.LogicalValue;
        }
        break;
      case BaseFieldTypes.SelectSingleFromLookup:
        if (hasLogicalValue) {
          // Lookup LogicalValue is the row OID; keep the raw value if it isn't numeric rather than returning NaN
          const oid = Number(userFieldData.LogicalValue);
          return Number.isNaN(oid) ? userFieldData.LogicalValue : oid;
        }
        break;
    }
    return userFieldData.DisplayValue ?? userFieldData.LogicalValue ?? null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private GenericValue(value: any): any {
    if (typeof value === 'string') {
      switch (value) {
        case 'F':
          return 'Female';
        case 'M':
          return 'Male';
        case 'U':
          return 'Unknown';
        case 'Female':
          return 'Female';
        case 'Male':
          return 'Male';
        case 'Unknown':
          return 'Unknown';
        default:
          return value;
      }
    }
    return value;
  }

  private parseFieldValue(rawValue) {
    if (rawValue?.value || typeof rawValue?.value === 'boolean') {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return rawValue?.value;
    } else if (rawValue?.OID) {
      return Number(rawValue?.OID);
    } else {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return rawValue;
    }
  }

  private getAppVarData(applicationVariableOID: number) {
    let fieldVarData: UserFormFieldData = this.context?.appVarData[applicationVariableOID]?.data;
    if (fieldVarData?.LogicalValue === '#' || fieldVarData?.LogicalValue === '#null') {
      return (fieldVarData.LogicalValue = null);
    } else {
      if (fieldVarData?.DisplayValue === '#' || fieldVarData?.DisplayValue === '#null') {
        return (fieldVarData.DisplayValue = null);
      }
    }
    if (fieldVarData?.LogicalValue) {
      return fieldVarData.LogicalValue;
    } else {
      if (fieldVarData?.DisplayValue) {
        return fieldVarData.DisplayValue;
      }
    }
    // Adding this special check to return the AppVar value (even if it is empty string)
    // for Focus Date based Appvars to meet some of the rules conditions (hasAnyvalue)
    if (this.context.formRawData?.DateOfFocusAppVarOID === applicationVariableOID) {
      return fieldVarData?.DisplayValue;
    }

    let formAppVarValue = this.context.formRawData.Data.find(
      (d) => d.ApplicationVariableOID === applicationVariableOID
    );

    if (formAppVarValue?.LogicalValue) {
      return formAppVarValue.LogicalValue;
    } else {
      if (formAppVarValue?.DisplayValue) {
        return formAppVarValue.DisplayValue;
      } else {
        if (formAppVarValue?.OID) {
          return formAppVarValue.OID;
        } else {
          return null;
        }
      }
    }
  }

  /**
   * Process value
   * @param value value
   * @returns processed value
   */
  processValue(value: UserFormRuleConditionValue) {
    const objectKey = this.getObjectKey(value);
    switch (objectKey) {
      case 'UserEntered':
        if (value.UserEntered === 'True') {
          return true;
        } else if (value.UserEntered === 'False') {
          return false;
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return this.GenericValue(value.UserEntered);
      case 'DictionaryTerm':
        return value.DictionaryTerm.OID;
      case 'FieldID':
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return this.context.theForm.get(value.FieldID)?.value?.value
          ? this.context.theForm.get(value.FieldID)?.value?.value
          : this.context.theForm.get(value.FieldID)?.value;
      case 'AppVar': {
        return this.getAppVarData(value.ApplicationVariableOID);
      }
    }
    return value;
  }

  /**
   * processValues - Get the values for value/field in InList condition
   * @param values - Condition Values
   * @param includeFieldId - switch for whether to include fieldId with the fieldValue for field based value
   * @returns - array of values to compare for InList condition
   */
  private processValues(values: UserFormRuleConditionValue[], includeFieldId = false) {
    let result = [];
    for (let value of values) {
      const objectKey = this.getObjectKey(value);

      switch (objectKey) {
        case 'UserEntered':
          result.push(value.UserEntered);
          break;
        case 'FieldID': {
          // not sure if this works with grid fields. We may need to have a common function
          // for getting field value (we can use it in other palces as well)
          let fieldValue = this.context.theForm.get(value.FieldID)?.value;
          if (Array.isArray(fieldValue)) {
            for (let fValue of fieldValue) {
              if (fValue[value.FieldID]) {
                result.push(
                  includeFieldId ? { fieldValue: fValue[value.FieldID], fieldId: value.FieldID } : fValue[value.FieldID]
                );
              }
              result.push(includeFieldId ? { fieldValue: fValue, fieldId: value.FieldID } : fValue);
            }
          } else {
            result.push(includeFieldId ? { fieldValue, fieldId: value.FieldID } : fieldValue);
          }
          break;
        }
        case 'AppVar': {
          result.push(this.getAppVarData(value.ApplicationVariableOID));
          break;
        }
        default: {
          result.push(value);
        }
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return result;
  }

  /**
   * Get Object Key
   * @param ruleConditionValue
   * @returns
   */
  private getObjectKey(ruleConditionValue: UserFormRuleConditionValue): string {
    let objectKey: string = '';
    switch (ruleConditionValue.ApplicationVariableType) {
      case BaseFieldTypes.TextSingle:
        if (ruleConditionValue.DictionaryTerm) {
          objectKey = 'DictionaryTerm';
        } else if (ruleConditionValue.UserEntered) {
          objectKey = 'UserEntered';
        } else if (ruleConditionValue.ApplicationVariableOID > 0) {
          objectKey = 'AppVar';
        } else {
          objectKey = 'FieldID';
        }
        break;
      default:
        if (ruleConditionValue.ApplicationVariableOID > 0) {
          objectKey = 'AppVar';
        } else {
          objectKey = 'FieldID';
        }
        break;
    }
    return objectKey;
  }

  /**
   * Process action
   * @param action action
   * @param rule Form Rule
   * @param conditionMet If conditions are true
   */
  async processAction(
    action: UserFormRuleAction,
    rule: UserFormRule,
    conditionMet?: boolean,
    index: number = 0,
    isFromOnInit: boolean = true
  ): Promise<RuleAction | void | BsModalRef> {
    switch (action.Action) {
      case RuleAction.ComputeElapsedDate:
        return this.computeElapsedDate(action, index);
      case RuleAction.ComputeElapsedCombo:
        return this.computeElapsedCombo(action, index);
      case RuleAction.ComputeElapsedTime:
        return this.computeElapsedTime(action, index);
      case RuleAction.ComputeComputed:
        return this.computeComputed(action, index);
      case RuleAction.ComputeCategorical:
        return this.computeCategorical(action, index);
      case RuleAction.Visible:
        return this.actionVisible(action, rule.FieldIDsAffected, conditionMet, rule, index);
      case RuleAction.Invisible:
        return this.actionInvisible(action, conditionMet, rule, index);
      case RuleAction.InvisibleAndDelete:
        return this.actionInvisibleAndDelete(action, conditionMet, rule, index);
      case RuleAction.Enable:
        return this.actionEnabled(action, conditionMet, rule, index);
      case RuleAction.Disable:
        return this.actionDisabled(action, conditionMet, rule, index);
      case RuleAction.DisableAndDelete:
        return this.actionDisabledAndDelete(action, conditionMet, rule, index);
      case RuleAction.Mandatory:
        return this.actionMandatory(action, conditionMet, rule, index);
      case RuleAction.NotMandatory:
        return this.actionNotMandatory(action, conditionMet, rule, index);
      case RuleAction.Warning:
        return await this.actionWarning(action, conditionMet, rule, isFromOnInit);
      case RuleAction.PreventSave:
        return await this.actionPreventSave(action, conditionMet, rule);
      case RuleAction.SetValue:
        this.retryActionSetValueWhenControlReady(action, conditionMet, index);
    }
  }

  /**
   * Computes elapsed time
   * @param action action
   */
  private computeElapsedTime(action: UserFormRuleAction, index: number): void {
    let startTime: string = this.getStartValue(action, index);
    let endTime: string = this.getEndValue(action, index);

    let elapsedTime = '';

    if (startTime && endTime) {
      elapsedTime = this.utils.elapsedTime(startTime, endTime, true);
    }

    action.FieldIDs.forEach((fieldID) => {
      let theField = this.getFormControl(fieldID, index);
      if (theField && !this.isGridLastEmptyRowField(fieldID, index)) {
        theField.setValue(elapsedTime);
        theField.markAsPristine();
        this.processRuleByConditionalID(fieldID);
      }
    });
  }

  /**
   * Computes elapsed Date
   * @param action action
   */
  private computeElapsedDate(action: UserFormRuleAction, index?: number): void {
    let startDate: string = this.getStartValue(action, index);
    let endDate: string = this.getEndValue(action, index);

    let elapsedDays = null;

    if (startDate && endDate) {
      elapsedDays = this.utils.calculateDays(startDate, endDate);
    }

    action.FieldIDs.forEach((fieldID) => {
      let theField = this.getFormControl(fieldID, index);
      //in case the field is from the last empty row of grid, don't set the value
      if (theField && !this.isGridLastEmptyRowField(fieldID, index)) {
        theField.setValue(elapsedDays);
        theField.markAsPristine();
        this.processRuleByConditionalID(fieldID);
      }
    });
  }

  /**
   * Computes elapsed Combo
   * @param action action
   */
  private computeElapsedCombo(action: UserFormRuleAction, index?: number): void {
    let startDate: string = this.getStartValue(action, index);
    let endDate: string = this.getEndValue(action, index);

    let elapsedDays = null;

    if (startDate && endDate) {
      elapsedDays = this.utils.elapsedDateTimeFromString(startDate, endDate);
    }

    action?.FieldIDs?.forEach((fieldID) => {
      let theField = this.getFormControl(fieldID, index);
      if (theField && !this.isGridLastEmptyRowField(fieldID, index)) {
        theField.setValue(elapsedDays);
        theField.markAsPristine();
        this.processRuleByConditionalID(fieldID);
      }
    });
  }

  /**
   * compute computed
   * @param action rules action
   */
  private computeComputed(action: UserFormRuleAction, index: number): void {
    if (action?.ComputedFields?.length > 0) {
      let value = null;
      let missingValue = false;
      for (const field of action.ComputedFields) {
        if (field.FieldID) {
          let fieldVal: string;
          if (this.context.theModel.fieldType.get(field.FieldID) === BaseFieldTypes.Categorical) {
            fieldVal = this.context.theModel.categoricalFields.get(field.FieldID)?.value as string;
          } else {
            fieldVal = this.getFormControl(field.FieldID, index)?.value;
          }
          const result = this.getComputeComputedValueFrom(value, fieldVal, field, missingValue);
          value = result.value;
          missingValue = result.missingValue;
        } else if (field.AppVarOID) {
          let appVarVal: string;
          if (this.context.appVarData && this.context.appVarData[field.AppVarOID]?.data) {
            appVarVal = this.context.appVarData[field.AppVarOID].data.LogicalValue ||
              this.context.appVarData[field.AppVarOID].data.DisplayValue;
          }
          const result = this.getComputeComputedValueFrom(value, appVarVal, field, missingValue);
          value = result.value;
          missingValue = result.missingValue;
        }
      }

      if (missingValue || Number.isNaN(value)) {
        value = '';
      } else {
        value = Math.round(value * 1e10) / 1e10;
      }

      action.FieldIDs.forEach((fieldID) => {
        let theField = this.getFormControl(fieldID, index);
        //in case the field is from the last empty row of grid, don't set the value
        if (theField && !this.isGridLastEmptyRowField(fieldID, index)) {
          theField.setValue(value?.toString());
          theField.markAsPristine();
          this.processRuleByConditionalID(fieldID);
        }
      });
    }
  }

  private getStartValue(action: UserFormRuleAction, index?: number): string {
    if (action.StartFieldID && this.getFormControl(action.StartFieldID, index)) {
      return this.getFormControl(action.StartFieldID, index).value as string;
    } else if (action.StartAppVarOID) {
      if (this.context.appVarData && this.context.appVarData[action.StartAppVarOID]?.data) {
        return this.context.appVarData[action.StartAppVarOID].data.DisplayValue as string;
      }
    }
  }

  private getEndValue(action: UserFormRuleAction, index?: number): string {
    if (action.EndFieldID && this.getFormControl(action.EndFieldID, index)) {
      return this.getFormControl(action.EndFieldID, index).value as string;
    } else if (action.EndAppVarOID) {
      if (this.context.appVarData && this.context.appVarData[action.EndAppVarOID]?.data) {
        return this.context.appVarData[action.EndAppVarOID].data.DisplayValue as string;
      }
    }
  }

  /**
   * Gets compute computed value from
   * @param value target field
   * @param source source field
   * @param field field information
   * @param currentMissingValue current state of missingValue flag
   * @returns target value and missingValue flag
   */
  private getComputeComputedValueFrom(value: number, source: string, field: UserFormRuleActionComputedField, currentMissingValue: boolean) {
    let missingValue = currentMissingValue;
    const isSourceMissing = source === null || source === undefined || source === '' || source === 'undefined' || source === 'null';
    if (isSourceMissing) {
      missingValue = true;
    } else if (!missingValue) {
      if (value === null) {
        value = this.getComputeComputedValue(value, source, field);
      } else {
        const calculatedValue = this.getComputeComputedValue(value, source, field);
        value = value + calculatedValue;
      }
    }
    return { value, missingValue };
  }

  /**
   * Gets compute computed value
   * @param target target field
   * @param field field information
   * @returns  returns target value.
   */
  private getComputeComputedValue(target: number, source: string, field: UserFormRuleActionComputedField): number {
    target = Number(this.getNumberFrom(source)) * Number(field.Weight);
    return target;
  }

  /**
   * Gets number from/
   * @param appVarVal contains alpha numeric value
   * @returns number from the alpha numeric value
   */
  private getNumberFrom(appVarVal: string): string {
    const stringVal = String(appVarVal);
    const match = stringVal.match(/-?(\d+\.?\d*|\d*\.\d+)/);
    return match ? match[0] : '0';
  }

  /**
   * compute categorical
   * @param action rules action
   */
  computeCategorical(action: UserFormRuleAction, index: number) {
    if (action?.CategoricalSourceFieldID) {
      let value;
      if (this.context.theModel.fieldType.get(action.CategoricalSourceFieldID) === BaseFieldTypes.Categorical) {
        value = (this.context.theModel.categoricalFields.get(action.CategoricalSourceFieldID)?.value as number) || null;
      } else {
        value = this.getFormControl(action.CategoricalSourceFieldID, index)?.value;
      }
      let categVal: UserFormRuleActionCategoricalValue = null;
      if (value !== null && value !== undefined) {
        if (action.CategoricalValues?.length > 0) {
          if (Number.isNaN(Number(value))) {
            action.CategoricalValues.forEach((range) => {
              if (value === range.Low) {
                categVal = range;
              }
            });
          } else {
            action.CategoricalValues.forEach((range) => {
              if (Number(value) >= Number(range.Low) && Number(value) <= Number(range.High)) {
                categVal = range;
              }
            });
          }
        }
      }
      action.FieldIDs.forEach((fieldID) => {
        let theField = this.getFormControl(fieldID, index);
        if (theField && !this.isGridLastEmptyRowField(fieldID, index)) {
          if (categVal) {
            this.context.theModel.categoricalFields.set(fieldID, {
              label: categVal.Display,
              value: categVal.Coded,
            });
            theField?.setValue(categVal.Display);
          } else {
            this.context.theModel.categoricalFields.delete(fieldID);
            if (this.context.theModel.categoricalFields.get(fieldID)) {
              this.context.theModel.categoricalFields.set(fieldID, null);
            }
            theField?.setValue('');
          }
          this.processRuleByConditionalID(fieldID);
        }
      });
    }
  }

  /**
   * Actions visible
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   */
  actionVisible(
    action,
    affectedIDs: string[] | string,
    conditionMet: boolean,
    rule: UserFormRule,
    index: number
  ): void {
    let actionFields: string[] = [];
    if (action?.FieldIDs) {
      action.FieldIDs.forEach((fieldID) => {
        actionFields.push(fieldID);
        this.context.theModel.isVisible.set(fieldID, conditionMet);
        this.fieldVisibilityChange.next(fieldID);
        this.visibilityTabCheck(fieldID, conditionMet);
        if (this.isMemberOfGrid(fieldID)) {
          this.actionOnGrid(fieldID, conditionMet, action.Action, rule, index, false);
        }
      });
    }

    if (affectedIDs?.length > 0) {
      let affectedFiles = typeof affectedIDs === 'string' ? affectedIDs.split(',') : affectedIDs;
      _each(affectedFiles, (fieldID) => {
        if (!_includes(actionFields, fieldID)) {
          this.visibilityTabCheck(fieldID, conditionMet);
        }
      });
    }
  }

  /**
   * Visibilitys tab check
   * @param fieldID field ID
   * @param isVisible is field visible
   */
  visibilityTabCheck(fieldID: string, isVisible: boolean) {
    this.tabIsVisibleModel.next(this.context.theModel);
    this.applyTabDomVisibility(fieldID, isVisible);
  }

  /**
   * Applies (or re-applies) the show/hide DOM style for a tab header, without emitting
   * tabIsVisibleModel. Split out of visibilityTabCheck so the tab component can re-apply
   * visibility once the (lazily rendered) tabset DOM exists — the rule pass may run before
   * the tab <li> elements are in the DOM, at which point the querySelectorAll below finds
   * nothing and the hide is silently lost. Callers that only need to re-sync the DOM to the
   * model use this method to avoid re-triggering the tabIsVisibleModel subscription (infinite loop).
   * @param fieldID field ID
   * @param isVisible is field visible
   */
  applyTabDomVisibility(fieldID: string, isVisible: boolean) {
    const tabIndex = this.context.theModel.tabList.indexOf(fieldID);
    if (tabIndex > -1) {
      // Array.from converts NodeList to array
      const tabscontrols = Array.from(document.querySelectorAll<HTMLElement>('formly-tab tabset ul li.nav-item'));
      if (tabscontrols?.length > 0) {
        const tab = tabscontrols.find((el) => el.firstElementChild?.id === `tab-${fieldID}-link`);
        if (tab) {
          this.addTabStyle(tab, isVisible ? 'inherit' : 'none');
          this.disableTabParent(tab, isVisible);
        }
      }
    }
  }
  /** Method to check the visibility of each field if it is inside a grid and execute the action on the field based on the rule
   * @param fieldId action field id
   * @param conditionMet boolean
   * @param action RuleAction
   * @param rule UserFormRule
   * @param index index of grid row
   * @param canDelete  boolean flag to delete the value of the field based on the rule
   * @param ruleOnGrid  boolean flag to indicate if the rule Action is on the grid itself. If true, then we don't need
   * to go through the loop of checking grid rows and field inside the grid.
   */
  private gridVisibilityCheckAndAction(
    fieldId: string,
    conditionMet: boolean,
    action: RuleAction,
    rule: UserFormRule,
    index: number = 0,
    canDelete?: boolean,
    ruleOnGrid: boolean = false
  ): void {
    let gridId: string = '';
    if (this.isMemberOfGrid(fieldId)) {
      gridId = this.context.userFields.get(fieldId)?.MemberOf;
    }
    if (gridId && this.context.userFields.get(gridId).Type === BaseFieldTypes.Grid) {
      let fa = this.context.theForm.get(gridId) as UntypedFormArray;
      let shouldEmitVisibilityChange = false;
      fa?.controls.forEach((fg: UntypedFormGroup, _i) => {
        let gridRows = (this.context.theForm.get(gridId) as UntypedFormArray)?.controls as UntypedFormGroup[];
        switch (action) {
          case RuleAction.Enable:
            this.context.theModel.isDisabled.set(fieldId, !conditionMet);
            if (conditionMet) {
              if (rule.OnLoadBehavior === RuleOnLoadBehavior.GridRowBased && gridRows) {
                // If the rule.onLoadBehaviour = RuleOnLoadBehavior.GridRowBased, then we are passing the index of that grid row on which rule is enabled
                this.setGridFieldsState(gridId, index, fieldId, 'disabled', false);
              } else {
                // If the rule.onLoadBehaviour!== RuleOnLoadBehavior.GridRowBased or rule.onLoadBehavior=== Normal which means the rule trigger is on the field outside the grid,
                // then we are validating the rule for each grid row (_i)
                this.setGridFieldsState(gridId, _i, fieldId, 'disabled', false);
              }
            } else {
              if (rule.OnLoadBehavior === RuleOnLoadBehavior.GridRowBased && gridRows) {
                this.setGridFieldsState(gridId, index, fieldId, 'disabled', true);
              } else {
                this.setGridFieldsState(gridId, _i, fieldId, 'disabled', true);
              }
            }
            break;
          case RuleAction.Disable:
          case RuleAction.DisableAndDelete:
            this.context.theModel.isDisabled.set(fieldId, conditionMet);
            if (conditionMet) {
              if (rule.OnLoadBehavior === RuleOnLoadBehavior.GridRowBased && gridRows) {
                if (canDelete) {
                  gridRows[index]?.get(fieldId)?.setValue(null);
                }
                this.setGridFieldsState(gridId, index, fieldId, 'disabled', true);
              } else if (rule.OnLoadBehavior !== RuleOnLoadBehavior.GridRowBased) {
                if (canDelete) {
                  gridRows[_i]?.get(fieldId)?.setValue(null);
                }
                this.setGridFieldsState(gridId, _i, fieldId, 'disabled', true);
              }
            } else {
              if (rule.OnLoadBehavior === RuleOnLoadBehavior.GridRowBased && gridRows) {
                this.setGridFieldsState(gridId, index, fieldId, 'disabled', false);
              } else {
                this.setGridFieldsState(gridId, _i, fieldId, 'disabled', false);
              }
            }
            break;
          case RuleAction.Visible:
            if (!ruleOnGrid) {
              this.context.theModel.isVisible.set(fieldId, conditionMet);
              shouldEmitVisibilityChange = true;
              this.isGridFieldVisibilityChange.next({ gridId, fieldId, action: 'hidden', value: !conditionMet });
            }
            break;
          case RuleAction.InvisibleAndDelete:
          case RuleAction.Invisible:
            if (!ruleOnGrid) {
              this.context.theModel.isVisible.set(fieldId, !conditionMet);
              shouldEmitVisibilityChange = true;
              this.isGridFieldVisibilityChange.next({ gridId, fieldId, action: 'hidden', value: conditionMet });
              if (conditionMet) {
                if (rule.OnLoadBehavior === RuleOnLoadBehavior.GridRowBased && gridRows) {
                  if (canDelete) {
                    gridRows[index]?.get(fieldId)?.setValue(null);
                  }
                } else if (rule.OnLoadBehavior !== RuleOnLoadBehavior.GridRowBased && gridRows) {
                  if (canDelete) {
                    gridRows[_i]?.get(fieldId)?.setValue(null);
                  }
                }
              }
            } else {
              this.context.theModel.isVisible.set(fieldId, !conditionMet);
              shouldEmitVisibilityChange = true;
              if (conditionMet && canDelete) {
                gridRows[_i]?.get(fieldId)?.setValue(null);
              }
            }
            break;
          case RuleAction.Mandatory:
            if (!ruleOnGrid) {
              this.context.theModel.isRequired.set(fieldId, conditionMet);
              this.context.theModel.isMandatory.set(fieldId, conditionMet);

              this.isGridFieldVisibilityChange.next({
                gridId,
                fieldId,
                action: 'mandatory',
                value: conditionMet,
              });
              if (rule.OnLoadBehavior === RuleOnLoadBehavior.GridRowBased) {
                this.setGridFieldsState(gridId, index, fieldId, 'mandatory', conditionMet);
              } else {
                this.setGridFieldsState(gridId, _i, fieldId, 'mandatory', conditionMet);
              }
            } else {
              this.isGridFieldVisibilityChange.next({
                gridId,
                fieldId: gridId,
                action: 'mandatory',
                value: conditionMet,
              });
            }
            break;
          case RuleAction.NotMandatory:
            if (!ruleOnGrid) {
              this.context.theModel.isRequired.set(fieldId, !conditionMet);
              this.context.theModel.isMandatory.set(fieldId, !conditionMet);
              this.isGridFieldVisibilityChange.next({ gridId, fieldId, action: 'mandatory', value: !conditionMet });
              if (rule.OnLoadBehavior === RuleOnLoadBehavior.GridRowBased) {
                this.setGridFieldsState(gridId, index, fieldId, 'mandatory', !conditionMet);
              } else {
                this.setGridFieldsState(gridId, _i, fieldId, 'mandatory', !conditionMet);
              }
            } else {
              this.isGridFieldVisibilityChange.next({
                gridId,
                fieldId: gridId,
                action: 'mandatory',
                value: !conditionMet,
              });
            }
            break;
          default:
            break;
        }
      });
      // Emit visibility change notification once after loop completes (not once per row)
      if (shouldEmitVisibilityChange) {
        this.fieldVisibilityChange.next(fieldId);
      }
      this.context.theForm?.controls[gridId]?.updateValueAndValidity();
    }
  }

  /**
   * Disable the sing tab parent
   * @param tab
   * @param isVisible
   */
  private disableTabParent(tab: Element, isVisible: boolean): void {
    if (tab) {
      // Array.from converts NodeList to array
      let tabs = Array.from(tab?.parentNode?.parentNode?.querySelectorAll<HTMLElement>('tab'));
      if (tabs?.length === 1) {
        this.addTabStyle(tabs[0], isVisible ? 'inherit' : 'none');
      }
    }
  }

  /**
   * Adds tab style
   * @param tab tab control.
   * @param display display property for style.
   */
  addTabStyle(tab: HTMLElement, display: string) {
    if (tab) {
      if (!tab.hasAttribute('style')) {
        tab.setAttribute('style', `display:${display}`);
      } else {
        tab.style.display = display;
      }
    }
  }

  /**
   * Actions invisible
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   * @param rule UserFormRule
   * @param index grid row index
   */
  actionInvisible(action: UserFormRuleAction, conditionMet: boolean, rule: UserFormRule, index: number) {
    if (action?.FieldIDs) {
      action.FieldIDs.forEach((fieldID) => {
        this.context.theModel.isVisible.set(fieldID, !conditionMet);
        this.fieldVisibilityChange.next(fieldID);
        this.visibilityTabCheck(fieldID, !conditionMet);
        //process only for the member fields of Grid, as visble/invisble of grid already been taken care by theModel.isVisible
        if (this.isMemberOfGrid(fieldID)) {
          this.actionOnGrid(fieldID, conditionMet, action?.Action, rule, index, false);
        }
      });
    }
  }

  /**
   * Actions invisible and delete
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   * @param rule UserFormRule
   * @param index grid row index
   */
  actionInvisibleAndDelete(action: UserFormRuleAction, conditionMet: boolean, rule: UserFormRule, index: number) {
    if (action?.FieldIDs) {
      action?.FieldIDs.forEach((fieldID) => {
        const fieldType = this.context.userFields.get(fieldID)?.Type;
        const control = this.context.theForm.get(fieldID);

        const shouldDeleteContainer =
          this.enableInvisibleDeleteFix && (fieldType === BaseFieldTypes.Group || fieldType === BaseFieldTypes.Tab);
        if (conditionMet && (control || shouldDeleteContainer)) {
          try {
            this.deleteElementItems(control, fieldID);
          } catch (error) {
            console.error('[actionInvisibleAndDelete] Error clearing field', fieldID, error);
          }
        }

        // Track visibility state transition to prevent duplicate event emissions
        const wasVisible = this.context.theModel.isVisible.get(fieldID);
        const isBecomingVisible = wasVisible !== true && !conditionMet;

        this.context.theModel.isVisible.set(fieldID, !conditionMet);
        this.fieldVisibilityChange.next(fieldID);
        this.visibilityTabCheck(fieldID, !conditionMet);

        // Emit gridVisible only on the invisible->visible transition, not on every rule pass
        if (this.enableInvisibleDeleteFix && isBecomingVisible && this.isGridFieldVisibilityChange) {
          if (fieldType === BaseFieldTypes.Grid) {
            if (!this.context.theModel[fieldID]) {
              this.context.theModel[fieldID] = [];
            }
            try {
              this.isGridFieldVisibilityChange.next({
                gridId: fieldID,
                fieldId: fieldID,
                action: 'gridVisible',
                value: true
              });
            } catch {
              // Silent catch - event emission is non-critical
            }
          } else if (fieldType === BaseFieldTypes.Tab || fieldType === BaseFieldTypes.Group) {
            // A container becoming visible must re-render any Grids nested inside it
            const containerField = this.context.userFields.get(fieldID);
            if (containerField?.Fields) {
              containerField.Fields.forEach((nestedField) => {
                const nestedFieldType = this.context.userFields.get(nestedField.FieldID)?.Type;
                if (nestedFieldType === BaseFieldTypes.Grid) {
                  if (!this.context.theModel[nestedField.FieldID]) {
                    this.context.theModel[nestedField.FieldID] = [];
                  }
                  try {
                    this.isGridFieldVisibilityChange.next({
                      gridId: nestedField.FieldID,
                      fieldId: nestedField.FieldID,
                      action: 'gridVisible',
                      value: true,
                    });
                  } catch {
                    // Silent catch - event emission is non-critical
                  }
                }
              });
            }
          }
        }

        this.actionOnTab(fieldID, action?.Action, conditionMet);
        if (this.isMemberOfGrid(fieldID)) {
          this.actionOnGrid(fieldID, conditionMet, action?.Action, rule, index, true);
        }
      });
    }
  }

  /**
   * Actions disabled
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   * @param rule UserFormRule
   * @param index grid row index
   */
  actionDisabled(action: UserFormRuleAction, conditionMet: boolean, rule, index: number) {
    if (action?.FieldIDs) {
      action.FieldIDs.forEach((fieldID) => {
        this.context.theModel.isDisabled.set(fieldID, conditionMet);
        this.actionOnTab(fieldID, action?.Action, conditionMet);
        this.actionOnGrid(fieldID, conditionMet, action?.Action, rule, index, false);
        /**
         * Incase for combined datetime, the datetime wrapper considers custom created formcontrol TimeFC to display validations.
         * If TimeFC is disabled, invalid and valid flags yield no results. Causes validation messages to display always.
         * Thus we update the formControl to enable or disable based on the rule
         */
        if (
          this.context.userFields?.get(fieldID)?.Type === BaseFieldTypes?.CombinedDateTime &&
          !this.isMemberOfGrid(fieldID)
        ) {
          if (conditionMet) this.context.theForm?.get(`dt-${fieldID}-time`)?.disable();
          else this.context.theForm?.get(`dt-${fieldID}-time`)?.enable();
        }
      });
    }
  }

  /**
   * Actions disabled and delete
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   * @param rule UserFormRule
   * @param index grid row index
   */
  actionDisabledAndDelete(action: UserFormRuleAction, conditionMet: boolean, rule: UserFormRule, index: number) {
    if (action?.FieldIDs) {
      action.FieldIDs.forEach((fieldID) => {
        this.context.theModel.isDisabled.set(fieldID, conditionMet);
        if (
          conditionMet &&
          this.context.theForm.get(fieldID) &&
          this.context.userFields.get(fieldID)?.Type !== BaseFieldTypes.Grid &&
          !this.isMemberOfGrid(fieldID)
        ) {
          this.deleteElementItems(this.context.theForm.get(fieldID), fieldID);
        }
        this.actionOnGrid(fieldID, conditionMet, action.Action, rule, index, true);
        this.actionOnTab(fieldID, action?.Action, conditionMet);
        /**
         * Incase for combined datetime, the datetime wrapper considers custom created formcontrol TimeFC to display validations.
         * If TimeFC is disabled, invalid and valid flags yield no results. Causes validation messages to display always.
         * Thus we update the formControl to enable or disable based on the rule
         */
        if (
          this.context.userFields?.get(fieldID)?.Type === BaseFieldTypes?.CombinedDateTime &&
          !this.isMemberOfGrid(fieldID)
        ) {
          if (conditionMet) this.context.theForm?.get(`dt-${fieldID}-time`)?.disable();
          else this.context.theForm?.get(`dt-${fieldID}-time`)?.enable();
        }
      });
    }
  }

  private clearFromFormRawDataCache(fieldID: string): void {
    try {
      if (!this.context?.formRawData?.Data) {
        return;
      }

      const existsInCache = this.context.formRawData.Data.some(data => data?.FieldID === fieldID);
      if (!existsInCache) {
        return;
      }

      this.context.formRawData.Data = this.context.formRawData.Data.filter(
        data => data?.FieldID !== fieldID
      );
    } catch {
      // Silent catch - cache clearing is non-critical
    }
  }

  /** Delete items from control on action */
  private deleteElementItems(abstractControl: AbstractControl, fieldId: string, depth: number = 0): void {
    const fieldType = this.context.userFields.get(fieldId)?.Type;

    const maxRecursionDepth = 10;
    if (depth > maxRecursionDepth) {
      return;
    }

    if (fieldType === BaseFieldTypes.Tab || fieldType === BaseFieldTypes.Group) {
      const containerField = this.context.userFields.get(fieldId);
      if (containerField?.Fields) {
        containerField.Fields.forEach((nestedField) => {
          const nestedFieldType = this.context.userFields.get(nestedField.FieldID)?.Type;
          const nestedControl = this.context.theForm.get(nestedField.FieldID);

          // Recurse only for nested TAB/GROUP containers; clear leaf fields inline
          if (nestedFieldType === BaseFieldTypes.Tab || nestedFieldType === BaseFieldTypes.Group) {
            this.deleteElementItems(nestedControl, nestedField.FieldID, depth + 1);
          } else {
            if (
              nestedFieldType === BaseFieldTypes.Grid ||
              nestedFieldType === BaseFieldTypes.TextMultiple
            ) {
              this.context.theModel[nestedField.FieldID] = [];
            } else if (nestedFieldType !== BaseFieldTypes.SelectMultipleFromLookup) {
              // SelectMultipleFromLookup keeps its model so the splice guard below stays reachable
              this.context.theModel[nestedField.FieldID] = null;
            }

            if (this.enableInvisibleDeleteFix) {
              this.clearFromFormRawDataCache(nestedField.FieldID);
            }

            if (nestedControl) {
              if (nestedFieldType === BaseFieldTypes.Grid) {
                const formArray = nestedControl as UntypedFormArray;
                while (formArray.length > 0) {
                  formArray.removeAt(0);
                }
              } else if (nestedFieldType === BaseFieldTypes.TextMultiple) {
                // Keep 1 empty row with cleared contents
                const formArray = nestedControl as UntypedFormArray;
                while (formArray.length > 1) {
                  formArray.removeAt(0);
                }
                const control = formArray.at(0);
                if (control) {
                  const emptyItem = {};
                  Object.keys(control.value).forEach((key) => {
                    control.get(key)?.setValue('');
                    emptyItem[key] = '';
                  });
                  this.context.theModel[nestedField.FieldID] = [emptyItem];
                }
              } else if (nestedFieldType === BaseFieldTypes.SelectMultipleFromLookup) {
                // Keep 1 empty row
                const formArray = nestedControl as UntypedFormArray;
                while (formArray.length > 1) {
                  formArray.removeAt(0);
                  if (this.context.theModel[nestedField.FieldID]?.length > 1) {
                    this.context.theModel[nestedField.FieldID]?.splice(0, 1);
                  }
                }
              } else if (nestedControl instanceof UntypedFormArray) {
                while (nestedControl.length > 0) {
                  nestedControl.removeAt(0);
                }
              } else {
                try {
                  nestedControl.reset(null, { emitEvent: false });
                } catch {
                  (nestedControl as { value: unknown }).value = null;
                }
              }
            }
          }
        });
      }
      return;
    }

    if (abstractControl instanceof UntypedFormArray) {
      if (fieldType === BaseFieldTypes.Grid && abstractControl?.length > 0) {
        //in case of grid removed the last line also as last row control can have values
        while (abstractControl?.length !== 0 && this.context.theModel[fieldId]?.length !== 0) {
          abstractControl.removeAt(0);
          this.context.theModel[fieldId]?.splice(0, 1);
        }
      } else if (fieldType === BaseFieldTypes.TextMultiple && abstractControl?.length > 0) {
        // Remove all but one row
        while (abstractControl.length > 1) {
          abstractControl.removeAt(0);
        }

        // Clear the remaining row and update model
        const control = abstractControl.at(0);
        if (control) {
          const emptyItem = {};
          Object.keys(control.value).forEach(key => {
            control.get(key)?.setValue('');  // Clear form control
            emptyItem[key] = '';              // Build model item
          });
          this.context.theModel[fieldId] = [emptyItem];
        }
      } else if (fieldType === BaseFieldTypes.SelectMultipleFromLookup && abstractControl?.length > 1) {
        while (abstractControl?.length !== 1) {
          abstractControl.removeAt(0);
          if (this.context.theModel[fieldId]?.length !== 1) {
            this.context.theModel[fieldId]?.splice(0, 1);
          }
        }
      }
    } else if (abstractControl && !(abstractControl instanceof UntypedFormArray)) {
      abstractControl.setValue(null);
    }
  }
  /**
   * Actions enabled
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   * @param rule UserFormRule
   * @param index grid row index
   */
  actionEnabled(action: UserFormRuleAction, conditionMet: boolean, rule: UserFormRule, index: number): void {
    if (action?.FieldIDs) {
      action.FieldIDs.forEach((fieldID) => {
        this.context.theModel.isDisabled.set(fieldID, !conditionMet);
        this.actionOnTab(fieldID, action?.Action, conditionMet);
        this.actionOnGrid(fieldID, conditionMet, action?.Action, rule, index, false);
        /**
         * Incase for combined datetime, the datetime wrapper considers custom created formcontrol TimeFC to display validations.
         * If TimeFC is disabled, invalid and valid flags yield no results. Causes validation messages to display always.
         * Thus we update the formControl to enable or disable based on the rule.
         */
        if (
          this.context.userFields?.get(fieldID)?.Type === BaseFieldTypes?.CombinedDateTime &&
          !this.isMemberOfGrid(fieldID)
        ) {
          if (conditionMet) this.context.theForm?.get(`dt-${fieldID}-time`)?.enable();
          else this.context.theForm?.get(`dt-${fieldID}-time`)?.disable();
        }
      });
    }
  }

  /**
   * Set Grid Controls
   * @param gridFieldID
   */
  public setGridControls(gridID, canClearGridControls: boolean = false): void {
    if (canClearGridControls) {
      this.gridRows = null;
    } else {
      if (!this.gridRows && gridID?.length > 0) {
        this.gridRows = (this.context.theForm.get(gridID) as UntypedFormArray)?.controls as UntypedFormGroup[];
      }
    }
  }

  /**
   * Toggle Grid Control Disable
   * @param controls
   * @param conditionMet
   * @param index
   */
  toggleGridControlDisable(controls: HTMLElement[], conditionMet: boolean, index: number): void {
    if (!conditionMet) {
      controls[index].querySelector('input').setAttribute('disabled', 'disabled');
    } else {
      controls[index].querySelector('input').removeAttribute('disabled');
    }
  }
  toggleGridControlHidden(controls: HTMLElement[], conditionMet: boolean, index: number): void {
    if (!conditionMet) {
      controls[index].querySelector('ng-select').setAttribute('hidden', 'true');
    } else {
      controls[index].querySelector('ng-select').removeAttribute('hidden');
    }
  }
  /**
   * Actions mandatory
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   */
  public actionMandatory(action: UserFormRuleAction, conditionMet: boolean, rule: UserFormRule, index: number): void {
    if (action?.FieldIDs) {
      action.FieldIDs.forEach((fieldID) => {
        this.context.theModel.isRequired.set(fieldID, conditionMet);
        this.context.theModel.isMandatory.set(fieldID, conditionMet);
        this.mandatoryStatusChange.next(fieldID);

        this.actionOnGrid(fieldID, conditionMet, action?.Action, rule, index, false);
        this.context.theForm?.controls[`${fieldID}`]?.updateValueAndValidity();
      });
    }
  }

  /**
   * Actions not mandatory
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   */
  public actionNotMandatory(
    action: UserFormRuleAction,
    conditionMet: boolean,
    rule: UserFormRule,
    index: number
  ): void {
    if (action?.FieldIDs) {
      action.FieldIDs.forEach((fieldID) => {
        this.context.theModel.isRequired.set(fieldID, !conditionMet);
        this.context.theModel.isMandatory.set(fieldID, !conditionMet);
        this.mandatoryStatusChange.next(fieldID);
        this.actionOnGrid(fieldID, conditionMet, action?.Action, rule, index, false);
        this.context.theForm?.controls[`${fieldID}`]?.updateValueAndValidity();
      });
    }
  }

  /**
   * Action set value
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   */
  actionSetValue(action: UserFormRuleAction, conditionMet: boolean, index: number) {
    action?.FieldIDs?.forEach((fieldID) => {
      let fieldForm = this.context.theForm?.get(fieldID);

      if (!fieldForm && this?.gridCurentRowIndex >= 0) {
        if (this.gridRows) {
          if (index) {
            fieldForm = this?.gridRows[index]?.get(fieldID);
          } else {
            fieldForm = this?.gridRows[this.gridCurentRowIndex]?.get(fieldID);
          }
        }

        /** Recheck as above condition fails to find the required field in grid.
         * Only applicable for set value rules in grid.
         */
        if (!fieldForm) {
          const memberOf = this.context.userFields?.get(fieldID)?.MemberOf ?? '';
          if (memberOf && this.context.userFields?.get(memberOf)?.Type === 'Grid') {
            fieldForm = (this.context.theForm?.get(memberOf) as FormArray)
              ?.at(index ?? this.gridCurentRowIndex)
              ?.get(fieldID);
          }
        }
      }

      if (fieldForm && !this.isGridLastEmptyRowField(fieldID, index ?? this.gridCurentRowIndex)) {
        if (conditionMet) {
          if (action.DictionaryTerm) {
            switch (this.context.userFields.get(fieldID)?.Type) {
              case BaseFieldTypes.SelectMultipleFromLookup: {
                if (conditionMet && fieldForm instanceof UntypedFormArray && fieldForm.length >= 1) {
                  if (
                    fieldForm.value.findIndex((value) => +value[fieldID]?.OID === +action.DictionaryTerm?.OID) !== -1
                  ) {
                    fieldForm.removeAt(
                      fieldForm.value.findIndex((value) => +value[fieldID]?.OID === +action.DictionaryTerm?.OID)
                    );
                  }
                }

                let val = {};
                val[fieldID] = action.DictionaryTerm;
                val[`${fieldID}Name`] = action.DictionaryTerm.Name;
                let fg: UntypedFormGroup = new UntypedFormGroup({});
                fg.addControl(fieldID, new UntypedFormControl(val[fieldID]));
                fg.addControl(`${fieldID}Name`, new UntypedFormControl(val[`${fieldID}Name`]));
                if (fieldForm instanceof UntypedFormArray && fieldForm.length > 1) {
                  fieldForm.insert(fieldForm.length - 1, fg);
                  this.uiControlCompService.onUIControlValueChange(`${fieldID}Name`, val[fieldID]);
                } else {
                  (fieldForm as UntypedFormArray).insert(0, fg);
                  this.uiControlCompService.onUIControlValueChange(`${fieldID}Name`, val[fieldID]);
                }
                break;
              }
              case BaseFieldTypes.SelectSingleFromLookup: {
                if (+fieldForm.value?.value === +action.DictionaryTerm?.OID) {
                  fieldForm.reset();
                }
                fieldForm.setValue(action.DictionaryTerm);
                break;
              }
              default: {
                if (+fieldForm.value?.value === +action.DictionaryTerm?.OID) {
                  fieldForm.reset();
                }
                fieldForm.setValue({ label: action.DictionaryTerm.Name, value: action.DictionaryTerm.OID });
              }
            }
          } else {
            let value: unknown = action.Value;
            switch (this.context.userFields.get(fieldID)?.Type) {
              case BaseFieldTypes.YesNo:
              case BaseFieldTypes.YesNoBlank:
              case BaseFieldTypes.YesNoNABlank:
              case BaseFieldTypes.YesNoUnknown:
              case BaseFieldTypes.YesNoUnknownBlank: {
                let userField = this.context.userFields.get(fieldID);
                if (
                  userField?.Column >= 0 &&
                  userField?.MemberOf &&
                  this.context.userFields.get(userField?.MemberOf)?.Type === BaseFieldTypes.Grid
                ) {
                  switch (value) {
                    case 'Y':
                      value = { value: 'Y', label: 'Yes' };
                      break;
                    case 'N':
                      value = { value: 'N', label: 'No' };
                      break;
                    case 'NA':
                      value = { value: 'NA', label: 'N/A' };
                      break;
                    case 'U':
                      value = { value: 'U', label: 'Unknown' };
                      break;
                    case '':
                      value = { value: '', label: '' };
                      break;
                  }
                }
                break;
              }
              case BaseFieldTypes.CheckBox: {
                value = value === true || value === 'true' || value === 'True' ? true : false;
                break;
              }
            }
            fieldForm?.setValue(value);
          }
        } else if (fieldForm instanceof FormControl) {
          if (this.context.userFields.get(fieldID)?.Type === BaseFieldTypes.CheckBox) {
            fieldForm?.setValue(
              fieldForm?.value === true || fieldForm?.value === 'true' || fieldForm?.value === 'True' ? true : false
            );
          } else {
            fieldForm?.setValue(fieldForm?.value ?? null);
          }
        }
      }
    });
    if (action?.ApplicationVariableOIDs) {
      if (conditionMet) {
        action?.ApplicationVariableOIDs?.forEach((fieldID) => {
          if (this.context.formRawData.AppVars.findIndex((value) => value.OID === +fieldID) !== -1) {
            this.setCompleted(action?.Value === 'Yes' ? true : false);
          }
        });
      } else {
        action?.ApplicationVariableOIDs?.forEach((fieldID) => {
          if (this.context.formRawData.AppVars.findIndex((value) => value.OID === +fieldID) > -1) {
            this.setCompleted(false);
          }
        });
      }
    }
  }

  private retryActionSetValueWhenControlReady(
    action: UserFormRuleAction,
    conditionMet: boolean,
    index: number,
    retries = 5,
    delay = 100
  ): void {
    const fieldIDs = action?.FieldIDs || [];

    const tryRun = () => {
      // Check if ALL target fields' FormControls actually exist in the form
      // (not just metadata in userFields — dynamically created fields may have metadata
      // but their controls haven't been built yet, causing SetValue to fail silently)
      const allControlsReady = fieldIDs.every((fieldID) => {
        // Check main form
        if (this.context.theForm?.get(fieldID)) {
          return true;
        }

        // Check grid rows if this is a grid-based field
        if (this.gridRows && (this.gridCurentRowIndex >= 0 || index >= 0)) {
          const rowIndex = index ?? this.gridCurentRowIndex;
          if (this.gridRows[rowIndex]?.get(fieldID)) {
            return true;
          }
        }

        // Check grid via MemberOf
        const memberOf = this.context.userFields?.get(fieldID)?.MemberOf;
        if (memberOf && this.context.userFields?.get(memberOf)?.Type === 'Grid') {
          const gridArray = this.context.theForm?.get(memberOf) as FormArray;
          const rowIndex = index ?? this.gridCurentRowIndex;
          if (gridArray?.at(rowIndex)?.get(fieldID)) {
            return true;
          }
        }

        return false;
      });

      if (allControlsReady) {
        this.actionSetValue(action, conditionMet, index);
      } else if (retries > 0) {
        setTimeout(() => {
          retries--;
          tryRun();
        }, delay);
      } else {
        console.warn('actionSetValue not called - target field control(s) not ready after retries:', fieldIDs);
      }
    };

    tryRun();
  }

  /**
   * Actions not mandatory
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   */
  async actionPreventSave(action: UserFormRuleAction, conditionMet: boolean, rule: UserFormRule) {
    if (
      action &&
      conditionMet &&
      rule.EventType === RuleEvent.OnLoadChange &&
      this.warnings.indexOf(action.Message) === -1
    ) {
      this.warnings.push(action.Message);

      return await this.openMessage(null, action.Message, MessageIcon.warning, [
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]);
    } else if (action && conditionMet && rule.EventType === RuleEvent.OnSave) {
      if (action.Action === 'PreventSave') {
        if (this.onPreventSaveWarnings === '') {
          this.onPreventSaveWarnings = action.Message;
        } else if (this.onPreventSaveWarnings?.indexOf(action.Message) === -1) {
          this.onPreventSaveWarnings = this.onPreventSaveWarnings + '<br><br>' + action.Message;
        }
      }
    }
  }

  /**
   * Actions not mandatory
   * @param action rules action
   * @param conditionMet whether the condition check came back true of false
   * @param rule form rule
   * @param isFromOnInit optional flag to indicate if this is being called during ngOnInit
   */
  async actionWarning(
    action: UserFormRuleAction,
    conditionMet: boolean,
    rule: UserFormRule,
    isFromOnInit: boolean = true
  ) {
    if (
      action &&
      conditionMet &&
      rule.EventType === RuleEvent.OnLoadChange &&
      this.warnings.indexOf(action.Message) === -1
    ) {
      this.warnings.push(action.Message);
      // Show warning by default, but suppress if explicitly not from ngOnInit
      if (isFromOnInit) {
        return await this.openMessage(null, action.Message, MessageIcon.warning, [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ]);
      }
    } else if (action && conditionMet && rule.EventType === RuleEvent.OnSave) {
      if (action.Action === 'Warning') {
        if (this.onActionWarnings === '') {
          this.onActionWarnings = action.Message;
        } else if (this.onActionWarnings?.indexOf(action.Message) === -1) {
          this.onActionWarnings = this.onActionWarnings + '<br><br>' + action.Message;
        }
      }
    }
  }
  /* Process the Action Warning Messages and show the message with the warnings*/
  async processActionWarnings() {
    if (this.onActionWarnings && this.onActionWarnings !== '') {
      const messageResults = await this.openMessage(
        'Consider addressing these items before saving',
        this.onActionWarnings,
        MessageIcon.warning,
        [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Save', value: 'save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ]
      );
      if (messageResults?.content?.value === 'save') {
        return;
      } else {
        this.context.canSave = false;
      }
    }
  }
  /* Process the Prevent Save Warning Messages and show the message with the warnings*/
  async processPreventSaveWarnings() {
    this.clearWarnings();
    if (this.onPreventSaveWarnings && this.onPreventSaveWarnings !== '') {
      await this.openMessage('Address these items before saving', this.onPreventSaveWarnings, MessageIcon.error, [
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]);
      this.context.canSave = false;
    }
  }
  /** Open message box with info about status of latest activity
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param buttons is the array of texts and values for the other buttons
   */
  async openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    buttons: ModalResponseButton[]
  ): Promise<BsModalRef> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: buttons,
      },
      'message-dialog'
    );

    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    return new Promise<BsModalRef>((resolve) =>
      this.modalService.onHidden.subscribe(() => {
        this.clearWarnings();
        resolve(this.messageRef);
        setTimeout(() => {
          this.messageRef = null;
        });
      })
    );
  }

  /**
   * Sets validation display status
   * @param displayValidation parameter value
   */
  setValidationDisplayStatus(displayValidation: boolean) {
    this.validationDisplayStatus?.next(displayValidation);
  }

  /**
   * Returns label Style
   * @param formlyTemplateOptions is the instance of FormlyTemplateOptions
   */
  getHelpTextClass(formlyTemplateOptions: FormlyTemplateOptions): string {
    return `${formlyTemplateOptions && formlyTemplateOptions.helpText ? 'label-tool-tip' : ''}`;
  }

  /**
   * Used to set value to the evernt emitter.
   * @param displayValidation
   */
  public setGridTypeValidity(displayValidation: boolean) {
    this.isGridTypeValid.next(displayValidation);
  }

  /**
   * Used to set isCompleted value to the event emitter.
   * @param isCompleted
   */
  public setCompleted(isCompleted: boolean) {
    this.completedStatusSubject.next(isCompleted);
  }

  /**
   * Save functionality should wait until resolve the grid type validation
   * @returns boolean promise.
   */
  public async gridTypeValidateAsync(): Promise<boolean> {
    return await new Promise<boolean>((resolve) =>
      this.isGridTypeValid.subscribe((value) => {
        resolve(value);
      })
    );
  }

  /**
   * getTabMemberFields - Get all the member fields of the Tab
   * @param tabFieldID - Tab ID
   * @returns memberFieldsID as string[]
   */
  public getMemberFields(parentFieldID: string): string[] {
    let memberFieldsID: string[] = [];
    Array.from(this.context.userFields.values())
      .filter((field) => field?.MemberOf === parentFieldID)
      .forEach((field) => {
        //for tab inside tab recursive condition
        const isNestedTab = this.context.theModel.tabList.indexOf(field?.FieldID) > -1;
        const isContainer =
          this.enableContainerMemberRecursion &&
          (field?.Type === BaseFieldTypes.Group || field?.Type === BaseFieldTypes.Grid);
        if (isNestedTab || isContainer) {
          memberFieldsID = [...memberFieldsID, ...this.getMemberFields(field?.FieldID)];
        } else {
          memberFieldsID.push(field?.FieldID);
        }
      });
    return memberFieldsID;
  }

  /** Method to check the take action on Grid Fields
   * @param fieldId action field id
   * @param conditionMet boolean
   * @param action RuleAction
   * @param rule UserFormRule
   * @param index index of grid row
   * @param canDelete  boolean flag to delete the value of the field based on the rule
   */
  private actionOnGrid(
    gridFieldID: string,
    conditionMet: boolean,
    action: RuleAction,
    rule: UserFormRule,
    index: number,
    canDelete: boolean
  ): void {
    if (this.context.userFields.get(gridFieldID)?.Type === BaseFieldTypes.Grid) {
      //if the field itself is a grid, then loop through the grid fields and take action
      this.getMemberFields(gridFieldID).forEach((memberFieldID) => {
        this.gridVisibilityCheckAndAction(memberFieldID, conditionMet, action, rule, index, canDelete, true);
      });
    } else {
      // if the field is inside a grid
      this.gridVisibilityCheckAndAction(gridFieldID, conditionMet, action, rule, index, canDelete);
    }
  }
  /**
   * actionOnTab - Perform action on all control inside tab
   * @param tabFieldID
   * @param tabAction
   * @param conditionMet
   */
  private actionOnTab(tabFieldID: string, tabAction: RuleAction, conditionMet: boolean): void {
    if (this.context.theModel?.tabList.indexOf(tabFieldID) > -1) {
      this.getMemberFields(tabFieldID).forEach((memberFieldID) => {
        switch (tabAction) {
          case RuleAction.Enable:
            this.context.theModel.isDisabled.set(memberFieldID, !conditionMet);
            break;
          case RuleAction.Disable:
            this.context.theModel.isDisabled.set(memberFieldID, conditionMet);
            break;
          case RuleAction.InvisibleAndDelete:
            if (conditionMet && this.context.theForm.get(memberFieldID)) {
              this.deleteElementItems(this.context.theForm.get(memberFieldID), memberFieldID);
              this.context.theModel.isVisible.set(memberFieldID, !conditionMet);
            } else {
              this.context.theModel.isVisible.set(memberFieldID, !conditionMet);
            }
            break;
          case RuleAction.DisableAndDelete:
            this.context.theModel.isDisabled.set(memberFieldID, conditionMet);
            if (conditionMet && this.context.theForm.get(memberFieldID)) {
              this.deleteElementItems(this.context.theForm.get(memberFieldID), memberFieldID);
            }
            break;
          default:
            break;
        }
      });
    }
  }

  private isNullOrDefaultFieldValue(val: unknown, type?: BaseFieldTypes): boolean {
    if (type === BaseFieldTypes.SelectSingleFromLookup && val) {
      return +(val as { OID: number })?.OID === 0;
    }
    return val === null || val === undefined || val === '';
  }
  /** Clear the GridField State values
   * This function is called in user-fields.component on ngOnDestory
   */
  public clearGridFieldState(): void {
    this.gridFieldsState.clear();
  }

  /** returns the tooltip placement for label of formcontrol, in the formgroup(first level only)*/
  public getTooltipPlacement(fieldId: string): string {
    /**This section is used to identify the first elemnt inside a tab and assign its tool-tip position to right */
    let position: string = null;
    Object.keys(this.context?.theForm?.controls).forEach((formControlName) => {
      if (formControlName === fieldId) {
        let formControlData = this.context.theForm.get(formControlName) as ExtendedFormControl;
        let fieldDatas = formControlData?._fields;
        if (fieldDatas?.length) {
          fieldDatas.forEach((fieldData) => {
            if (fieldData?.data?.field?.FirstTabElement) {
              position = 'right';
            }
          });
        }
      }
    });
    /**End */
    if (position !== null) {
      /**If its a first item inside a element then it return righ as its tooltip placement */
      return position;
    } else {
      return Object.keys(this.context?.theForm?.controls).findIndex(
        (formControlName) => formControlName === fieldId
      ) === 0
        ? 'bottom'
        : 'top';
    }
  }
  /**
   * check whether the fieldId is member of grid field
   * @param fieldId fieldid which need to be check
   * @returns true if member of grid
   */
  private isMemberOfGrid(fieldId: string): boolean {
    return this.context.userFields.get(this.context.userFields.get(fieldId)?.MemberOf)?.Type === BaseFieldTypes.Grid;
  }

  /**
   * get the formcontrol object from this.context.theForm
   * @param fieldId fieldId which need to be fetched
   * @param index rowIndex in case the field is inside grid
   * @returns AbstractControl
   */
  private getFormControl(fieldId: string, index?: number): AbstractControl {
    if (this.isMemberOfGrid(fieldId)) {
      return (
        this.context?.theForm?.get(this.context?.userFields?.get(fieldId)?.MemberOf) as UntypedFormArray
      )?.controls[index]?.get(fieldId);
    } else {
      return this.context.theForm?.get(fieldId);
    }
  }

  /**
   * check if the rule action is of computed type and the field is inside the grid
   * @param rule - rule
   * @returns boolean
   */
  private isComputedMemberFieldOfGrid(rule: UserFormRule): boolean {
    return rule.Actions?.every(
      (action) =>
        isComputedRuleAction(action?.Action) && action.FieldIDs.every((fieldID) => this.isMemberOfGrid(fieldID))
    );
  }

  /**
   *isGridLastRowField - check whether the passed fieldId is from last empty row of grid
   * @param fieldId - MemberFieldId of the Grid
   * @param index - rowindex f grid
   * @returns - true if it's field of last empty row of grid
   */
  private isGridLastEmptyRowField(fieldId: string, index: number): boolean {
    if (this.isMemberOfGrid(fieldId)) {
      let gridField = this.context?.theForm?.get(this.context.userFields.get(fieldId)?.MemberOf) as UntypedFormArray;
      //check if it's last row and has no value
      if (gridField?.length > 0 && gridField.length - 1 === index && !hasValue(gridField.at(index).value)) {
        return true;
      }
    }
    //in case it is not field of Grid last row, and other conditions
    return false;
  }

  /** Process setValue rules from user fields data and apply to main form */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processSetValueRules(userFieldsData: any, mainForm: any): void {
    if (!userFieldsData?.Rules) return;

    for (const rule of userFieldsData.Rules) {
      if (rule.Active && rule.Actions && rule.RootCondition) {
        // Use similar condition evaluation logic as rules service
        const conditionsMet = this.evaluateRuleConditions(rule.RootCondition, userFieldsData, mainForm);

        if (conditionsMet) {
          for (const action of rule.Actions) {
            action.Value =
              action.Value !== ''
                ? action.Value
                : action?.DictionaryTerm?.Name || action?.CategoricalValues?.[0]?.Display;
            if (action.Action === 'SetValue' && action.FieldIDs && action.Value) {
              for (const fieldId of action.FieldIDs) {
                let fieldData = userFieldsData.Data?.find((d) => d.FieldID === fieldId);

                // Determine correct LogicalValue based on field type
                let displayValue = action.Value;
                let logicalValue = action.Value;
                let FieldID = fieldId;

                // If action has DictionaryTerm, use OID for LogicalValue and Name for DisplayValue
                if (action.DictionaryTerm) {
                  displayValue = action.DictionaryTerm.Name || action.Value;
                  FieldID = fieldId;
                  logicalValue = String(action.DictionaryTerm.OID || action.Value);
                }

                // If action has CategoricalValues, use Coded for LogicalValue and Display for DisplayValue
                if (action.CategoricalValues && action.CategoricalValues.length > 0) {
                  const categoricalValue = action.CategoricalValues.find((cv) => cv.Display === action.Value);
                  if (categoricalValue) {
                    displayValue = categoricalValue.Display || action.Value;
                    logicalValue = String(categoricalValue.Coded || action.Value);
                    FieldID = fieldId;
                  }
                }

                if (fieldData) {
                  fieldData.DisplayValue = displayValue;
                  fieldData.LogicalValue = logicalValue;
                  fieldData.FieldID = FieldID;
                } else {
                  // Create new field entry if not found
                  if (!userFieldsData.Data) userFieldsData.Data = [];
                  userFieldsData.Data.push({
                    FieldID: fieldId,
                    DisplayValue: displayValue,
                    LogicalValue: logicalValue,
                  });
                }
              }
            }
          }
        }
      }
    }
  }

  /** Evaluate rule conditions similar to rules service */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any
  private evaluateRuleConditions(rootCondition: any, userFieldsData?: any, mainForm?: any): boolean {
    let conditionMet = true;
    if (rootCondition?.Conditions) {
      for (let condition of rootCondition.Conditions) {
        conditionMet = this.processCondition(condition, null);
        if (conditionMet && rootCondition.LogicalOperator === 'Or') {
          break;
        }
        if (!conditionMet && rootCondition.LogicalOperator === 'And') {
          break;
        }
      }
    }
    return conditionMet;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  hasMandatoryField(fields: any[], extScreenData?: any): boolean {
    if (!fields || !Array.isArray(fields)) return false;

    return fields.some((field) => {
      // Check if this field is mandatory and empty
      if (field.Mandatory === true) {
        if (field.Type === 'Grid') {
          // For mandatory Grids, check if the Grid has any rows with data
          // Grid data is stored with child field IDs, not the parent Grid ID
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          const childFieldIDs = field.Fields?.map((f) => f.FieldID) || [];

          if (childFieldIDs.length === 0) {
            // Grid has no child fields defined
            return true;
          }

          // Get all data entries for any of the child fields
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          const gridData = extScreenData?.Data?.filter((d) => childFieldIDs.includes(d.FieldID));

          // If no grid data exists, the mandatory Grid is empty
          if (!gridData || gridData.length === 0) {
            return true;
          }

          // Check if any row has at least one field with a non-empty value
          const hasAnyData = gridData.some((rowData) => {
            const value = rowData.DisplayValue || rowData.LogicalValue;
            return value && value !== '' && value !== '0' &&
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              !(typeof value === 'object' && value && (value as any).OID === 0);
          });

          // If no data found, the mandatory Grid is empty
          if (!hasAnyData) {
            return true;
          }

          // Grid has data, now check if any mandatory fields inside are empty
          return this.hasMandatoryField(field.Fields, extScreenData);
        } else {
          // Check if field has a value in the user fields data
          const fieldData = extScreenData?.Data?.find((d) => d.FieldID === field.FieldID);
          if (!fieldData) return true; // No data means it's empty

          const value = fieldData.DisplayValue || fieldData.LogicalValue;
          const isEmpty =
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            !value || value === '' || value === '0' || (typeof value === 'object' && value && (value as any).OID === 0);

          if (isEmpty) return true; // Mandatory field is empty
        }
      }

      // Recursively check nested fields (for non-mandatory parent containers)
      if (Array.isArray(field.Fields) && this.hasMandatoryField(field.Fields, extScreenData)) {
        return true;
      }

      return false;
    });
  }

  /**
   * getSortedRules - create a copy of rules and sort it as per logic
   * @returns a copy of UserFormRule which is sorted as per logic
   */
  private getSortedRules(): UserFormRule[] {
    //creating a copy as sorting mutate the original array
    let rules: UserFormRule[] = _cloneDeep(this.context?.formRawData?.Rules);
    //sorting based on the count of computedRuleActions, this will move all the computed rules to the starting index of array
    rules.sort((a, b) => this.getComputedRuleActionCount(b) - this.getComputedRuleActionCount(a));
    return rules;
  }

  /**
   * getComputedRuleActionCount - count the computed ruleAction in a rule
   * @param rule UserFormRule
   * @returns count of computed rule action
   */
  private getComputedRuleActionCount(rule: UserFormRule): number {
    return rule?.Actions?.reduce(
      (count: number, action: UserFormRuleAction) => count + (isComputedRuleAction(action?.Action) ? 1 : 0),
      0
    );
  }
  //capture save/submit click action for forms
  setclikedsaveformStatus(formsaveclickedStatus: boolean) {
    this.formsaveclickedStatus?.next(formsaveclickedStatus);
  }

  setclickedcancelformStatus(formcancelclickedStatus: boolean) {
    this.formcancelclickedStatus?.next(formcancelclickedStatus);
  }
}
