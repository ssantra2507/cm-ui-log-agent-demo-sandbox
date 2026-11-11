import { UntypedFormGroup } from '@angular/forms';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { StSummary } from 'src/cm-core/controls/smartrack-condition-builder/condition-adapter';

/**
 * Shared SmarTrack definition sidebar contract (Settings / Rule summary panel in the global sidebar), used by
 * Indicator Definition (STDF) and Worklist / Rule Definition (STDW). The editor publishes the details through
 * `SidebarCommentsService.setSmarTrackDefinitionDetails` and listens to `smartrackDefinitionAction$`.
 */

/** Worklist / Rule Definition (STDW) Settings view — live edits against the editor's Settings group (no Apply/Cancel). */
export interface WorklistSettingsSidebarDetails {
  /** Controls: DefaultFunction, ReferenceDateVar, FollowupDays, FollowupAttribute, SampleRate, RemoveNonQualifiedRules, WorklistDupsOK, AutocompleteWL, Instructions, Note. */
  form: UntypedFormGroup;
  functionCode: string;
  readOnly: boolean;
  showErrors: boolean;
  /** Bumped by a blocked Save: the panel focuses its first invalid field. 0 means nothing to reveal. */
  revealTick: number;
  showAccessFunction: boolean;
  accessFunctionRequired: boolean;
  defaultFunctionFilter: string;
  showReferenceDate: boolean;
  showFollowup: boolean;
  followupAttributeOptions: ISymplRadioGroupOption[];
  followupAttribute: string;
  removeDisabled: boolean;
  dupsDisabled: boolean;
  dupsInvalid: boolean;
  showAutoComplete: boolean;
  showInstructions: boolean;
  secureInstructions: boolean;
  secureOverride: boolean;
  notesMaxLength: number;
  instructionsMaxLength: number;
}

export interface IndicatorSettingsSidebarDetails {
  form: UntypedFormGroup;
  functionCode: string;
  readOnly: boolean;
  showErrors: boolean;
  /** Bumped by a blocked Save: the panel focuses its first invalid field. 0 means nothing to reveal. */
  revealTick: number;
  showAccessFunction: boolean;
  showReferenceDate: boolean;
  showCrosstab: boolean;
  showProvider: boolean;
  showDisplay: boolean;
  showNotes: boolean;
  defaultFunctionFilter: string;
  referenceDateRequired: boolean;
  referenceDateReadOnly: boolean;
  referenceDateRequiredMessage: string;
  displayWhereOptions: ISymplRadioGroupOption[];
  displayWhere: string;
  restrictions: string[];
  restrictionsData: SmarTrackRulesIndicatorRestrictions[];
  canEditRestrictions: boolean;
}

export interface SmarTrackSummarySection {
  heading: string;
  lines: string[];
  emptyText: string;
}

export type SmarTrackDefinitionSidebarDetails =
  | { view: 'settings'; title: string; settings: IndicatorSettingsSidebarDetails }
  | { view: 'rule'; title: string; fieldPrefix: string; summary: StSummary }
  | { view: 'summary'; title: string; sections: SmarTrackSummarySection[]; dividedAfter: number }
  | { view: 'worklist-settings'; title: string; settings: WorklistSettingsSidebarDetails };

export type SmarTrackDefinitionSidebarAction =
  | { type: 'close' }
  | { type: 'restrictions' }
  | { type: 'displayWhere'; value: string }
  | { type: 'restrictionsChanged'; value: SmarTrackRulesIndicatorRestrictions[] }
  | { type: 'navigate'; index: number }
  | { type: 'followupAttribute'; value: string };

