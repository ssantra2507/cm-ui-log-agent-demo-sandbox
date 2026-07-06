import { Injectable, inject } from '@angular/core';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';

export interface ActionButton {
  id: string;
  label: string;
  icon: string;
}

@Injectable({
  providedIn: 'root'
})
export class DatavisionActionVisibilityService {
  private authService = inject(AuthenticationService);

  private readonly ACTION_BUTTONS: Record<string, ActionButton> = {
    'indicator-graph': { id: 'indicator-graph', label: 'Indicator graph', icon: 'si-bar-chart-3' },
    'report-toolpack': { id: 'report-toolpack', label: 'Report toolpack', icon: 'si-package' },
    'report-data-transfer': { id: 'report-data-transfer', label: 'Data transfer (Excel)', icon: 'si-file-spreadsheet' },
    'measure-definition': { id: 'measure-definition', label: 'Measure definition (PDF)', icon: 'si-file-bar-chart' },
    'indicator-profile': { id: 'indicator-profile', label: 'Indicator profile', icon: 'si-clipboard-edit' },
    'detail-profile': { id: 'detail-profile', label: 'Detail profile', icon: 'si-clipboard-list' },
    'comparative-reports': { id: 'comparative-reports', label: 'Comparative reports', icon: 'si-file-bar-chart-2' },
    'radar-graph': { id: 'radar-graph', label: 'Radar graph', icon: 'si-radar' },
    'zynx-database': { id: 'zynx-database', label: 'Zynx database', icon: 'si-database' },
    'dvstandard-reports': { id: 'dvstandard-reports', label: 'DataVision standard reports', icon: 'si-bar-chart' }
  };

  /**
   * Get visible actions for a selected node based on level and conditions
   */
  getVisibleActions(node: DatavisionNode | null): ActionButton[] {
    if (!node) {
      return [];
    }

    const actions: ActionButton[] = [];
    const level = node.Level?.toUpperCase()?.trim() || '';
    const hasDVRAccess = this.hasUserDVRAccess();

    // Match level - handle both camelCase API values and single letters
    if (level === 'TOP' || level === 'T') {
      return [];
    } else if (level === 'CLINICALTOPIC' || level === 'CLINICAL TOPIC' || level === 'C') {
      // Zynx Database when Anchor (Indicator.Code) is non-empty
      if (node.Indicator?.Code) {
        actions.push(this.ACTION_BUTTONS['zynx-database']);
      }
    } else if (level === 'EXTENDEDTOPIC' || level === 'EXTENDED TOPIC' || level === 'E') {
      actions.push(this.ACTION_BUTTONS['indicator-profile']);
    } else if (level === 'PROFILE' || level === 'P') {
      // Indicator Profile + Detail Profile (when DocumentCode != "MDC")
      if (node.DocumentCode !== 'MDC') {
        actions.push(this.ACTION_BUTTONS['indicator-profile']);
        actions.push(this.ACTION_BUTTONS['detail-profile']);
      }
      // Radar Graph (when Indicator.Code starts with "CME" AND has DVR access)
      if (hasDVRAccess && node.Indicator?.Code?.startsWith('CME')) {
        actions.push(this.ACTION_BUTTONS['radar-graph']);
      }
      // Comparative Reports (when DocumentCode starts with "ICD" or "MDC" AND has DVR access)
      if (hasDVRAccess && (node.DocumentCode?.startsWith('ICD') || node.DocumentCode?.startsWith('MDC'))) {
        actions.push(this.ACTION_BUTTONS['comparative-reports']);
      }
    } else if (level === 'RATE' || level === 'R') {
      actions.push(this.ACTION_BUTTONS['indicator-graph']);
      actions.push(this.ACTION_BUTTONS['report-toolpack']);
      actions.push(this.ACTION_BUTTONS['report-data-transfer']);
      actions.push(this.ACTION_BUTTONS['measure-definition']);
      // Comparative Reports (when has DVR access)
      if (hasDVRAccess) {
        actions.push(this.ACTION_BUTTONS['comparative-reports']);
      }
    } else if (level === 'INDICATOR' || level === 'I') {
      actions.push(this.ACTION_BUTTONS['indicator-graph']);
      actions.push(this.ACTION_BUTTONS['report-toolpack']);
      actions.push(this.ACTION_BUTTONS['report-data-transfer']);
    } else if (level === 'USERSELECTABLE' || level === 'USER SELECTABLE' || level === 'U') {
      actions.push(this.ACTION_BUTTONS['indicator-graph']);
      actions.push(this.ACTION_BUTTONS['report-toolpack']);
      actions.push(this.ACTION_BUTTONS['report-data-transfer']);
    } else if (level === 'DYNAMICREPORTING' || level === 'DYNAMIC REPORTING' || level === 'D') {
      return [];
    } else if (level === 'INTERMEDIATE') {
      // Default for Intermediate level: show Indicator Graph
      actions.push(this.ACTION_BUTTONS['indicator-graph']);
      actions.push(this.ACTION_BUTTONS['report-toolpack']);
      actions.push(this.ACTION_BUTTONS['report-data-transfer']);
    }

    return actions;
  }

  /**
   * Check if user has DVR (Data Vision Reporting) access
   * DVR access: sublevel is Full, EntryOnly, or EntryView
   */
  private hasUserDVRAccess(): boolean {
    try {
      const user = this.authService.getUser();
      if (!user) return false;

      // Check if user has DVR function security
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-explicit-any
      const dvrSublevel = (user as any).AuthFunctionsObj?.DVR;

      // Sublevels that grant access: Full, EntryOnly, EntryView
      // In practice, check if sublevel is >= 0 (any valid permission level)
      return dvrSublevel !== undefined && dvrSublevel !== null && dvrSublevel >= 0;
    } catch {
      return false;
    }
  }

  /**
   * Get action button by ID
   */
  getActionButton(actionId: string): ActionButton | undefined {
    return this.ACTION_BUTTONS[actionId];
  }
}
