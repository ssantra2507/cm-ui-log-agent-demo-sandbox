import { Component, HostBinding, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { delay } from 'rxjs/operators';

/** component declarator for the field rules icon control */
@Component({
  standalone: false,
  selector: 'cm-common-icons',
  templateUrl: './common-icons.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./common-icons.component.scss'],
})
export class CommonIconsComponent implements OnInit {
  /** Constructor for current instance
   * @param fieldRulesService is the instance of Field Rules Service
   */

  constructor(public fieldRulesService: FieldRulesService, public breakpointObserver: BreakpointObserver) {}
  /** to attribute declaration */
  @HostBinding('attr.to')
  /** to  */
  @Input()
  /** to information */
  to;
  /** field attribute declaration */
  @HostBinding('attr.field')
  /** field setter */
  @Input()
  /** field data */
  field;
  /** Indicates that icons placed inside grid header and not next to controls */
  @Input()
  public inHeader: boolean;
  /** triggers on init */
  ngOnInit() {
    if (this.field) {
      this.fieldRulesService.showHideFieldRulesIcon(this.field.data ?? this.field);
    }
  }

  public hidetootip() {
    this.breakpointObserver
      .observe(['(max-width: 1024px)'])
      .pipe(delay(750))
      .subscribe((state: BreakpointState) => {
        if (state.matches) {
          const tooltip = document.querySelector('bs-tooltip-container');
          const isActive = tooltip?.classList.contains('in');
          if (isActive) {
            tooltip.remove();
          }
        }
      });
  }
  public isRadioButton(): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return (
      this.field?.data?.fieldType === BaseFieldTypes.RadioGroup ||
      this.field?.data?.fieldType === BaseFieldTypes.YesNo ||
      this.field?.data?.fieldType === BaseFieldTypes.YesNoBlank ||
      this.field?.data?.fieldType === BaseFieldTypes.YesNoNABlank ||
      this.field?.data?.fieldType === BaseFieldTypes.YesNoUnknown ||
      this.field?.data?.fieldType === BaseFieldTypes.YesNoUnknownBlank ||
      this.field?.data?.fieldType === BaseFieldTypes.CheckBox
    );
  }
}
