import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { OpenitemsService, closePillEventData } from 'src/cm-services/app/openitems.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { PillEntity } from 'src/cm-model/public-api';
import { HelpService } from 'src/cm-help/service/help.service';

interface CrystalViewerState extends PillEntity {
  reportInstance?: number;
  reportName?: string;
}

@Component({
  standalone: true,
  selector: 'crystal-viewer',
  templateUrl: './crystal-viewer.component.html',
  styleUrls: ['./crystal-viewer.component.scss'],
})
export class CrystalViewerComponent extends OpenComponent<CrystalViewerState> implements OnInit, OnDestroy {
  public readonly: boolean = true;

  private route = inject(ActivatedRoute);
  protected helpService = inject(HelpService);

  private reportInstance = 0;
  private reportName = '';
  private reportOID = 0;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, null, sessionStorage);
  }

  ngOnInit() {
    this.subscribeToPillClose();
    // Route reuse: same component instance is kept when switching between
    // /reporting/crystalviewer/<n> pills, so ngOnInit doesn't refire.
    // paramMap does — re-bind every switch so the correct pill + iframe shows.
    this.subSink.sink = this.route.paramMap.subscribe((params) => {
      this.reportInstance = Number(params.get('reportInstance')) || 0;
      this.readPayloadMetadata();
      this.initializePill();
      const frame = document.getElementById('crystalViewerFrame') as HTMLIFrameElement;
      if (frame) {
        frame.src = this.resolveViewerUrl();
      }
    });
  }

  public close(): void {}

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('User_Reports');
  }

  protected getDataToStore(): CrystalViewerState {
    return {
      reportInstance: this.reportInstance,
      reportName: this.reportName,
    };
  }

  private readPayloadMetadata(): void {
    const raw =
      this.sessionStorage.getItemAsString(`user-report-parameters|${this.reportInstance}`) ||
      this.sessionStorage.getItemAsString('user-report-parameters');
    if (!raw) {
      return;
    }
    try {
      const payload = JSON.parse(raw) as { name?: string; OID?: number };
      this.reportName = payload?.name || '';
      this.reportOID = payload?.OID || 0;
    } catch {
      // payload will remain empty; the viewer iframe surfaces the real error.
    }
  }

  private initializePill(): void {
    const componentKey = `CRV|${this.reportOID}|${this.reportInstance}`;
    const route = this.reportInstance ? `/reporting/crystalviewer/${this.reportInstance}` : '/reporting/crystalviewer';
    const displayName = this.reportName ? `Crystal Viewer - ${this.reportName}` : 'Crystal Viewer';
    this.getOrInitializePill({
      Name: displayName,
      Description: this.reportName || '',
      Route: route,
      componentKey,
    });
    this.openItemsService.setItemRoute(this.footerItemIndex, route);
  }

  private subscribeToPillClose(): void {
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.sessionStorage.removeItem(`user-report-parameters|${this.reportInstance}`);
        this.purgeSelf();
        this.router.navigate([this.getReturnRoute()]);
      }
    });
  }

  private resolveViewerUrl(): string {
    const href = window.location.href;
    const spaMarker = '/CMAngular/#';
    const idx = href.indexOf(spaMarker);
    const base =
      idx > 0
        ? href.substring(0, idx) + '/CrystalReportsWeb/CrystalReportViewer.aspx'
        : `${window.location.origin}/CrystalReportsWeb/CrystalReportViewer.aspx`;
    return `${base}?instance=${this.reportInstance}`;
  }
}
