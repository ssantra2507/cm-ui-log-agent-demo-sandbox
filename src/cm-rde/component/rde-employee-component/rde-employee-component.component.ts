import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';
import { RDEEmpLUResults } from 'projects/cm-midas-api';
import { fieldMarkupText, isIOSDevice } from 'src/cm-core/classes/utilities';

/** Interface for employee lookup results */
export interface EmployeeLUResult {
  OID: number;
  Code: string; // Employee Number (Code field from Employees dictionary)
  Name: string;
  Department?: string;
  JobTitle?: string;
}

/** Component for handling the employee search view */
@Component({
  standalone: false,
  selector: 'lib-rde-employee-component',
  templateUrl: './rde-employee-component.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./rde-employee-component.component.scss'],
})

/** Export class for RDE Employee Component */
export class RdeEmployeeComponentComponent implements OnInit {
  /** employee search results */
  @Input() employeeResults: RDEEmpLUResults;
  /**  Employee Column Headers */
  EmployeeColumnHeaders: string[] = ['Employee Name', 'Employee Number', 'Department', 'Job Title'];
  /**  employee search results list */
  employeeList: EmployeeLUResult[] = [];
  /**  The employee item object selected from the employee table.  */
  selectedEmployee: EmployeeLUResult = null;
  /** Shows loading state of data */
  loading: boolean = true;
  /** fieldMarkupText function to be local so that template can use it */
  fieldMarkupText = fieldMarkupText;
  /** isIOSDevice being imported from utilities and used as a local function in the html */
  public isIOSDevice = isIOSDevice;

  /** Empty constructor for RDE Employee Component */
  constructor() {}
  /** Initializing our component */
  ngOnInit() {}

  /** this filters out the employees from the employee lookup results
   * @param searchResults - RDE employee lookup results containing an employee list
   */
  public filterEmployeeResults(searchResults: RDEEmpLUResults): void {
    // reset selected employee in case it was previously selected
    this.selectedEmployee = null;
    this.employeeList = [];
    if (searchResults?.Employees) {
      this.employeeList = searchResults.Employees.map((emp) => ({
        OID: emp.EmpOID || 0,
        Code: emp.EmployeeNumber || '',
        Name: emp.Name || '',
        Department: emp.Department || '',
        JobTitle: emp.JobTitle || '',
      }));
    }
    this.loading = false;
  }
}
