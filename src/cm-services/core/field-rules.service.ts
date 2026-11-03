import { Injectable } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesMessageComponent } from 'src/cm-core/modal/fieldrulesmessage/fieldrulesmessage.component';
import {
  RuleAction,
  RuleEvent,
  RuleOnLoadBehavior,
  RuleOperator,
  UserFormField,
  UserFormForm,
  UserFormRule,
  UserFormRuleAction,
  UserFormRuleCondition,
} from 'projects/cm-midas-api';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';
import { Utilities } from 'src/cm-core/classes/utilities';

export interface RuleDisplayData {
  index: number;
  displayData: string[];
}

export interface RuleField extends UserFormField {
  rulesDisplayData?: Array<RuleDisplayData>;
}

/** Injectable declarator */
@Injectable({
  providedIn: 'root',
})

/** Rules Service declarator */
export class FieldRulesService {
  /** Contains list of Field Names */
  fieldNames = new Map<string, string>();
  /** Contains list of App Variable Names */
  appVarNames = new Map<string, string>();
  /** Contains list of Field Names in Rules */
  fieldInRules = new Map<string, string>();
  /** Contains list of Field Names in Rules Condition */
  fieldInRulesAction = new Map<string, string>();
  /** Contains list of Field Names in Rules Action for Display */
  fieldInRulesActionDisplay = new Map<string, string>();
  /** Contains list of Field Names in Rules Condition */
  fieldInRulesCondition = new Map<string, string>();
  /** Contains list of Field Names in Rules Condition for Display */
  fieldInRulesConditionDisplay = new Map<string, string>();
  /** Contains .Net equivalent line break */
  lineBreak = '</br>';
  /** Contains .Net equivalent tab */
  tab = '&nbsp;&nbsp;';
  /** Contains list of Field Names */
  lineSpacer = '<div style="height:5px; font-size:0pt; "></div>';
  /**
   * Has rules
   */
  private hasRules = new BehaviorSubject<boolean>(false);
  /**
   * Has rules observable
   */
  readonly hasRules$ = this.hasRules.asObservable();

  /**
   * Show rules
   */
  private showRules = new BehaviorSubject<boolean>(false);
  /**
   * Show rules observables
   */
  readonly showRules$ = this.showRules.asObservable();

  /** User Field loaded */
  private userFieldLoaded = new BehaviorSubject<boolean>(null);

  /** UserFieldLoaded Observable */
  readonly userFieldLoaded$ = this.userFieldLoaded.asObservable();

  /** Constructor for rules service used to process user fields rules
   * @param modalService BsModalService - Used to provide modal popups, specifically for MessageComponent
   */
  constructor(protected modalService: BsModalService) {}
  /**
   * Builds Rules Display data
   * @param rawData Raw Data for Rules
   */
  buildRulesDisplay(rawData: UserFormForm): void {
    this.fieldNames = new Map<string, string>();
    this.appVarNames = new Map<string, string>();
    this.fieldInRules = new Map<string, string>();
    this.fieldInRulesAction = new Map<string, string>();
    this.fieldInRulesActionDisplay = new Map<string, string>();
    this.fieldInRulesCondition = new Map<string, string>();
    this.fieldInRulesConditionDisplay = new Map<string, string>();
    if (rawData?.RootField?.Fields?.length > 0) {
      if (rawData.Rules?.length > 0) {
        if (rawData.RootField) {
          this.buildFieldNames(rawData.RootField);
        }
        if (rawData.AppVars?.length > 0) {
          rawData.AppVars.forEach((appVar) => {
            let name = appVar.Name;
            if (appVar.OID && `${appVar.OID}` === '2829') {
              name = `FOCUS ${appVar.Name}:FOCUS ID NUMBER`;
            }
            this.fieldNames.set(`${appVar.OID}`, name);
            this.appVarNames.set(`${appVar.OID}`, name);
          });
        }
        rawData.RootField.Fields.forEach((field) => {
          this.extractRulesFor(field, rawData);
        });
      }
    }
  }

