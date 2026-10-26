import { DictFilter } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import {
  EditableRuleType,
  MONITOR_KEYS,
  MonitorKey,
  RULE_TYPE_FILTER_PARAMETER,
} from './worklist-rule-definition.constants';

/*
 * The rule-type × monitor matrix (engg-task "Business logic notes"), as one pure function so the editor, its
 * tabs, the Settings panel and the specs read the same answer. Carried from the WRD reference branch's
 * component `computed()`s (`moduleVisible`, `moduleLookup`, `elapsedVisible`, …), each anchored to legacy:
 *
 * - Type: **Worklist** has Title, Assignee, Follow-up, Elapsed Time and Instructions; **Focus** has Focus
 *   (mandatory); **Patient Tracking List** has neither (L5310-5410).
 * - Monitor: **Indicator** hides conditions, Reference Date and Follow-up, and disables Send E-mail, VWL and
 *   Remove (L2528-2557); **Elapsed Time** shows Date/Time + Follow-up After and hides Reference Date and
 *   Follow-up (L2584-2610); **Registrant / Encounter** hide Module and disable Appear More Than Once
 *   (L2505-2510, L2353-2354).
 */

export interface ModuleLookup {
  /** A `DictionaryEnum` KEY — `cm-dictionary` resolves `dictionaryList[dictionary]`. */
  dictionary: keyof typeof DictionaryEnum;
  filter: DictFilter | null;
  filterParameter: string;
}

export interface RuleMatrix {
  isWorklist: boolean;
  isFocus: boolean;
  monitorOptions: { key: MonitorKey; text: string }[];
  moduleVisible: boolean;
  moduleLabel: 'Module' | 'Multiple' | 'Indicator';
  moduleLookup: ModuleLookup;
  indicatorDetailsVisible: boolean;
  conditionsVisible: boolean;
  /** Date/Time + Follow-up after: a Worklist rule monitoring Elapsed Time, once a module is chosen. */
  elapsedVisible: boolean;
  referenceDateVisible: boolean;
  followupVisible: boolean;
  assigneeTabVisible: boolean;
  accessFunctionRequired: boolean;
  instructionsVisible: boolean;
  /** Send E-mail is disabled for Monitor = Indicator (L2550). */
  sendEmailDisabled: boolean;
  vwlDisabled: boolean;
  removeDisabled: boolean;
  /** Registrant / Encounter monitors cannot appear more than once. */
  fixedTargetMonitor: boolean;
  recipientsAllowed: boolean;
}

export const ruleMatrix = (type: EditableRuleType | null, monitor: MonitorKey | '', hasModule: boolean): RuleMatrix => {
  const isWorklist = type === 'Worklist';
  const isFocus = type === 'Focus';
  const isIndicator = monitor === 'Indicator';
  const isElapsed = monitor === 'Elapsed Time';
  const parameter = type ? RULE_TYPE_FILTER_PARAMETER[type] : '';
  const moduleVisible = monitor === 'Module' || monitor === 'Multiples' || isIndicator || isElapsed;
  let moduleLookup: ModuleLookup;
  switch (monitor) {
    case 'Multiples':
      moduleLookup = { dictionary: 'SmarTrackTables', filter: DictFilter.SmarTrackDefnMultiples, filterParameter: parameter };
      break;
    case 'Indicator':
      moduleLookup = { dictionary: 'IndicatorToMonitor', filter: null, filterParameter: '' };
      break;
    case 'Elapsed Time':
      moduleLookup = { dictionary: 'MonitorElapsedTimeMods', filter: null, filterParameter: '' };
      break;
    default:
      moduleLookup = { dictionary: 'SmarTrackTables', filter: DictFilter.SmarTrackDefnEpisodes, filterParameter: parameter };
  }
  return {
    isWorklist,
    isFocus,
    // L5215-5219: Elapsed Time is offered for Worklist rules only.
    monitorOptions: MONITOR_KEYS.filter((key) => key !== 'Elapsed Time' || isWorklist).map((key) => ({ key, text: key })),
    moduleVisible,
    moduleLabel: monitor === 'Multiples' ? 'Multiple' : isIndicator ? 'Indicator' : 'Module',
    moduleLookup,
    indicatorDetailsVisible: isIndicator && hasModule,
    conditionsVisible: !!monitor && !isIndicator,
    elapsedVisible: isWorklist && isElapsed && hasModule,
    referenceDateVisible: !isIndicator && !isElapsed,
    followupVisible: isWorklist && !isIndicator && !isElapsed,
    assigneeTabVisible: isWorklist,
    accessFunctionRequired: isWorklist,
    instructionsVisible: isWorklist,
    sendEmailDisabled: isIndicator,
    vwlDisabled: isIndicator,
    removeDisabled: isIndicator,
    fixedTargetMonitor: monitor === 'Registrant' || monitor === 'Encounter',
    recipientsAllowed: !isIndicator,
  };
};
