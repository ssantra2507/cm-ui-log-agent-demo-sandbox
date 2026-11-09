import { DictFilter, DictTerm, SmarTrackEmail } from 'projects/cm-midas-api';
import { MonitorKey } from './worklist-rule-definition.constants';

/*
 * The editor's value shapes. Carried from the WRD reference branch; the form-group typings, the storage
 * entity and the condition-tree logic mode were dropped (the editor now groups its controls per tab, the
 * pill state lives in `src/cm-model/worklist-rule-definition.ts`, and `cm-st-condition-builder` owns the
 * conditions).
 */

/** A `cm-dictionary` value. An empty control holds `{ OID: 0, Name: '', Code: '' }` or `null`. */
export type DictValue = DictTerm | null;

export const hasTerm = (value: DictValue | undefined): boolean => Number(value?.OID) > 0;

export const termOf = (value: DictValue | undefined): DictTerm | null =>
  hasTerm(value) ? { OID: Number(value.OID), Name: value.Name ?? '', Code: value.Code ?? '' } : null;

export interface RecipientRowValue {
  Recipient: DictValue;
  EmailOption: SmarTrackEmail | '';
}

/** Who the worklist is assigned to (D-19: one radio, one lookup). */
export type AssignKind = 'Employee' | 'Provider';

/**
 * The editor's value — one member per legacy control (WorklistRuleDefn.vb designer names in comments). The
 * mapper turns it into `SmarTrackRules` (`buildRulePayload`) and back (`ruleToFormValue`).
 */
export interface RuleFormValue {
  /** txtDescription → `Name` (target "Rule name") */
  Description: string;
  /** txtCode */
  Code: string;
  /** txtIDAs → `WorklistText` (target "Worklist title") */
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
  /** chkActive (target header Activate / Deactivate, D-17) */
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
  /** chkAppearMoreThanOnce → `WorklistDupsOK` (target "Create one entry per qualifying occurrence", D-12) */
  AppearMoreThanOnce: boolean;
  /** chkAutoComplete → `AutocompleteWL` (target label per PO-1, D-13) */
  AutoComplete: boolean;
  /** chkAllowRemove → `RemoveNonQualifiedRules` */
  AllowRemove: boolean;
  /** grdOtherEmailRecipients → `AdditionalEMailRecipients` */
  Recipients: RecipientRowValue[];
  /** Not legacy: `SmarTrackRules.Note`, IRIS `^MIDIC(136,LFN,12)` (D-15, web app only — PO-8). */
  Notes: string;
}

/** The defaults `LoadRule` applies to a brand-new rule (L5306-5308) — Active, Sample Rate 100, Allow Remove. */
export const emptyRuleFormValue = (): RuleFormValue => ({
  Description: '',
  Code: '',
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
  Notes: '',
});

/** Tab names. The Assignee tab exists only for Worklist rules (`TabPageRemove("tpAssignment")`, L5314 / L5358). */
export enum WorklistRuleDefinitionTab {
  General = 'General',
  Assignee = 'Assignee',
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