  /**
   * Extracts rules for the field
   * @param field Field information
   * @param rawData raw Data
   */
  extractRulesFor(field: RuleField, rawData: UserFormForm) {
    field.rulesDisplayData = [];
    let ruleIndex = 0;
    rawData.Rules.forEach((rule) => {
      if (
        // A deactivated rule never fires - every execution path in `RulesService` gates on `Active`
        // (`rules.service.ts:345`, `:350`, `:608`, `:624`, `:2929`). Describing one here made the
        // display disagree with the behaviour: it counted towards `hasRules` (so the `Show Field Rules`
        // tools-bar entry appeared) and was listed in the Field Rules modal as though it applied.
        rule?.Active &&
        rule?.FieldIDsAffected?.length > 0 &&
        rule.FieldIDsAffected.split(',') &&
        rule.FieldIDsAffected.split(',').length > 0 &&
        rule.FieldIDsAffected.split(',').indexOf(field.FieldID) > -1
      ) {
        ruleIndex++;
        const ruleData: RuleDisplayData = {
          index: ruleIndex,
          displayData: this.buildRule(rule, field.FieldID, ruleIndex),
        };
        field.rulesDisplayData.push(ruleData);
      }
    });
    if (field?.Fields) {
      field.Fields.forEach((nestedField) => {
        this.extractRulesFor(nestedField, rawData);
      });
    }
  }

