import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/core';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PatientService } from 'src/cm-services/core/patient.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { SystemRuleFunctionDefinitionComponent } from './system-rule-function-definition.component';

interface SystemRuleFunctionDefinitionStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-system-rule-function-definition-page',
  templateUrl: './system-rule-function-definition-page.component.html',
  styleUrls: ['./system-rule-function-definition-page.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, AlloyFormsModule, SystemRuleFunctionDefinitionComponent],
})
export class SystemRuleFunctionDefinitionPageComponent
  extends OpenComponent<SystemRuleFunctionDefinitionStorageEntity>
  implements OnInit, OnDestroy
{
  @ViewChild(SystemRuleFunctionDefinitionComponent) srfChild: SystemRuleFunctionDefinitionComponent;

  title = 'System Rule Definition';
  functionCode: MidasFunctions;

  private patientService = inject(PatientService);
  private helpService = inject(HelpService);

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private location: Location
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = 'SRF' as MidasFunctions;

    // System-settings page — clear any patient context carried over from another
    // pill (e.g. Concurrent Review) so its patient banner does not bleed in on return.
    this.patientService.clearPatient();

    const moduleFunction = CMFunctionsTree.SystemRuleFunctionDefinition;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);

    this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });

    // Keep location in sync — no-op reference to silence unused warnings if any
    void this.location;
    void this.route;
  }

  /**
   * Records the lock the screen read on the pill. The footer unlocks a pill's record when it is closed,
   * so registering it here covers the close of a pill that is not the page currently on screen.
   */
  onLockAcquired(lockID: number): void {
    this.openItemsService.setItemLockId(this.footerItemIndex, lockID);
  }

  cancelForm(): void {
    this.srfChild?.onCancel();
    // Navigating away destroys the screen, which unlocks on its way out — so the pill's registration is
    // cleared here to stop the footer attempting the same release a second time.
    this.openItemsService.setItemLockId(this.footerItemIndex, 0);
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  saveForm(): void {
    this.subSink.sink = this.srfChild?.onSave().subscribe();
  }

  /** Closes only once the save is confirmed and persisted — a cancelled confirmation keeps the pill open. */
  saveAndCloseForm(): void {
    this.subSink.sink = this.srfChild?.onSave().subscribe((saved) => {
      if (saved) {
        this.cancelForm();
      }
    });
  }

  loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('HCMSystemRuleDefinition_SRF');
  }

  protected getDataToStore(): SystemRuleFunctionDefinitionStorageEntity {
    return { Title: this.title };
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
  }
}
