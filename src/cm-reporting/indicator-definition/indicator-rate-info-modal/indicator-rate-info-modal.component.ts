import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import {
  SmarTrackRules,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRulesQualifyingConditionsCondition,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { LogicPillComponent } from 'src/cm-core/controls/logic-tree/logic-pill/logic-pill.component';

import { IndicatorRateInfoModalTestIds } from './indicator-rate-info-modal.testids';

export interface ConditionDisplay {
  variable: string;
  badges: string[];
  logicalOperator: string;
}

@Component({
  selector: 'cm-indicator-rate-info-modal',
  standalone: true,
  imports: [CommonModule, LogicPillComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-rate-info-modal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./indicator-rate-info-modal.component.scss'],
})
export class IndicatorRateInfoModalComponent implements OnInit {
  /** Test IDs for e2e testing */
  public readonly testIds = IndicatorRateInfoModalTestIds;

  public indicatorName = '';
  public indicatorCode = '';
  public indicatorData: SmarTrackRules | null = null;
  public functionCode: MidasFunctions = MidasFunctions.STDF;

  hasDetails = false;
  code = '';
  ruleType = '';
  isActive = false;
  conditions: ConditionDisplay[] = [];

  private readonly modalRef = inject(BsModalRef);

  ngOnInit(): void {
    this.hasDetails = this.indicatorData !== null;
    if (!this.indicatorData) {
      return;
    }
    this.code = this.indicatorData.Code || this.indicatorCode || '--';
    this.ruleType = this.indicatorData.TypeOfRule ?? '--';
    this.isActive = this.indicatorData.Active === true;

    const rows = (this.indicatorData.QualifyingConditions as SmarTrackRulesQualifyingConditions[]) ?? [];
    this.conditions = rows.flatMap((c) => {
      const variable = c?.Variable?.Name;
      return variable
        ? [
            {
              variable,
              badges: this.conditionBadges(c),
              logicalOperator: c.LogicalOperator === 'None' ? '' : c.LogicalOperator || '',
            },
          ]
        : [];
    });
  }

  private conditionBadges(cond: SmarTrackRulesQualifyingConditions): string[] {
    if (cond.CheckIfDataMissing || (cond.UnlessCondition && !cond.ConditionValues?.length)) {
      return ['Is Not Entered'];
    }
    if ((cond.IsLike || cond.ConditionType === 'IsLike') && !cond.ConditionValues?.length) {
      return ['Is Like'];
    }
    const conditionValues = cond.ConditionValues;
    if (!conditionValues?.length) {
      return ['Is Entered'];
    }

    const label =
      cond.UnlessCondition || cond.NotCondition
        ? 'Does Not Have Value'
        : cond.IsLike || cond.ConditionType === 'IsLike'
          ? 'Is Like'
          : 'Has Value';

    const values = conditionValues.map((v) => this.displayValue(cond, v)).filter(Boolean);

    return [label, ...values];
  }

  private displayValue(
    cond: SmarTrackRulesQualifyingConditions,
    val: SmarTrackRulesQualifyingConditionsCondition,
  ): string {
    if (cond.ElapsedCombo) {
      return this.formatElapsedCombo(val);
    }
    if (cond.IsLike || cond.ConditionType === 'IsLike') {
      return val.IsLikeValue || '';
    }
    if (cond.ConditionType === 'SetOfCodes' && cond.SetItems?.length) {
      const internal = (val.Value?.Name || '').replace(/^=/, '');
      const match = cond.SetItems.find((s) => s.InternalValue === internal);
      return match?.ExternalValue || internal || '';
    }
    return (val.Value?.Name || '').replace(/^=/, '').replace(/^\[/, '').replace(/\]$/, '') || '';
  }

  private formatElapsedCombo(val: SmarTrackRulesQualifyingConditionsCondition): string {
    let result = (val.ElapsedComboAttribute || '').trim();
    if (result) result += ' ';
    const days = val.ElapsedComboDays;
    const hours = parseFloat(val.ElapsedComboHours || '0');
    if (days > 0) {
      result += `${days} days`;
      if (hours > 0) result += `, ${hours} hours`;
    } else if (hours > 0) {
      result += `${hours} hours`;
    }
    return result || '';
  }

  close(): void {
    this.modalRef.hide();
  }
}
