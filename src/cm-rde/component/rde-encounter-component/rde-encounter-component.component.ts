import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';
import { PatLUResults } from 'projects/cm-midas-api';
import { fieldMarkupText, isIOSDevice } from 'src/cm-core/classes/utilities';
import { PatientLUResults } from 'src/cm-model/patient';

/** Component for handling the encounter search view */
@Component({
  standalone: false,
  selector: 'lib-rde-encounter-component',
  templateUrl: './rde-encounter-component.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./rde-encounter-component.component.scss'],
})

/** Export class for RDE Encounter Component */
export class RdeEncounterComponentComponent implements OnInit {
  /** patient search results with encounters */
  @Input() patientResults: PatLUResults;
  /**  Encounter Column Headers */
  EncounterColumnHeaders: string[] = [
    'Patient Name',
    'Birth Date',
    'Enc. Type',
    'Enc. Start Date',
    'Dis. Date',
    'Location',
  ];
  /**  encounter search results  */
  encounterList: PatientLUResults[];
  /**  The encounter item object selected from the encounter table.  */
  selectedEncounter: PatientLUResults = null;
  /** Shows loading state of data */
  loading: boolean = true;
  /** fieldMarkupText function to be local so that template can use it */
  fieldMarkupText = fieldMarkupText;
  /** isIOSDevice being imported from utilities and used as a local function in the html */
  public isIOSDevice = isIOSDevice;

  /** Empty constructor for RDE Encounter Component */
  constructor() {}
  /** Initializing our component */
  ngOnInit() {}

  /** this filters out the encounters from the patient lookup results
   * @param searchResults - A JSON object containing a patient list
   */
  public filterPatientResults(searchResults: PatLUResults): void {
    // reset selected encounter incase it was previously selected
    this.selectedEncounter = null;
    this.encounterList = [];
    if (searchResults) {
      this.encounterList = searchResults.Patients;
    }
    this.loading = false;
  }
}