  /**
   * Builds Field Names
   * @param field Field
   */
  buildFieldNames(field: UserFormField) {
    if (this.fieldNames && field?.Fields?.length > 0) {
      field.Fields.forEach((item) => {
        this.fieldNames.set(item.FieldID, item.RuleDisplayName);
        this.buildFieldNames(item);
      });
    }
  }
  /**
   * Return Field Names
   * @param fieldId Field ID
   * @param ruleIndex Rule Index
   * @param isAction Is Action
   */
  getFieldNames(fieldId: string, ruleIndex: number, isAction = false) {
    let fieldName = '??? Field name not found';
    if (this.fieldNames?.has(fieldId)) {
      fieldName = this.fieldNames.get(fieldId);
      if (fieldName.endsWith(':')) {
        fieldName = fieldName.substr(0, fieldName.length - 1);
      }
    }
    fieldName = `<span class="default-bold-text">${fieldName}</span>`;
    if (ruleIndex > 0 && fieldId !== null && fieldId !== undefined) {
      switch (isAction) {
        case true:
          if (this.fieldInRulesAction.has(fieldId)) {
            if (!`${this.fieldInRulesAction[fieldId]}`.includes(`,${ruleIndex},`)) {
              this.fieldInRulesAction[fieldId] = `${ruleIndex},`;
              this.fieldInRulesActionDisplay[fieldId] = `${this.fieldInRulesActionDisplay[fieldId]},${ruleIndex}`;
            }
          } else {
            this.fieldInRulesAction.set(fieldId, `,${ruleIndex},`);
            this.fieldInRulesActionDisplay.set(fieldId, `${ruleIndex}`);
          }
          break;
        case false:
          if (this.fieldInRulesCondition.has(fieldId)) {
            if (!`${this.fieldInRulesCondition[fieldId]}`.includes(`,${ruleIndex},`)) {
              this.fieldInRulesCondition[fieldId] = `${ruleIndex},`;
              this.fieldInRulesConditionDisplay[fieldId] = `${this.fieldInRulesConditionDisplay[fieldId]},${ruleIndex}`;
            }
          } else {
            this.fieldInRulesCondition.set(fieldId, `,${ruleIndex},`);
            this.fieldInRulesConditionDisplay.set(fieldId, `${ruleIndex}`);
          }
          break;
      }
    }
    return fieldName;
  }
  /**
   * Returns App Variable Name
   * @param appVarId App Variable ID
   * @param rule Rule
   * @param fieldId Field ID
   * @param ruleIndex Rule Index
   * @param isAction Is Action
   */
  getAppVarName(appVarId: number, rule: UserFormRule, fieldId: string, ruleIndex: number, isAction = false) {
    let appVarName = '???';
    if (appVarId !== null && appVarId !== undefined && this.appVarNames && this.appVarNames.has(`${appVarId}`)) {
      appVarName = this.appVarNames.get(`${appVarId}`);
    }
    if (ruleIndex && ruleIndex > 0 && rule && fieldId !== null && fieldId !== undefined) {
      this.fieldInMultRulesCheck(fieldId, ruleIndex, isAction);
    }
    return `<span class="default-bold-text">${appVarName}</span>`;
  }
  /**
   * Build Rules for Field In Multiple Rules
   * @param fieldId Field ID
   * @param ruleIndex Rule Index
   * @param isAction Is Action
   */
  fieldInMultRulesCheck(fieldId: string, ruleIndex: number, isAction = false) {
    if (fieldId && ruleIndex) {
      switch (isAction) {
        case true:
          if (this.fieldInRulesAction.has(fieldId)) {
            if (!`${this.fieldInRulesAction[fieldId]}`.includes(`,${ruleIndex},`)) {
              this.fieldInRulesAction[fieldId] += `${ruleIndex},`;
              this.fieldInRulesActionDisplay[fieldId] += `,${ruleIndex}`;
            }
          } else {
            this.fieldInRulesAction.set(fieldId, `,${ruleIndex},`);
            this.fieldInRulesActionDisplay.set(fieldId, `${ruleIndex}`);
          }
          break;
      }
      if (this.fieldInRules.has(fieldId)) {
        if (!`${this.fieldInRules[fieldId]}`.includes(`,${ruleIndex},`)) {
          this.fieldInRules[fieldId] += `,${ruleIndex},`;
        }
      } else {
        this.fieldInRules.set(fieldId, `,${ruleIndex},`);
      }
    }
  }
  /**
   * Build Rule display data
   * @param rule Rule
   * @param fieldId Field ID
   * @param ruleIndex Rule Index
   */
  buildRule(rule: UserFormRule, fieldId: string, ruleIndex: number): string[] {
    const actions: string[] = [];
    if (rule && fieldId && ruleIndex) {
      actions.push(
        `<tr ><td valign="top" class="default-bold-text" nowrap>${ruleIndex}.</td><td class="pb-3" >`
      );
      actions.push(...this.buildRuleAction(rule, fieldId, ruleIndex));
      actions.push(...this.buildRuleIfCondition(rule, fieldId, ruleIndex));
      if (rule.OnLoadBehavior && rule.OnLoadBehavior === RuleOnLoadBehavior.DoNotRun) {
        actions.push(
          '<span class="default-invalid-text fst-italic">This rule will only run when the grid cell changes (NOT during OnLoad or OnSave).</span>'
        );
      }
      actions.push('</td></tr>');
    }
    return actions;
  }
  /**
   * Builds rule action for display
   * @param rule Rule
   * @param fieldId Field ID
   * @param ruleIndex Rule Index
   */
  buildRuleAction(rule: UserFormRule, fieldId: string, ruleIndex: number) {
    const action: string[] = [];
    if (rule && rule.Actions && rule.Actions.length > 0 && rule.Actions[0] && rule.Actions[0].Action) {
      const ruleAction = rule.Actions[0];
      switch (`${rule.Actions[0].Action}`) {
        case RuleAction.Warning:
          action.push('A warning message will be displayed: ');
          action.push(ruleAction.Message);
          break;
        case RuleAction.PreventSave:
          action.push('The save will be prevented and an error message will be displayed: ');
          action.push(ruleAction.Message);
          break;
        default: {
          const actionFields = new Map<string, string>();
          actionFields.set(fieldId, this.getFieldNames(fieldId, ruleIndex, true));

          // const UserFormRuleAction = ruleAction;

          if (ruleAction.ApplicationVariableOIDs?.length > 0) {
            ruleAction.ApplicationVariableOIDs.forEach((varOids) => {
              actionFields.set(varOids.toString(), this.getAppVarName(varOids, rule, fieldId, ruleIndex, true));
            });
          }
          if (actionFields.size > 0) {
            let nameIndex = 0;
            let name = '';
            actionFields.forEach((actionField) => {
              let currentName = `${actionField}`;
              if (nameIndex > 0 && actionFields.size > 1) {
                if (nameIndex === actionFields.size - 1) {
                  currentName = ` and ${actionField}`;
                } else {
                  currentName = `, ${actionField}`;
                }
              }
              name = `${name}${currentName}`;
              nameIndex++;
            });
            if (name && name.length > 0) {
              action.push(name);
            }
          }
          action.push(' ');

          action.push(...this.buildFromRuleAction(ruleAction, rule, fieldId, ruleIndex));
          break;
        }
      }
      action.push(...this.ruleEventType(rule));
      action.push('if any of the listed criteria are met:');
      action.push(this.lineSpacer);
    }
    return action;
  }
  /**
   * Adds description for rule action
   * @param ruleAction Rule Action information
   * @param rule Rule information
   * @param fieldId FieldId
   * @param ruleIndex Rule Index
   */
  buildFromRuleAction(
    ruleAction: UserFormRuleAction,
    rule: UserFormRule,
    fieldId: string,
    ruleIndex: number
  ): string[] {
    const action: string[] = [];
    if (ruleAction && rule && fieldId && ruleIndex) {
      switch (`${ruleAction.Action}`) {
        case 'Delete':
          action.push('will be deleted ');
          break;
        case RuleAction.Disable:
          action.push('will be disabled ');
          break;
        case RuleAction.DisableAndDelete:
          action.push('will be disabled and deleted ');
          break;
        case RuleAction.Enable:
          action.push('will be enabled ');
          break;
        case RuleAction.Invisible:
          action.push('will be made invisible ');
          break;
        case RuleAction.InvisibleAndDelete:
          action.push('will be made invisible and deleted ');
          break;
        case RuleAction.Visible:
          action.push('will be made visible ');
          break;
        case RuleAction.Mandatory:
          action.push('will be made mandatory ');
          break;
        case RuleAction.NotMandatory:
          action.push('will be made not mandatory ');
          break;
        case RuleAction.SetValue: {
          let value = '';
          if (ruleAction.Value) {
            switch (ruleAction.Value) {
              case 'Y':
                value = 'Yes';
                break;
              case 'N':
                value = 'No';
                break;
              case 'NA':
                value = 'N/A';
                break;
              case 'U':
                value = 'Unknown';
                break;
            }
          } else if (ruleAction.DictionaryTerm && ruleAction.DictionaryTerm.Name) {
            value = ruleAction.DictionaryTerm.Name;
          }
          action.push(`will be set to the value ${value}`);
          break;
        }
        case RuleAction.ComputeElapsedDate:
        case RuleAction.ComputeElapsedTime:
        case RuleAction.ComputeElapsedCombo:
          action.push(...this.ruleActionComputeElapsed(ruleAction, rule, fieldId, ruleIndex));
          break;
        case RuleAction.ComputeCategorical:
          action.push(...this.ruleActionComputeCategorical(ruleAction, rule, fieldId, ruleIndex));
          break;
        case RuleAction.ComputeComputed:
          action.push(...this.ruleActionComputeComputed(ruleAction, rule, fieldId, ruleIndex));
          break;
      }
    }
    return action;
  }

