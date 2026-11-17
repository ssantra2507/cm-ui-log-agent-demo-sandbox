import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, ElementRef, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RestrictionMultiselectComponent } from 'src/cm-core/controls/restriction-multiselect/restriction-multiselect.component';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { TruncationCheckDirective } from 'src/cm-core/directives/truncation-check.directive';
import { INDICATOR_NOTES_MAX } from 'src/cm-model/indicator-definition';
import {
  IndicatorSettingsSidebarDetails,
  SmarTrackDefinitionSidebarAction,
  SmarTrackDefinitionSidebarDetails,
  SmarTrackSummarySection,
  WorklistSettingsSidebarDetails,
} from 'src/cm-model/smartrack-definition';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { SubSink } from 'subsink';

@Component({
  selector: 'cm-app-smartrack-definition-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    CmCoreModule,
    RestrictionMultiselectComponent,
    SelectFirstInvalidDirective,
    TruncationCheckDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './smartrack-definition-sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './smartrack-definition-sidebar.component.scss',
})
export class SmarTrackDefinitionSidebarComponent implements OnInit, OnDestroy {
  public details: SmarTrackDefinitionSidebarDetails | null = null;
  protected readonly notesMaxLength = INDICATOR_NOTES_MAX;
  protected readonly selectInvalidField = signal(false);

  private readonly subSink = new SubSink();
  private readonly sidebarCommentStatus = inject(SidebarCommentsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private lastRevealTick = 0;

  ngOnInit(): void {
    this.subSink.sink = this.sidebarCommentStatus
      .getSmarTrackDefinitionDetails()
      .subscribe((details: SmarTrackDefinitionSidebarDetails | null) => {
        this.details = details;
        this.scheduleReveal();
      });
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  get settings(): IndicatorSettingsSidebarDetails | null {
    return this.details?.view === 'settings' ? this.details.settings : null;
  }

  get worklistSettings(): WorklistSettingsSidebarDetails | null {
    return this.details?.view === 'worklist-settings' ? this.details.settings : null;
  }

  get rule(): Extract<SmarTrackDefinitionSidebarDetails, { view: 'rule' }> | null {
    return this.details?.view === 'rule' ? this.details : null;
  }

  get sections(): SmarTrackSummarySection[] {
    return this.details?.view === 'summary' ? this.details.sections : [];
  }

  get dividedAfter(): number {
    return this.details?.view === 'summary' ? this.details.dividedAfter : -1;
  }

  act(action: SmarTrackDefinitionSidebarAction): void {
    this.sidebarCommentStatus.requestSmarTrackDefinitionAction(action);
  }

  navigate(index: number, event?: Event): void {
    event?.preventDefault();
    this.act({ type: 'navigate', index });
  }

  onDisplayWhereChange(event: Event): void {
    this.act({ type: 'displayWhere', value: `${(event as CustomEvent<string>)?.detail ?? ''}` });
  }

  onFollowupAttributeChange(event: Event): void {
    this.act({ type: 'followupAttribute', value: `${(event as CustomEvent<string>)?.detail ?? ''}` });
  }

  onRestrictionsChanged(restrictions: SmarTrackRulesIndicatorRestrictions[]): void {
    this.act({ type: 'restrictionsChanged', value: restrictions });
  }

  hasError(name: string): boolean {
    const settings = this.activeForm();
    const control = settings?.form?.get(name);
    return !!control && control.enabled && !!Utilities.hasError(control, settings.showErrors);
  }

  fieldError(name: string, label: string): string {
    if (!this.hasError(name)) {
      return '';
    }
    const control = this.activeForm().form.get(name);
    const settings = this.settings;
    if (settings && name === 'ReferenceDateVar' && control.hasError('required')) {
      return settings.referenceDateRequiredMessage;
    }
    // Worklist Rule Definition shows the short "Required" on every required field (WRD_REQUIRED_MSG).
    if (!settings && control.hasError('required')) {
      return 'Required';
    }
    return `${Utilities.validationError(control, label, true) || ''}`;
  }

  private activeForm(): { form: UntypedFormGroup; showErrors: boolean } | null {
    return this.settings ?? this.worklistSettings;
  }

  private scheduleReveal(): void {
    const tick = (this.settings ?? this.worklistSettings)?.revealTick ?? 0;
    if (tick === this.lastRevealTick) {
      return;
    }
    this.lastRevealTick = tick;
    if (tick) {
      this.selectInvalidField.set(true);
      if (this.worklistSettings?.dupsInvalid) {
        this.focusAppearMoreThanOnce();
      }
    }
  }

  private focusAppearMoreThanOnce(): void {
    setTimeout(() => {
      const box = this.host.nativeElement.querySelector<HTMLElement & { componentOnReady?: () => Promise<unknown> }>(
        '[data-testid="worklist-rule-appear-more-than-once"]'
      );
      if (!box) {
        return;
      }
      void Promise.resolve(box.componentOnReady?.()).then(() => box.querySelector<HTMLElement>('[tabindex="0"]')?.focus());
    });
  }
}
