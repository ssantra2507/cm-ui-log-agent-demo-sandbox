import { ChangeDetectionStrategy, Component, HostBinding, Input } from '@angular/core';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';

/** component declarator for the field rules icon control */
@Component({
  standalone: false,
  selector: 'cm-field-rules-icon',
  templateUrl: './field-rules-icon.component.html',
  styleUrls: ['./field-rules-icon.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldRulesIconComponent {
  /**
   * Field Rules Icon Component constructor
   * @param fieldRulesService Instance of Field Rules Service
   */
  constructor(public fieldRulesService: FieldRulesService) {}
  /** cmClass attribute declaration */
  @HostBinding('attr.cmclass') cmClass = 'm-1';

  /** cmClass setter */
  @Input()
  set cmclass(value) {
    this.cmClass = value;
  }

  /** cmclass getter */
  get cmclass() {
    return this.cmClass;
  }
  /**
   * Toggle Rules Display button
   * @param value Contains flag to hide or show rules
   */
  toggleRulesDisplay(value: boolean) {
    this.fieldRulesService.setShowRules(value);
  }
}
