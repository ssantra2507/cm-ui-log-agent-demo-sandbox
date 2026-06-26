import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, OnDestroy, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';

import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';

import { PillEntity } from 'src/cm-model/core';

@Component({
  selector: 'cm-app-datavision-dashboard',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './datavision-dashboard.component.html',
  styleUrl: './datavision-dashboard.component.scss'
})
export class DatavisionDashboardComponent extends OpenComponent<PillEntity> implements OnInit, OnDestroy {
  private navRouter = inject(Router);

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService = null,
    sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    const pillParams = {
      Name: 'Data Vision',
      Description: 'Dashboard View',
      Route: '/reporting/datavision-dashboard',
      componentKey: 'DVDashboard|0|0|0'
    };

    this.getOrInitializePill(pillParams);
  }

  backToNavigator(): void {
    this.navRouter.navigate(['/reporting/datavision-navigator/RSPRE']);
  }

  protected getDataToStore(): PillEntity | string {
    return { isDirty: false };
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
}
