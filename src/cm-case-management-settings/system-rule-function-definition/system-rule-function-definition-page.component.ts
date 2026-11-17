import { Component, CUSTOM_ELEMENTS_SCHEMA, HostListener, inject, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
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
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PatientService } from 'src/cm-services/core/patient.service';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  SystemRuleFunctionDefinitionComponent,
  SystemRuleFunctionDefinitionGridStorage,
} from './system-rule-function-definition.component';

interface SystemRuleFunctionDefinitionStorageEntity extends PillEntity {
  Title: string;
  /** The grid's filter, page, and any unsaved checkbox edits, handed off to/from the child component. */
  grid?: SystemRuleFunctionDefinitionGridStorage;
}

@Component({
  selector: 'cm-system-rule-function-definition-page',
  templateUrl: './system-rule-function-definition-page.component.html',
  styleUrls: ['./system-rule-function-definition-page.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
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
  private authenticationService = inject(AuthenticationService);

  /** Handle for the deferred hand-off of stored state to the grid, cleared if the pill closes first. */
  private restoreTimerId: ReturnType<typeof setTimeout> | null = null;

  /**
   * Set once the pill is on its way out. `cancelForm()` purges the stored state, so the save on
   * destroy has to be skipped afterwards or the pill would be written back after being closed.
   */
  private isClosing = false;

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

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.assignDataFromStorage(storedData);
      }
    }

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
    this.isClosing = true;
    this.srfChild?.onCancel();
    // Navigating away destroys the screen, which unlocks on its way out — so the pill's registration is
    // cleared here to stop the footer attempting the same release a second time.
    this.openItemsService.setItemLockId(this.footerItemIndex, 0);
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /**
   * Restores the pill from its stored entity, handing the grid back its filter, page, and any unsaved
   * checkbox edits. Mirrors the pill-entity pattern the other settings screens use.
   */
  private assignDataFromStorage(storedData: SystemRuleFunctionDefinitionStorageEntity): void {
    if (!storedData) {
      return;
    }
    this.title = storedData.Title ?? this.title;
    if (storedData.grid) {
      // The grid is a view child that does not exist yet, so its state is handed over on the next tick.
      this.restoreTimerId = setTimeout(() => {
        this.restoreTimerId = null;
        this.srfChild?.assignDataFromStorage(storedData.grid);
      });
    }
  }

  /**
   * Writes the pill's state to session storage. Skipped once the pill is closing (the state has already
   * been purged) and when the user is logging out, matching the other settings screens.
   */
  private persistState(): void {
    if (this.isClosing || !this.authenticationService.isUserLoggedIn()) {
      return;
    }
    this.saveDataToSessionStorage();
  }

  /** A browser refresh destroys the component without a navigation, so state is flushed here too. */
  @HostListener('window:pagehide') pagehideHandler(): void {
    this.persistState();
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
    this.helpService.loadHelpDocument('');
  }

  protected getDataToStore(): SystemRuleFunctionDefinitionStorageEntity {
    return { Title: this.title, grid: this.srfChild?.getDataToStore() };
  }

  override ngOnDestroy(): void {
    if (this.restoreTimerId !== null) {
      clearTimeout(this.restoreTimerId);
      this.restoreTimerId = null;
    }
    this.persistState();
    super.ngOnDestroy();
  }
}
