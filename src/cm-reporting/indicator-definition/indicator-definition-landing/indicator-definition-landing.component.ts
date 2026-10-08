import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions, SmarTrackRuleType } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { PillEntity } from 'src/cm-model/core';
import { INDICATOR_CREATE_TYPES } from 'src/cm-model/indicator-definition';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { OpenitemsService } from 'src/cm-services/public-api';

/**
 * Indicator Definition (STDF) landing — 15.10a.
 *
 * Only the Create ▾ menu lives here in this slice. The indicator listing (the legacy "Indicator to Edit:"
 * lookup, Delete Ind.) and opening an existing indicator arrive with 15.10b.
 */
@Component({
  selector: 'cm-indicator-definition-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicator-definition-landing.component.html',
  imports: [CommonModule, FormHeaderComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorDefinitionLandingComponent extends OpenComponent<PillEntity> implements OnInit {
  readonly title = 'Indicator Definition';
  readonly createItems = INDICATOR_CREATE_TYPES.map((t) => ({ key: t.key, text: t.text, icon: t.icon }));
  readonly menuOpen = signal(false);

  private readonly route = inject(ActivatedRoute);
  private readonly patientService = inject(PatientService);
  private functionCode: MidasFunctions = MidasFunctions.STDF;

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
    this.getOrInitializePill({
      Name: this.title,
      Description: '',
      Route: route,
      componentKey: this.functionCode,
    });

    // CF-005: the pill X must close the page.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.saveDataToSessionStorage();
        this.openItemsService.removeItem(this.footerItemIndex);
        void this.router.navigate(['/home']);
      }
    });
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected getDataToStore(): PillEntity {
    return {};
  }

  /** `sympl-contextual-menu (selected)`: `detail` is the item key (an item object on some versions). */
  protected onCreate(event: CustomEvent<unknown>): void {
    const detail = event?.detail as { key?: string } | string | number;
    const key = (typeof detail === 'object' ? detail?.key : `${detail ?? ''}`) as SmarTrackRuleType;
    if (!INDICATOR_CREATE_TYPES.some((t) => t.key === key)) {
      return;
    }
    this.openNew(key);
  }

  /** Opens a new editor pill. The type and a per-click nonce ride the `:OID` path segment. */
  private openNew(type: SmarTrackRuleType): void {
    this.saveDataToSessionStorage();
    const segment = `new-${type}-${++IndicatorDefinitionLandingComponent.createNonce}`;
    void this.router.navigate(['/reporting/indicator-definition', this.functionCode, segment]);
  }
}
