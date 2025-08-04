import { AfterContentInit, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, OnInit, ViewChild } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonModule } from '@angular/common';
import {
  ReporTrackDocument,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DictionaryService } from 'src/cm-services/public-api';
import { DeviceDetectorService } from 'ngx-device-detector';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { TextComponent } from 'src/cm-core/controls/text/text.component';

@Component({
  selector: 'cm-app-document-details',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, TooltipModule, FormsModule, CmCoreModule],
  templateUrl: './document-details.component.html',
  styleUrl: './document-details.component.scss',
})
export class DocumentDetailsComponent extends CleanUpComponent implements OnInit, AfterContentInit {

  /** title */
  public title: string;
  /** lookup title */
  public lookuptitle: string;
  /** Field Label text of the dictionary */
  public fieldLabelText: string;

  public data: ReporTrackDocument;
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

  ngOnInit() { }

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
