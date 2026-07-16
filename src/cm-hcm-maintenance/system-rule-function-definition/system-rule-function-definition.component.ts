import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';

@Component({
  selector: 'cm-system-rule-function-definition',
  templateUrl: './system-rule-function-definition.component.html',
  styleUrls: ['./system-rule-function-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class SystemRuleFunctionDefinitionComponent implements OnInit {
  theForm: FormGroup;

  systemRuleOptions: Array<{ label: string; value: string | number }> = [];
  facilityArray: { facility: object; facilityName: string }[] = [];

  public userOID: number;
  public lookupID: string | number;
  public filterParameter: string = 'R';
  public _functionCode: string = 'SRF';
  public _filter: string = 'FacilitiesForUser';

  private authService = inject(AuthenticationService);

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      SystemRule: [null],
      facilities: this.fb.array([]),
    });

    this.userOID = this.authService.getUser()?.OID;
    const midasUser = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookupID = midasUser?.SessionID;
  }

  onSystemRuleChanged(event: { detail?: { value?: string | number } } | string | number): void {
    const value = typeof event === 'object' ? event?.detail?.value : event;
    this.theForm.get('SystemRule')?.setValue(value ?? null);
  }

}
