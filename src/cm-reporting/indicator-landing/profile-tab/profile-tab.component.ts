import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { UntypedFormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule } from 'ngx-spinner';
import { Observable } from 'rxjs';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { TrendKey } from '../indicator-graph/indicator-graph.component';

export interface FacilityDto {
  OID: number;
  Code: string;
  Name: string;
}

@Component({
  selector: 'cm-app-profile-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ReactiveFormsModule, FormsModule, CommonModule, CmCoreModule, NgxSpinnerModule],
  templateUrl: './profile-tab.component.html',
  styleUrl: './profile-tab.component.scss',
})
export class ProfileTabComponent {
  @Input({ required: true }) theForm!: UntypedFormGroup;
  @Input() trendOptions: ISymplDropdownOption[] = [];
  @Input() placeholder$!: Observable<string>;
  @Input({ required: true }) graphForm!: UntypedFormGroup;

  @Input() labelTrend!: SymplLabelData;
  @Input() disableFacilityLookup;

  /** Whatever the dictionary components need for their input values */
  @Input() multiSelect;
  @Output() trendChange = new EventEmitter<TrendKey>();
  @Output() monthInput = new EventEmitter<{ event: Event; field: 'startMonth' | 'endMonth' }>();
  @Output() facilityChange = new EventEmitter<FacilityDto[]>();
  @Output() selectAllToggle = new EventEmitter<{
    checked: boolean;
    tab: 'ProfileTab'
  }>();

  public asterisksMessage = constantRDE?.asterisksMessage;

  onSelectAllChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;

    this.selectAllToggle.emit({
      checked: !!target?.checked,
      tab: 'ProfileTab' // change to 'ProfileTab' in the other component
    });
  }
}