  /**
   * Adds Rule Action Compute Elapsed description
   * @param ruleAction Rule Action information
   * @param rule Rule information
   * @param fieldId Field Id information
   * @param ruleIndex Rule Index
   */
  ruleActionComputeElapsed(
    ruleAction: UserFormRuleAction,
    rule: UserFormRule,
    fieldId: string,
    ruleIndex: number
  ): string[] {
    const action: string[] = [];
    if (ruleAction && rule && fieldId && ruleIndex) {
      let computedValue = '';
      switch (ruleAction.Action) {
        case RuleAction.ComputeElapsedDate:
          computedValue = 'is an elapsed date field ';
          break;
        case RuleAction.ComputeElapsedTime:
          computedValue = 'is an elapsed time field ';
          break;
        case RuleAction.ComputeElapsedCombo:
          computedValue = 'is an elapsed combined date/time field ';
          break;
      }
      computedValue += 'and will be computed from Start=';
      if (ruleAction?.StartAppVarOID) {
        computedValue += this.getAppVarName(ruleAction.StartAppVarOID, rule, fieldId, ruleIndex, true);
      } else {
        computedValue += this.getFieldNames(ruleAction.StartFieldID, ruleIndex, true);
      }
      computedValue += ' and End = ';

      if (ruleAction?.EndAppVarOID) {
        computedValue += this.getAppVarName(ruleAction.EndAppVarOID, rule, fieldId, ruleIndex, true);
      } else if (ruleAction.EndFieldID) {
        computedValue += this.getFieldNames(ruleAction.EndFieldID, ruleIndex, true);
      }
      action.push(computedValue);
    }
    return action;
  }

  /**
   * Adds rule action compute categorical description
   * @param ruleAction Rule Action information
   * @param rule Rule information
   * @param fieldId Field Id information
   * @param ruleIndex Rule Index
   */
  ruleActionComputeCategorical(
    ruleAction: UserFormRuleAction,
    rule: UserFormRule,
    fieldId: string,
    ruleIndex: number
  ): string[] {
    const action: string[] = [];
    if (ruleAction && rule && fieldId && ruleIndex) {
      let computeCategorical = 'is a categorical field and will be computed from Source Field = ';
      if (ruleAction?.CategoricalSourceAppVarOID) {
        computeCategorical += this.getAppVarName(ruleAction.CategoricalSourceAppVarOID, rule, fieldId, ruleIndex, true);
      } else if (ruleAction.CategoricalSourceFieldID) {
        computeCategorical += this.getFieldNames(ruleAction.CategoricalSourceFieldID, ruleIndex, true);
      }
      action.push(computeCategorical);
    }
    return action;
  }

