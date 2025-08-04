import { AfterContentInit, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, OnInit, ViewChild } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonModule } from '@angular/common';
import {
  DictFilter,
  Dictionary,
  DictLookupParameters,
  DictLookupResults,
  DictTerm,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { Paging } from 'src/cm-model/public-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DictionaryService } from 'src/cm-services/public-api';
import { DeviceDetectorService } from 'ngx-device-detector';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { DictionaryColumn } from 'src/cm-core/classes/dictionaries';
import { TextComponent } from 'src/cm-core/controls/text/text.component';

/**
 * The dictionary Lookup component is used for all dictionary lookups across nearly every function in the application.
 * This is a generic tool designed to be embedded in a modal for both single and multi select dictionaries.
 */

@Component({
  selector: 'cm-app-document-details',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, TooltipModule, FormsModule, CmCoreModule],
  templateUrl: './document-details.component.html',
  styleUrl: './document-details.component.scss',
})
export class DocumentDetailsComponent extends CleanUpComponent implements OnInit, AfterContentInit {
  /** seedValue */
  public seedValue: string;
  /** dictionary */
  public dictionary: Dictionary;
  /** title */
  public title: string;
  /** lookup title */
  public lookuptitle: string;
  /** Field Label text of the dictionary */
  public fieldLabelText: string;
  /** search Selectors */
  public searchSelectors: string[] = [];
  /** column Definitions used for data table */
  public columnDefs: DictionaryColumn[];
  /** row Data used for data Table */
  public rowData: DictTerm[];
  /** paging used for the paging controls */
  public paging = {} as Paging;
  /** string for list of OIDs present in current multiple array (multiple only) */
  public ignoreList: DictTermItem[] | number[];
  public selectedData: DictTerm[] = [];
  public addTerms = false;
  /** filter name */

  documents = [
    { id: 1, field: 'row: 1, col: 1' },
    { id: 2, field: 'row: 2, col: 1' },
  ];

  document = {
    Name: 'Denial Letter',
    Title: 'Medical Denial Appeal',
    Tracer: 'TR-458923',
    type: 'Denial',
    createdBy: 'John Doe',
    lastUpdateby: 'Jane Smith',
  };

  public filter: DictFilter;
  /** filter parameter */
  public filterParameter: string;
  public showDeactivate: boolean = false;
  /** functionCode parameter */
  public functionCode: MidasFunctions;
  /** localDataSearch boolean to tell control to look at local data instead of database data */
  public data: DictLookupResults;
  /** addlParams object is the default additional parameters object which can include things like contextdate and payer */
  public addlParams: DictLookupParameters = {};
  /** isLoaded is set to true once getData has run once or getLocalData has run once */
  public isLoaded = false;
  /**To check the user is giving  dictionary input  */
  public isDatainput = false;
  /**To pass custom Data to the dictionary  */
  public dataInput: DictTerm[];
  /** reusable class from utils */
  public setStyleProperty = Utilities.setStyleProperty;

  /** lookup Grid view child used for the grid control */
  @ViewChild('lookupGrid') lookupGrid: Table;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('gridWrapper') gridWrapper: ElementRef;

  @ViewChild('containsSearch', { static: true }) containsSearch: TextComponent;
  @ViewChild('beginWithSearch', { static: true }) beginWithSearch: TextComponent;
  /** Boolean used to enable add To Dictionary feature.*/
  public addToDictionary = false;

  /** constructor method for the Dictionary Lookup component
   * @param dictionaryService is the REST service to lookup dictionary items
   * @param dictLookupRef is the modal dialog reference object for this component
   *  @param helpService is the instance of Help Service.
   *
   */
  constructor(
    private dictionaryService: DictionaryService,
    public dictLookupRef: BsModalRef,
    protected helpService: HelpService,
    public utils: Utilities,
    public deviceService: DeviceDetectorService,
    private modalService: BsModalService,
    protected modalRef: BsModalRef
  ) {
    super();
  }

  ngOnInit() {}

  /**
   * ngAfterContentInit - runs after the content is added
   */
  ngAfterContentInit() {
    // Call searchDictionary, which builds all the necessary additional parameters and executes getData.
  }

  /** close - Closes the form */
  public close(): void {
    this.dictLookupRef.hide();
  }
}
