import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RestrictionMultiselectComponent } from 'src/cm-core/controls/restriction-multiselect/restriction-multiselect.component';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import {
  INDICATOR_NOTES_MAX,
  IndicatorDefinitionSidebarAction,
  IndicatorDefinitionSidebarDetails,
  IndicatorSettingsSidebarDetails,
  IndicatorSummarySection,
} from 'src/cm-model/indicator-definition';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { SubSink } from 'subsink';
import { TruncationCheckDirective } from 'src/cm-core/directives/truncation-check.directive';

@Component({
  selector: 'cm-app-indicator-definition-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    RestrictionMultiselectComponent,
    SelectFirstInvalidDirective,
    TruncationCheckDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-definition-sidebar.component.html',
  styleUrl: './indicator-definition-sidebar.component.scss',
})
export class IndicatorDefinitionSidebarComponent implements OnInit, OnDestroy {
  public details: IndicatorDefinitionSidebarDetails | null = null;
  protected readonly notesMaxLength = INDICATOR_NOTES_MAX;
  protected readonly selectInvalidField = signal(false);

  private readonly subSink = new SubSink();
  private readonly sidebarCommentStatus = inject(SidebarCommentsService);
  private lastRevealTick = 0;

  ngOnInit(): void {
    this.subSink.sink = this.sidebarCommentStatus
      .getIndicatorDefinitionDetails()
      .subscribe((details: IndicatorDefinitionSidebarDetails | null) => {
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

  get rule(): Extract<IndicatorDefinitionSidebarDetails, { view: 'rule' }> | null {
    return this.details?.view === 'rule' ? this.details : null;
  }

  get sections(): IndicatorSummarySection[] {
    return this.details?.view === 'summary' ? this.details.sections : [];
  }

  get dividedAfter(): number {
    return this.details?.view === 'summary' ? this.details.dividedAfter : -1;
  }

  act(action: IndicatorDefinitionSidebarAction): void {
    this.sidebarCommentStatus.requestIndicatorDefinitionAction(action);
  }

  navigate(index: number, event?: Event): void {
    event?.preventDefault();
    this.act({ type: 'navigate', index });
  }

  onDisplayWhereChange(event: Event): void {
    this.act({ type: 'displayWhere', value: `${(event as CustomEvent<string>)?.detail ?? ''}` });
  }

  onRestrictionsChanged(restrictions: SmarTrackRulesIndicatorRestrictions[]): void {
    this.act({ type: 'restrictionsChanged', value: restrictions });
  }

  hasError(name: string): boolean {
    const settings = this.settings;
    const control = settings?.form?.get(name);
    return !!control && control.enabled && !!Utilities.hasError(control, settings.showErrors);
  }

  fieldError(name: string, label: string): string {
    if (!this.hasError(name)) {
      return '';
    }
    const settings = this.settings;
    const control = settings.form.get(name);
    if (name === 'ReferenceDateVar' && control.hasError('required')) {
      return settings.referenceDateRequiredMessage;
    }
    return `${Utilities.validationError(control, label, true) || ''}`;
  }

  private scheduleReveal(): void {
    const tick = this.settings?.revealTick ?? 0;
    if (tick === this.lastRevealTick) {
      return;
    }
    this.lastRevealTick = tick;
    if (tick) {
      this.selectInvalidField.set(true);
    }
  }
}
