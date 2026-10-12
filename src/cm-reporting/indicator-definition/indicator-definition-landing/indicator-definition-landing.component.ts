import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions, SmarTrackRuleType } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FormHeaderComponent } from 'src/cm-core/layout/public_api';
import {
  INDICATOR_CREATE_TYPES,
  IndicatorDefinitionLandingStorageEntity,
  ManualIndicatorDraft,
} from 'src/cm-model/indicator-definition';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { AuthenticationService, OpenitemsService } from 'src/cm-services/public-api';
import { ManualIndicatorModalComponent } from '../manual-indicator-modal/manual-indicator-modal.component';

/**
 * Indicator Definition (STDF) landing — 15.10a.
 *
 * Only the Create ▾ menu lives here in this slice. The indicator listing (the legacy "Indicator to Edit:"
 * lookup) and opening an existing indicator arrive with 15.10b; Delete Ind. is on the editor pill and the modal.
 *
 * Count / Sum / Rate / Days At Risk open an editor pill. Manual Entry opens {@link ManualIndicatorModalComponent}
 * over this pill instead; a modal left open when the pill is switched away from is stored with the pill and
 * reopened on return.
 */
@Component({
  selector: 'cm-indicator-definition-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicator-definition-landing.component.html',
  imports: [CommonModule, FormHeaderComponent, ManualIndicatorModalComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // A browser refresh destroys the page without a navigation, so the open modal's draft is flushed here too.
  host: { '(window:pagehide)': 'persistState()' },
})
export class IndicatorDefinitionLandingComponent
  extends OpenComponent<IndicatorDefinitionLandingStorageEntity>
  implements OnInit
{
  readonly title = 'Indicator Definition';
  readonly createItems = INDICATOR_CREATE_TYPES.map((t) => ({ key: t.key, text: t.text, icon: t.icon }));
  readonly menuOpen = signal(false);

  protected readonly manualOpen = signal(false);
  /** The draft to reopen the modal with after a pill restore; null for a fresh Create. */
  protected readonly manualDraft = signal<ManualIndicatorDraft | null>(null);
  protected functionCode: MidasFunctions = MidasFunctions.STDF;

  private readonly manualModal = viewChild(ManualIndicatorModalComponent);
  private readonly route = inject(ActivatedRoute);
  private readonly patientService = inject(PatientService);
  private readonly authenticationService = inject(AuthenticationService);
  /** Set once the pill is closing: its state is purged and must not be written back. */
  private closing = false;

  /**
   * Per-click nonce for a new editor pill. Static so it survives this component being recreated, and
   * seeded from the clock so it cannot repeat a nonce of a pill restored from session storage after a
   * page reload.
   */
  private static createNonce = Date.now();

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService
  ) {
    super(openItemsService, modalService, router, fieldRulesService);
  }

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.STDF;

    // CF-030: a system-level screen drops any patient a previous pill left in the service.
    this.patientService.clearPatient();

    const route = this.router.url.split('?')[0].split('#')[0];
    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: '',
      Route: route,
      componentKey: this.functionCode,
    });
    const draft = fromStorage ? this.getStoredData()?.manualDraft : null;
    if (draft) {
      this.manualDraft.set(draft);
      this.manualOpen.set(true);
    }

    // CF-005: the pill X must close the page — through the modal's unsaved-changes prompt when it is open.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id !== this.footerItemIndex) {
        return;
      }
      const modal = this.manualOpen() ? this.manualModal() : undefined;
      if (modal && !event.closeDirtyForm) {
        modal.confirmClose().subscribe((closed) => closed && this.closePage());
        return;
      }
      modal?.discard();
      this.closePage();
    });
  }

  override ngOnDestroy(): void {
    this.persistState();
    super.ngOnDestroy();
  }

  /** Skipped once the pill is closing and when the user is logging out, as the other settings screens do. */
  protected persistState(): void {
    if (this.closing || !this.authenticationService.isUserLoggedIn()) {
      return;
    }
    this.saveDataToSessionStorage();
  }

  protected getDataToStore(): IndicatorDefinitionLandingStorageEntity {
    return { manualDraft: this.manualOpen() ? (this.manualModal()?.snapshot() ?? this.manualDraft()) : null };
  }

  /** `sympl-contextual-menu (selected)`: `detail` is the item key (an item object on some versions). */
  protected onCreate(event: CustomEvent<unknown>): void {
    const detail = event?.detail as { key?: string } | string | number;
    const key = (typeof detail === 'object' ? detail?.key : `${detail ?? ''}`) as SmarTrackRuleType;
    if (!INDICATOR_CREATE_TYPES.some((t) => t.key === key)) {
      return;
    }
    if (key === SmarTrackRuleType.ManualIndicator) {
      this.openManual();
      return;
    }
    this.openNew(key);
  }

  protected onManualClosed(): void {
    this.manualOpen.set(false);
    this.manualDraft.set(null);
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.saveDataToSessionStorage();
  }

  /** The pill carries the modal's dirty state, so the footer X and logout prompt for it like any form pill. */
  protected onManualDirtyChange(dirty: boolean): void {
    this.openItemsService.setItemIsDirty(this.footerItemIndex, dirty);
  }

  private openManual(): void {
    if (this.manualOpen()) {
      return;
    }
    this.manualDraft.set(null);
    this.manualOpen.set(true);
  }

  /** Opens a new editor pill. The type and a per-click nonce ride the `:OID` path segment. */
  private openNew(type: SmarTrackRuleType): void {
    this.saveDataToSessionStorage();
    const segment = `new-${type}-${++IndicatorDefinitionLandingComponent.createNonce}`;
    void this.router.navigate(['/reporting/indicator-definition', this.functionCode, segment]);
  }

  private closePage(): void {
    this.closing = true;
    this.manualOpen.set(false);
    this.manualDraft.set(null);
    this.purgeSelf();
    void this.router.navigate(['/home']);
  }
}