  /**
   * Adds rule action compute computed description
   * @param ruleAction Rule action information
   * @param rule Rule information
   * @param fieldId Field Id
   * @param ruleIndex Rule Index
   */
  ruleActionComputeComputed(
    ruleAction: UserFormRuleAction,
    rule: UserFormRule,
    fieldId: string,
    ruleIndex: number
  ): string[] {
    const action: string[] = [];
    if (ruleAction && rule && fieldId && ruleIndex) {
      if (ruleAction.ComputedFields) {
        let computeComputed = 'is a computed field and will be computed from ';
        ruleAction.ComputedFields.forEach((computedField) => {
          computeComputed += `${this.lineBreak}${this.tab}${this.tab}Field = `;
          if (computedField) {
            if (computedField.AppVarOID && computedField.AppVarOID > 0) {
              computeComputed += this.getAppVarName(computedField.AppVarOID, rule, fieldId, ruleIndex, true);
            } else if (computedField.FieldID) {
              computeComputed += this.getFieldNames(computedField.FieldID, ruleIndex, true);
            }
            if (computedField.Weight) {
              computeComputed += `, Weight = ${computedField.Weight}`;
            }
            action.push(`${computeComputed}${this.lineBreak}`);
          }
        });
      }
      action.push(`${this.lineBreak}`);
    }
    return action;
  }

  /**
   * Adds Event Type description from rule
   * @param rule rule information
   */
  ruleEventType(rule: UserFormRule): string[] {
    const action: string[] = [];
    if (rule?.EventType) {
      switch (`${rule.EventType}`) {
        case RuleEvent.OnLoadChange:
          action.push(' upon load or change ');
          break;
        case RuleEvent.OnSave:
          action.push(' upon save ');
          break;
      }
    }
    return action;
  }

  /**
   * Builds if condition for rule
   * @param rule Rule
   * @param fieldId Field ID
   * @param ruleIndex Rule Index
   */
  buildRuleIfCondition(rule: UserFormRule, fieldId: string, ruleIndex: number): string[] {
    const action: string[] = [];
    const alwaysApplied = 'This rule will always be applied';
    if (rule) {
      if (rule.RootCondition?.Conditions) {
        action.push('If ');
        action.push(...this.buildRuleCondition(rule.RootCondition, rule, fieldId, ruleIndex));
      }
      if (action.length === 0) {
        action.push(alwaysApplied);
      }
    }
    return action;
  }
  /**
   * Builds rule condition
   * @param ruleCondition Rule condition
   * @param rule Rule
   * @param fieldId Field ID
   * @param ruleIndex Rule Index
   * @param isAction Is Action
   * @param isRoot Is Root
   * @param level Level
   */
  buildRuleCondition(
    ruleCondition: UserFormRuleCondition,
    rule: UserFormRule,
    fieldId: string,
    ruleIndex: number,
    isAction = false,
    level = 0
  ) {
    const action: string[] = [];
    if (ruleCondition) {
      // for (let i = 0; i < level; i++) {
      //   action.push(this.tab);
      // }
      if (ruleCondition.Operator) {
        if (ruleCondition.Operator !== RuleOperator.Group) {
          if (ruleCondition.FieldID) {
            action.push(this.getFieldNames(ruleCondition.FieldID, ruleIndex, isAction));
          } else if (ruleCondition.ApplicationVariableOID && ruleCondition.ApplicationVariableOID > 0) {
            action.push(this.getAppVarName(ruleCondition.ApplicationVariableOID, rule, fieldId, ruleIndex, isAction));
          }
          if (ruleCondition.Operator) {
            let oper = '';
            switch (ruleCondition.Operator) {
              case RuleOperator.Equal:
                oper += ' has a value of ';
                break;
              case RuleOperator.GreaterThan:
                oper += ' is greater than ';
                break;
              case RuleOperator.GreaterThanOrEqual:
                oper += ' is greater than or equal to ';
                break;
              case RuleOperator.HasAnyValue:
                oper += ' has any value ';
                break;
              case RuleOperator.HasNoValue:
                oper += ' has no value ';
                break;
              case RuleOperator.LessThan:
                oper += ' is less than ';
                break;
              case RuleOperator.LessThanOrEqual:
                oper += ' is less than or equal to ';
                break;
              case RuleOperator.NotEqual:
                oper += ' is not equal to ';
                break;
              case RuleOperator.InList:
                oper += ' has value(s) of ';
                break;
              case RuleOperator.NotInList:
                oper += ' does not have value(s) of ';
                break;
            }
            action.push(oper);
          }
          if (ruleCondition?.Values?.length > 0) {
            let valueIndex = 0;
            ruleCondition.Values.forEach((val) => {
              let value = '';
              if (valueIndex > 0) {
                action.push(' or ');
              }
              if (val.FieldID) {
                value = this.getFieldNames(val.FieldID, ruleIndex, isAction);
              } else if (val.ApplicationVariableOID && val.ApplicationVariableOID > 0) {
                value = this.getAppVarName(val.ApplicationVariableOID, rule, fieldId, ruleIndex, isAction);
              } else if (val.UserEntered) {
                value = val.UserEntered;
                switch (value) {
                  case 'Y':
                    value = 'Yes';
                    break;
                  case 'N':
                    value = 'No';
                    break;
                  case 'NA':
                    value = 'N/A';
                    break;
                  case 'U':
                    value = 'Unknown';
                    break;
                }
              } else if (val.DictionaryTerm) {
                if (val.DictionaryTerm.Name) {
                  value = val.DictionaryTerm.Name;
                }
              }
              if (value.trim() === '') {
                value = '<blank>';
              }
              action.push(` ${value}`);
              valueIndex++;
            });
          }
        } else if (ruleCondition?.Conditions?.length > 0) {
          let conditionIndex = 0;
          ruleCondition.Conditions.forEach((con) => {
            if (conditionIndex > 0) {
              if (level > 0) {
                action.push(this.lineBreak);
              }
              if (ruleCondition.LogicalOperator) {
                const ruleConditionText = `${ruleCondition.LogicalOperator}`.toUpperCase();
                if (level === 0) {
                  action.push(`<div style="padding-left:50px;"> ${ruleConditionText} </div>`);
                } else {
                  action.push(` ${ruleConditionText} `);
                }
              }
            }
            action.push(...this.buildRuleCondition(con, rule, fieldId, ruleIndex, isAction, level + 1));
            conditionIndex++;
          });
        }
      }
      if (level === 1) {
        action.push(this.lineSpacer);
      }
    } else {
      action.push('(True)');
    }
    return action;
  }

