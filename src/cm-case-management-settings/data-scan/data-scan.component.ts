import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CriticalEventScanComponent } from '../critical-event-scan/critical-event-scan.component';
import { MissingDataScanComponent } from '../missing-data-scan/missing-data-scan.component';

const TAB_FUNCTION_CODES: Record<string, MidasFunctions> = {
  'Critical Events': 'URCES' as MidasFunctions,
  'Missing Data': 'URMDS' as MidasFunctions,
};

const FUNCTION_CODE_TABS: Record<string, string> = {
  URCES: 'Critical Events',
  URMDS: 'Missing Data',
};

@Component({
  selector: 'cm-data-scan',
  templateUrl: './data-scan.component.html',
  styleUrls: ['./data-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    CriticalEventScanComponent,
    MissingDataScanComponent,
  ],
})
export class DataScanComponent implements OnInit {
  activeTab = 'Critical Events';

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private location: Location
  ) {}

  ngOnInit(): void {
    const functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    if (functionCode && FUNCTION_CODE_TABS[functionCode]) {
      this.activeTab = FUNCTION_CODE_TABS[functionCode];
    }
  }

  onTabSelect(tab: string): void {
    if (!tab || this.activeTab === tab) {
      return;
    }
    this.activeTab = tab;
    const newFunctionCode = TAB_FUNCTION_CODES[tab];
    if (newFunctionCode) {
      this.rewriteURL(newFunctionCode);
    }
  }

  private rewriteURL(newFunctionCode: MidasFunctions): void {
    const currentUrlTree = this.router.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = newFunctionCode;
    this.location.go(this.router.serializeUrl(currentUrlTree));
  }

  saveForm(): void {}

  cancelForm(): void {
    this.router.navigate(['/home']);
  }
}
