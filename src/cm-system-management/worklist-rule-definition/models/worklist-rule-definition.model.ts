import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { DictFilter, DictTerm, MidasFunctions, SmarTrackEmail, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import { IDEntity, PillEntity } from 'src/cm-model/core';
import { SmarTrackRulesDetail } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { LogicMode } from './condition-tree';
import { EditableRuleType, MonitorKey } from './worklist-rule-definition.constants';

/**
 * `ModuleComponent<T>` entity. Only what the base needs: `OID` / `LockID` for `leavePage` → `cleanupPage`,
 * and `Code` for the STDW access-log case (`modulecomponent.ts` STDW: `GenericID = theData.Code`).
 */
export interface WorklistRuleDefinitionEntity extends IDEntity {
  Code?: string;
  Name?: string;
}

/** A `cm-dictionary` value. An empty control holds `{ OID: 0, Name: '', Code: '' }` or `null`. */
export type DictValue = DictTerm | null;

export const hasTerm = (value: DictValue | undefined): boolean => Number(value?.OID) > 0;

export const termOf = (value: DictValue | undefined): DictTerm | null =>
  hasTerm(value) ? { OID: Number(value.OID), Name: value.Name ?? '', Code: value.Code ?? '' } : null;

export interface RecipientRowValue {
  Recipient: DictValue;
  EmailOption: SmarTrackEmail | '';
}

/** The editor's form value — one control per legacy control (WorklistRuleDefn.vb designer names in comments). */
export interface RuleFormValue {
  /** txtDescription */
  Description: string;
  /** txtCode */
  Code: string;
  /** dicCopyRule */
  CopyFrom: DictValue;
  /** txtIDAs → `WorklistText` */
  Title: string;
  /** cboMonitor */
  Monitor: MonitorKey | '';
  /** dicModule (Module / Multiple / Indicator / Elapsed-time module) */
  Module: DictValue;
  /** dicElapsFld */
  ElapsedField: DictValue;
  /** txtElapsTime */
  ElapsedTime: string;
  /** dicRefDate */
  ReferenceDate: DictValue;
  /** txtSampleRate */
  SampleRate: string;
  /** dicFocus */
  Focus: DictValue;
  /** chkActive */
  Active: boolean;
  /** grdFollowupDate (0,1) */
  FollowupDays: string;
  /** grdFollowupDate (1,1) */
  FollowupAttribute: string;
  /** dicAssignTo → `Reviewer` */
  AssignTo: DictValue;
  /** cboSendEMail → `EMail` */
  SendEmail: SmarTrackEmail;
  /** dicProviderAssignTo → `AssignedToProvider` */
  ProviderAssignTo: DictValue;
  /** cboSendEMailProvider → `SendProviderEmail` */
  SendProviderEmail: SmarTrackEmail;
  /** dicVirtualWL → `VirtualWorklistTarget` */
  VirtualWorklist: DictValue;
  /** dicDefaultFunction → `DefaultFunction` */
  AccessFunction: DictValue;
  /** chkAppearMoreThanOnce → `WorklistDupsOK` */
  AppearMoreThanOnce: boolean;
  /** chkAutoComplete → `AutocompleteWL` */
  AutoComplete: boolean;
  /** chkAllowRemove → `RemoveNonQualifiedRules` */
  AllowRemove: boolean;
  /** grdOtherEmailRecipients → `AdditionalEMailRecipients` */
  Recipients: RecipientRowValue[];
}

export interface RecipientRowControls {
  Recipient: FormControl<DictValue>;
  EmailOption: FormControl<SmarTrackEmail | ''>;
}

export type RecipientRowGroup = FormGroup<RecipientRowControls>;

export interface RuleFormControls {
  Description: FormControl<string>;
  Code: FormControl<string>;
  CopyFrom: FormControl<DictValue>;
  Title: FormControl<string>;
  Monitor: FormControl<MonitorKey | ''>;
  Module: FormControl<DictValue>;
  ElapsedField: FormControl<DictValue>;
  ElapsedTime: FormControl<string>;
  ReferenceDate: FormControl<DictValue>;
  SampleRate: FormControl<string>;
  Focus: FormControl<DictValue>;
  Active: FormControl<boolean>;
  FollowupDays: FormControl<string>;
  FollowupAttribute: FormControl<string>;
  AssignTo: FormControl<DictValue>;
  SendEmail: FormControl<SmarTrackEmail>;
  ProviderAssignTo: FormControl<DictValue>;
  SendProviderEmail: FormControl<SmarTrackEmail>;
  VirtualWorklist: FormControl<DictValue>;
  AccessFunction: FormControl<DictValue>;
  AppearMoreThanOnce: FormControl<boolean>;
  AutoComplete: FormControl<boolean>;
  AllowRemove: FormControl<boolean>;
  Recipients: FormArray<RecipientRowGroup>;
}

export type RuleFormGroup = FormGroup<RuleFormControls>;

/** The defaults `LoadRule` applies to a brand-new rule (L5306-5308) — Active, Sample Rate 100, Allow Remove. */
export const emptyRuleFormValue = (): RuleFormValue => ({
  Description: '',
  Code: '',
  CopyFrom: null,
  Title: '',
  Monitor: '',
  Module: null,
  ElapsedField: null,
  ElapsedTime: '',
  ReferenceDate: null,
  SampleRate: '100',
  Focus: null,
  Active: true,
  FollowupDays: '',
  FollowupAttribute: '',
  AssignTo: null,
  SendEmail: 'No',
  ProviderAssignTo: null,
  SendProviderEmail: 'No',
  VirtualWorklist: null,
  AccessFunction: null,
  AppearMoreThanOnce: false,
  AutoComplete: false,
  AllowRemove: true,
  Recipients: [],
});

/** Tab ids. The Assignment tab exists only for Worklist rules (`TabPageRemove("tpAssignment")`, L5314 / L5358). */
export enum WorklistRuleDefinitionTabId {
  General = 'General',
  Assignment = 'Assignment',
}

/**
 * Module-dependent UI state legacy keeps on its controls rather than in the record (`dicModule_Validated`
 * L2364-2399, `SetAppearMoreThanOnce` L2345-2363, `LoadRule` L5245-5272).
 */
export interface ModuleUiState {
  /** chkAppearMoreThanOnce.Enabled = False */
  appearMoreThanOnceLocked: boolean;
  /** dicDefaultFunction.DictFilter */
  accessFunctionFilter: DictFilter;
}

export const defaultModuleUiState = (): ModuleUiState => ({
  appearMoreThanOnceLocked: false,
  accessFunctionFilter: 'SmarTrackDefnDefaultFunctions',
});

/**
 * Last accepted value of the fields legacy validates on leave (`txtX.Tag`): a blur re-checks only when the
 * value differs from it, and a rejected value is reverted to it.
 */
export interface FieldTags {
  description: string;
  code: string;
  title: string;
  assignTo: string;
  providerAssignTo: string;
}

export const emptyFieldTags = (): FieldTags => ({ description: '', code: '', title: '', assignTo: '', providerAssignTo: '' });

/** Pill state (session storage). */
export interface WorklistRuleDefinitionStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  /** Saved rule OID, `0` for a new rule or before a rule is chosen. */
  ruleOid: number;
  /** `null` until a rule is chosen or a New Rule type is picked. */
  ruleType: EditableRuleType | null;
  /** The code reserved through `getassignedcode` and not yet saved (`msAutoNo`). */
  autoCode: string;
  lockId: number;
  lockMessage: string;
  lockMessageShown: boolean;
  readOnly: boolean;
  /** Only for an unsaved rule (a saved one is re-read on restore). */
  baseRule: SmarTrackRulesDetail | null;
  draft: RuleFormValue | null;
  conditions: SmarTrackRulesQualifyingConditions[];
  logicMode: LogicMode;
  instructions: string;
  tags: FieldTags;
  moduleUi: ModuleUiState;
  activeTabId: WorklistRuleDefinitionTabId;
  accessLogged: boolean;
  accessFunctionMandatoryOnClose: boolean;
  draftDirty: boolean;
  secureInstructions: boolean;
}