  /**
   * Sets has rules flag
   * @param rulesExists parameter value
   */
  setHasRules(rulesExists: boolean) {
    this.hasRules.next(rulesExists);
  }

  /**
   * Sets has rules flag
   * @param displayRules parameter value
   */
  setShowRules(displayRules: boolean) {
    this.showRules.next(displayRules);
  }
  /**
   * Sets UserFieldLoaded flag
   * @param userFieldLoaded parameter value
   */
  public setUserFieldLoaded(userFieldLoaded: boolean) {
    this.userFieldLoaded.next(userFieldLoaded);
  }

  /**
   * Checks if Rules exists for the field
   * @param Contains Field Data
   */
  public checkFieldHasRules(fieldData): boolean {
    return (fieldData && fieldData?.rulesDisplayData && fieldData?.rulesDisplayData?.length > 0) === true;
  }

  /**
   * Returns data for rule display
   * @param field Field for generating rules text.
   */
  public displayRuleData(data): void {
    if (data?.rulesDisplayData?.length > 0) {
      if (!data.rulesDisplayDataHTML) {
        let tempData = '';
        data.rulesDisplayData.forEach((ruleDisplayData) => {
          if (ruleDisplayData?.displayData?.length > 0) {
            ruleDisplayData.displayData.forEach((displayData) => {
              tempData += `${displayData}`;
            });
          }
        });
        data.rulesDisplayDataHTML = `<table>${tempData}</table>`;
      }
      const modalOptions = Utilities.getModalOptions<FieldRulesMessageComponent>(
        {
          title: `Field Rules - ${data?.fieldName ?? data?.Prompt ?? data?.Name}`,
          subTitle: `${data?.fieldName ?? data?.Prompt ?? data?.Name}`,
          detailText: data?.rulesDisplayDataHTML,
        },
        'home-settings-modal'
      );
      this.modalService.show(FieldRulesMessageComponent, modalOptions);
    }
  }

  /**
   * Show Hide Field Rule icon
   * @param fieldData Contains Field Data
   */

  public showHideFieldRulesIcon(fieldData): void {
    if (this.checkFieldHasRules(fieldData)) {
      this.setHasRules(true);
    }
  }
}
