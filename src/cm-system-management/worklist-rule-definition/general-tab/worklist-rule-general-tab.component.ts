import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  input,
  model,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { AbstractControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { DictTerm, MidasFunctions, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { StElapsedDraft } from 'src/cm-core/controls/smartrack-condition-builder/condition-adapter';
import { SmartrackConditionBuilderComponent } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-builder.component';
import { MAX_LENGTH, MONITOR_HELP, MonitorKey } from '../models/worklist-rule-definition.constants';
import { formEventTick, inlineError } from '../models/worklist-rule-definition.form-state';
import { RuleMatrix } from '../models/worklist-rule-definition.matrix';
import { WorklistRuleGeneralTabTestIds } from './worklist-rule-general-tab.testids';

/**
 * Worklist / Rule Definition — **General** tab (legacy `tpGeneral`, `WorklistRuleDefn.vb` L653). Renders a
 * slice of the editor's single reactive form (the `General` group); the parent owns the form, the record and
 * every side effect that needs the rule (monitor reset, module rules, copy), so this tab only raises them.
 *
 * Fields, per the rule matrix ({@link RuleMatrix}): Monitor level (D-7, unselected and required — PO-6), the
 * Module / Multiple / Indicator lookup, Focus (Focus rules), Date/Time + Follow-up after (Elapsed Time), and the
 * conditions on the shared `cm-st-condition-builder` (D-8, `alwaysCustom`, one group level).
 */
@Component({
  selector: 'cm-app-worklist-rule-general-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './worklist-rule-general-tab.component.html',
  styleUrls: ['./worklist-rule-general-tab.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule, SmartrackConditionBuilderComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class WorklistRuleGeneralTabComponent {
  /** Test IDs for e2e testing */
  public readonly testIds = WorklistRuleGeneralTabTestIds;
  protected readonly maxLength = MAX_LENGTH;

  /** The editor's `General` group. */
  readonly form = input.required<FormGroup>();
  readonly matrix = input.required<RuleMatrix>();
  readonly functionCode = input.required<MidasFunctions>();
  readonly monitor = input<MonitorKey | ''>('');
  readonly readOnly = input<boolean>(false);
  readonly submittedInvalid = input<boolean>(false);
  /** `FocusLookup` FilterParameter, `E,P^<userOID>` (legacy L5323). */
  readonly focusFilterParameter = input<string>('');
  /** `MonitorElapsedTimeVars` LookupID, `<SessionID>..<moduleOID>` (legacy L2391). */
  readonly elapsedLookupId = input<string>('');
  /** `SmarTrackDefnFilter` FilterParameter for Copy from (`4` / `5` / `6` by rule type, L2438-2446). */
  readonly copyFromParameter = input<string>('');
  /** Copy from is offered on a new, not-yet-copied rule only (legacy `dicCopyRule` read-only once loaded, L5230). */
  readonly canCopy = input<boolean>(false);
  readonly copiedFromName = input<string>('');
  readonly summaryOpen = input<boolean>(false);

  readonly conditions = model<SmarTrackRulesQualifyingConditions[]>([]);
  readonly drafts = model<Array<StElapsedDraft | null>>([]);
  /** The touched condition fields (`cm-st-condition-builder` `touched`), stored with the pill. */
  readonly touched = model<string[]>([]);

  readonly monitorSelected = output<MonitorKey>();
  readonly moduleChanged = output<DictTerm | null>();
  readonly copyFromSelected = output<DictTerm>();
  readonly conditionsValidity = output<boolean>();
  readonly conditionsEdited = output<void>();
  readonly summaryRequested = output<void>();

  /** The parent reaches the builder for `settled()` / `revealErrors()` / `reveal(index)`. */
  readonly builder = viewChild(SmartrackConditionBuilderComponent);
  private readonly monitorRadios = viewChildren<ElementRef<HTMLInputElement>>('monitorRadio');

  protected control(name: string): AbstractControl | null {
    return this.form()?.get(name) ?? null;
  }

  /**
   * Bumps on every value / status / touched event of the group (Angular's unified `AbstractControl.events`), so the
   * computed errors below follow the reactive form without template-bound methods.
   */
  private readonly formTick = formEventTick(this.form);

  protected readonly monitorHelp = computed(() => {
    const monitor = this.monitor();
    return monitor ? MONITOR_HELP[monitor] : '';
  });

  /**
   * The inline error per General control (CF-001: `cm-text` / `cm-dictionary` do not self-render). A lone
   * `required` error waits for a Save attempt; any other error shows as soon as the field is touched.
   */
  protected readonly errors = computed(() => {
    this.formTick();
    const submitted = this.submittedInvalid();
    const error = (name: string, label: string): string => inlineError(this.control(name), label, submitted);
    return {
      Monitor: error('Monitor', 'Monitor level'),
      Module: error('Module', this.matrix().moduleLabel),
      Focus: error('Focus', 'Focus'),
      ElapsedField: error('ElapsedField', 'Date/Time'),
      ElapsedTime: error('ElapsedTime', 'Follow-up after'),
      // Shown only after a Save attempt: the builder marks the offending rows itself.
      Conditions: submitted ? error('Conditions', 'Conditions') : '',
    };
  });

  /**
   * The checked radio is owned by `monitor()`, not the browser: the click is undone here and the editor's
   * confirmation (D-7) moves the selection through the input. Declining leaves `monitor()` unchanged, so
   * without this the clicked radio would stay checked over the kept data.
   */
  protected onMonitor(key: MonitorKey): void {
    const current = this.monitor();
    this.monitorRadios().forEach(({ nativeElement }) => (nativeElement.checked = nativeElement.value === current));
    if (!this.readOnly() && key !== current) {
      this.monitorSelected.emit(key);
    }
  }

  protected onModule(term: DictTerm | null): void {
    this.moduleChanged.emit(term);
  }

  protected onCopyFrom(term: DictTerm | null): void {
    if (Number(term?.OID) > 0) {
      this.copyFromSelected.emit(term);
    }
  }

  protected onRuleSummary(): void {
    this.summaryRequested.emit();
    (document.activeElement as HTMLElement | null)?.blur();
  }
}
