import { Component, OnInit, Input } from '@angular/core';
import { PatLUResults } from 'projects/cm-midas-api';
import { fieldMarkupText, isIOSDevice } from 'src/app/cm-core/classes/utilities';
import { PatientLUResults } from 'src/app/cm-model/patient';

/** Component for handling the encounter search view */
@Component({
  selector: 'lib-rde-encounter-component',
  templateUrl: './rde-encounter-component.component.html',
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

  /** Setting scroll height for encounter table as per device width */
  public setScrollHeight(): string {
    const deviceWidth = window.innerWidth;
    const deviceHeight = window.innerHeight;
    if (deviceWidth >= 1200 && deviceWidth < 1500) {
      return '110px';
    } else if (deviceWidth > 1500 && deviceWidth < 2000 && deviceHeight > 1000) {
      return '250px';
    } else if (deviceWidth > 768 && deviceHeight < 1000) {
      return '299px';
    } else {
      return '520px';
    }
  }
}
