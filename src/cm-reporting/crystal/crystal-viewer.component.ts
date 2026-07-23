import { Component, OnInit, AfterViewInit, OnDestroy } from '@angular/core';
import { HelpService } from 'src/cm-help/service/help.service';

@Component({
  selector: 'crystal-viewer',
  templateUrl: './crystal-viewer.component.html',
  styleUrls: ['./crystal-viewer.component.scss'],
})
export class CrystalViewerComponent implements OnInit, AfterViewInit, OnDestroy {
  public readonly: boolean = true;

  /** class constructor
   * @param helpService is the instance of Help Service.
   */
  constructor(protected helpService: HelpService) {}

  ngOnInit() {
    const crystalViewerFrame = document.getElementById('crystalViewerFrame') as HTMLIFrameElement;
    const baseUrl = window.location.href.substring(0, window.location.href.indexOf('/CMAngular/#'));
    crystalViewerFrame.src = baseUrl + '/CrystalReportsWeb/CrystalReportViewer.aspx';
  }

  ngAfterViewInit() {}

  public close(): void {}

  ngOnDestroy(): void {}
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('User_Reports');
  }
}
