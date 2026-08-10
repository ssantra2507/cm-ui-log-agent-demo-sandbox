import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { MemberRelationsEvent, PatientRelationsEvent, RiskEvent } from 'src/cm-model/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { UiFaControlComponent } from 'src/cm-core/classes/ui-fa-control-component';

/** attribution component declarator */
@Component({
  standalone: false,
  selector: 'cm-tab-attribution',
  templateUrl: './attribution.component.html',
  styleUrls: ['./attribution.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Attribution Component class.  This class will represent code needed for managing the form's Attribution tab */
export class AttributionComponent extends UiFaControlComponent {
  /** theForm is the form group for the overall form.  It contains the responsive form data for the overall form. */
  @Input() theForm: UntypedFormGroup;
  /** theModel is the data behind the form for the overall Form */
  @Input() theModel: PatientRelationsEvent | RiskEvent | MemberRelationsEvent;
  /** submittedInvalid is a boolean flag to determine if the save button had been clicked but the form is not valid. */
  @Input() submittedInvalid: boolean;
  /** Used to determine inquiry mode. */
  @Input() isInquiry: boolean;
  /** Used to disable form by user permissions. */
  @Input() disableAttributionForm: boolean;
  /** formMode is either PatientRelations or RiskManagement and depending on the setting it will use different form setups. */
  @Input() formMode: string;

  /** Department Template is the JSON object template for the Department object */
  departmentTemplate = { AttrDepartment: [''], AttrDepartmentName: '' };
  /** Employee Template is the JSON object template for the Employee object */
  employeeTemplate = { Employee: [''], EmployeeName: '' };
  /** Physician Template is the JSON object template for an Attribution Physician object */
  physicianTemplate = { AttributionPhysician: [''], AttributionPhysicianName: '' };

  /** Department Template PR is the JSON object template for the Department object on a Patient Relations Form */
  departmentTemplatePR = { Departments: [''], DepartmentsName: '' };
  /** Employee Template PR is the JSON object template for the Employee object on a Patient Relations Form */
  employeeTemplatePR = { Employees: [''], EmployeesName: '' };
  /** Physician Template PR is the JSON object template for an Attribution Physician object on a Patient Relations Form */
  physicianTemplatePR = { Physician: [''], PhysicianName: '' };

  /** Department Template MR is the JSON object template for the Department object on a Member Relations form.
   * Member Relations uses its own field names (AttDepartment/AttAgency/AttProvider) and its own form-array names
   * (AttributionDepartments/AttributionAgencies/AttributionProviders), so it cannot reuse either existing mode.
   */
  departmentTemplateMR = { AttDepartment: [''], AttDepartmentName: '' };
  /** Agency Template MR is the JSON object template for the Agency object on a Member Relations form.
   * The Agency axis exists only in MemberRelations mode - neither Risk Management nor Patient Relations has one.
   */
  agencyTemplateMR = { AttAgency: [''], AttAgencyName: '' };
  /** Provider Template MR is the JSON object template for the Provider object on a Member Relations form. */
  providerTemplateMR = { AttProvider: [''], AttProviderName: '' };
  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;

  /** constructor object for the Attribution class */
  constructor(protected uiControlComponentService?: UIControlComponentService) {
    super(uiControlComponentService);
  }
}
