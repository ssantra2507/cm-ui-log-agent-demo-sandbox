import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { UntypedFormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgxSpinnerModule } from 'ngx-spinner';


export type TrendKey = 'Monthly' | 'Quarterly' | 'Semiannually' | 'Annually' | 'Period';

export interface FacilityDto {
  OID: number;
  Code: string;
  Name: string;
}

export interface IndicatorDto {
  OID: number;
  Code: string;
  Name: string;
}


@Component({
  selector: 'cm-app-indicator-graph',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule, NgxSpinnerModule],
  templateUrl: './indicator-graph.component.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  styleUrl: './indicator-graph.component.scss'
})
export class IndicatorGraphComponent {

  @Input() placeholder$!: Observable<string>;
  @Input({ required: true }) graphForm!: UntypedFormGroup;

  @Input() trendOptions: ISymplDropdownOption[] = [];
  @Input() disableFacilityLookup = false;

  /** Whatever the dictionary components need for their input values */
  @Input() multiSelectData;
  @Output() trendChange = new EventEmitter<TrendKey>();
  @Output() monthInput = new EventEmitter<{ event: Event; field: 'startMonth' | 'endMonth' }>();
  @Output() selectAllToggle = new EventEmitter<boolean>();


  onTrendChange(val) {
    this.trendChange.emit(val);
  }

  onSelectAllChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.selectAllToggle.emit(!!target?.checked);
  }
}


