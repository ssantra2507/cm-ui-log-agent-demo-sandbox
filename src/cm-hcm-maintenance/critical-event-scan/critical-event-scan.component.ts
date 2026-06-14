import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-critical-event-scan',
  templateUrl: './critical-event-scan.component.html',
  styleUrls: ['./critical-event-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class CriticalEventScanComponent implements OnInit {
  currentDateTime = new Date();
  theForm: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    console.log(this.currentDateTime);
    this.theForm = this.fb.group({
      StartDate: [null],
      StartTime: [null],
      EndDate: [null],
      EndTime: [null],
    });
  }
}
