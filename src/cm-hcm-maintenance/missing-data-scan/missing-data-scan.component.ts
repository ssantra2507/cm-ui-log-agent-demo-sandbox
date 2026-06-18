import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-missing-data-scan',
  templateUrl: './missing-data-scan.component.html',
  styleUrls: ['./missing-data-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class MissingDataScanComponent implements OnInit {
  theForm: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      numberOfDays: [null, [Validators.required, Validators.min(1)]],
    });
  }

  runScan(): void {
    this.theForm.markAllAsTouched();
    if (this.theForm.invalid) {
      return;
    }
    const days = this.theForm.get('numberOfDays').value;
    console.log(`Running missing data scan for past ${days} days`);
  }
}
