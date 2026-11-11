import { Component, DoCheck, Input, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { hasValue, updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { QualityMgmtReviewReview } from 'projects/cm-midas-api/model/qualityMgmtReviewReview';
import { QREvent } from 'src/cm-model/public-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { DictFilter } from 'projects/cm-midas-api/model/dictFilter';

@Component({
  standalone: false,
  selector: 'cm-quality-review-process-comments',
  templateUrl: './process-comments.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./process-comments.component.scss'],
})
export class ProcessComentsComponent extends MidasTabComponent<QREvent> implements OnInit, DoCheck, OnDestroy {
  /** Dictionary Enum for Outcomes */
  @Input() qmoutcomes;
  /** Dictionary Enum for Physician type */
  @Input() qmphysiciantype;
  /** Dictionary Enum for Service Committee */
  @Input() serviceCommitte;
  /** Dictionary Enum for Significances */
  @Input() significances;
  /** Dictionary Enum for Disposition */
  @Input() qmDisposition;
  /** Dictionary Enum for Reviewer */
  @Input() qmReviewer;
  /** Dictionary Enum for Std Of Care */
  @Input() qmStdOfCare;
  /** Dictionary Enum for Major Issue */
  @Input() qmMajorIssue;
  /** Flag that indicates whether secure comments may be modified */
  @Input() secureOverride: boolean;
  /** Flag that indicates whether Abstracts are secure */
  @Input() secureAbstract: boolean;
  /** Form Title for the Quality Review attachment files */
  @Input() formTitle: string;
  /** Review series for Quality review */
  @Input() reviewSeries: Array<QualityMgmtReviewReview>;

  /** Selected Form Group */
  public currentFormGroup: UntypedFormGroup = null;
  /** Error message for invalid interview data */
  public eventGridErrorMessage = '';
  /** object containing modal panel */
  public bsModalRef: BsModalRef;
  /** Checking Invalid date error message */
  public errorMessage: string;
  /** Routing Disposition grid length */
  public routingDisLength: number;

  /** Cache for templates by Service OID - avoids redundant API calls */
  private templateCache = new Map<number, DictLookupAndLookupResults>();

  /** All templates (unfiltered) - used when no service is selected */
  private allTemplates: DictLookupAndLookupResults | null = null;

  /** Attribute Grid Object Initialization for Routing Dispositions Grid*/
  public attributeGridTemplate = {
    RoutingDate: ['', this.customValidators.dateSyntaxValidator()],
    RoutingDisposition: ['', this.customValidators.conditionallyRequired()],
    ServiceCommitteeReferral: ['', this.customValidators.conditionallyRequired()],
    Template: [''],
    ReviewExists: [''],
  };

  /** Constructor for current instance.
   * @param modalService is the service that manages modal windows
   * @param dictionaryService is the dictionary lookup service
   */
  constructor(
    protected modalService: BsModalService,
    private dictionaryService: DictionaryService
  ) {
    super(modalService);
  }

  /** Intialization of component */
  ngOnInit(): void {
    this.setCurrentRow(0);
    const fa = this.getControls(this.theForm, 'ReviewSeries');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;

    // Fetch all templates (unfiltered) for use when no service is selected
    this.fetchAllTemplates();

    // Pre-fetch templates for any services already selected (for existing data being edited)
    this.prefetchTemplatesForExistingServices();
  }

  /**
   * Pre-fetches templates for any services that are already selected in the grid rows.
   * This ensures templates are available immediately when editing existing Quality Review data.
   */
  private prefetchTemplatesForExistingServices(): void {
    if (!this.currentFormGroup) {
      return;
    }

    const routingDispositionsArray = this.currentFormGroup.get('RoutingDispositions') as UntypedFormArray;
    if (!routingDispositionsArray) {
      return;
    }

    // Collect unique service OIDs from all rows
    const serviceOIDs = new Set<number>();
    for (let i = 0; i < routingDispositionsArray.length; i++) {
      const row = routingDispositionsArray.at(i) as UntypedFormGroup;
      const selectedService = row.get('ServiceCommitteeReferral')?.value;
      if (selectedService?.OID) {
        serviceOIDs.add(selectedService.OID);
      }
    }

    // Fetch templates for each unique service
    serviceOIDs.forEach((oid) => this.fetchTemplatesForService(oid));
  }

  /** Detech the Changes */
  ngDoCheck() {
    this.validateErrorFields();
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
  }

  /** sets the current row for the Review grid */
  public setCurrentRow(reviewGridIndex: number): void {
    this.currentRow = reviewGridIndex;
    this.dateValidation();
  }

  /** error Check for Events Grid Data */
  public errorCheck(item?: UntypedFormGroup): void {
    if (item) {
      item.updateValueAndValidity();
      item.get('RoutingDisposition').updateValueAndValidity();
      item.get('ServiceCommitteeReferral').updateValueAndValidity();
      // This needs to change to investigate the entire array.
      updateFormValidity(item);
    }
    this.validateErrorFields();
  }

  /** Validate Error Fields for Review Series grid */
  public validateErrorFields(): void {
    let refmsg = '';
    const revSeries: UntypedFormArray = this.theForm.get('ReviewSeries') as UntypedFormArray;
    const routeDisp: UntypedFormArray = revSeries.controls[this.currentRow].get(
      'RoutingDispositions'
    ) as UntypedFormArray;
    this.routingDisLength = routeDisp.length - 1;
    for (let i = 0; i < routeDisp.length; i++) {
      const routingDispositionHasError = routeDisp.controls[i]
        .get('RoutingDisposition')
        .hasError('conditionallyRequired');
      const serviceCommitteeRefHasError = routeDisp.controls[i]
        .get('ServiceCommitteeReferral')
        .hasError('conditionallyRequired');
      const serCommitteeRefHasValue = hasValue(routeDisp.controls[i].get('ServiceCommitteeReferral'));
      const templateHasValue = hasValue(routeDisp.controls[i].get('Template'));
      const routeDispHasValue = hasValue(routeDisp.controls[i].get('RoutingDisposition'));
      const routingDateHasValue = hasValue(routeDisp.controls[i].get('RoutingDate'));
      if (this.hasError(routeDisp.controls[i].get('RoutingDate'))) {
        refmsg = this.validationError(routeDisp.controls[i].get('RoutingDate')) as string;
        break;
      }

      if (
        (routingDispositionHasError ||
          ((serCommitteeRefHasValue || templateHasValue || routingDateHasValue) && !routeDispHasValue)) &&
        this.submittedInvalid
      ) {
        refmsg = 'Routing is required when the row has data';
        break;
      }
      if (
        (serviceCommitteeRefHasError ||
          ((routeDispHasValue || templateHasValue || routingDateHasValue) && !serCommitteeRefHasValue)) &&
        this.submittedInvalid
      ) {
        refmsg = 'Service/Committee is required when the row has data';
        break;
      }
    }
    this.eventGridErrorMessage = refmsg;
  }

  public setDefaultServiceCommittee(item: UntypedFormGroup): void {
    if (item.get('RoutingDisposition').value?.OID) {
      item.get('ServiceCommitteeReferral').setValue(this.theForm.get('ServiceCommittee').value);
    }
  }

  /**
   * Handles Service/Committee change event - fetches templates filtered by the selected service.
   * Also clears or validates the currently selected template based on the new service.
   *
   * @param item - The routing disposition row form group
   */
  public onServiceCommitteeChanged(item: UntypedFormGroup): void {
    const selectedService = item.get('ServiceCommitteeReferral')?.value;
    const currentTemplate = item.get('Template')?.value;

    // If service was cleared, clear the template
    if (!selectedService || !selectedService.OID) {
      if (currentTemplate && currentTemplate.OID) {
        item.get('Template').setValue({ Code: '', Name: '', OID: '' });
      }
      return;
    }

    const selectedServiceOID = selectedService.OID;

    // Fetch templates for this service (will use cache if already fetched)
    this.fetchTemplatesForService(selectedServiceOID);

    // If there's a currently selected template, validate it against the new service
    if (currentTemplate && currentTemplate.OID) {
      this.validateTemplateForService(item, selectedServiceOID);
    }
  }

  /**
   * Validates if the currently selected template is valid for the given service.
   * Clears the template if it's not valid for the service.
   *
   * @param item - The routing disposition row form group
   * @param serviceOID - The service OID to validate against
   */
  private validateTemplateForService(item: UntypedFormGroup, serviceOID: number): void {
    const currentTemplate = item.get('Template')?.value;
    if (!currentTemplate || !currentTemplate.OID) {
      return;
    }

    // Check if templates for this service are already cached
    const cachedTemplates = this.templateCache.get(serviceOID);

    if (cachedTemplates) {
      // Templates are cached, validate immediately
      const isValid = this.isTemplateInList(currentTemplate.OID, cachedTemplates);
      if (!isValid) {
        // Template is not valid for this service, clear it
        item.get('Template').setValue({ Code: '', Name: '', OID: '' });
      }
    } else {
      // Templates not cached yet, wait for fetch to complete then validate
      // Re-fetch with a subscription to validate after loading
      this.dictionaryService
        .getDictionary(DictionaryEnum.QMReviewTemplates, {
          Filter: DictFilter.QMTemplate,
          FilterParameter: serviceOID.toString(),
        })
        .subscribe({
          next: (result) => {
            const wrappedResult = {
              DictNum: DictionaryEnum.QMReviewTemplates,
              Results: result
            };
            this.templateCache.set(serviceOID, wrappedResult);

            // Now validate the template
            const isValid = this.isTemplateInList(currentTemplate.OID, wrappedResult);
            if (!isValid) {
              item.get('Template').setValue({ Code: '', Name: '', OID: '' });
            }
          },
          error: (err) => {
            console.error(`Error fetching templates for service ${serviceOID}:`, err);
          },
        });
    }
  }

  /**
   * Checks if a template OID exists in the given template dictionary.
   *
   * @param templateOID - The template OID to search for
   * @param templateDict - The dictionary containing template results
   * @returns true if the template exists in the list, false otherwise
   */
  private isTemplateInList(templateOID: string | number, templateDict: DictLookupAndLookupResults): boolean {
    const templates: Array<{ OID?: string | number }> = templateDict?.Results?.Results?.Dict || [];
    return templates.some((t) => t.OID === templateOID || t.OID === templateOID.toString());
  }

  /**
   * Fetches all templates (unfiltered) for use when no service is selected.
   * Called once at component initialization.
   */
  private fetchAllTemplates(): void {
    this.dictionaryService
      .getDictionary(DictionaryEnum.QMReviewTemplates, {})
      .subscribe({
        next: (result) => {
          // Wrap the DictLookupResults in DictLookupAndLookupResults format
          this.allTemplates = {
            DictNum: DictionaryEnum.QMReviewTemplates,
            Results: result
          };
        },
        error: (err) => {
          console.error('Error fetching all templates:', err);
        },
      });
  }

  /**
   * Fetches templates for a given service OID using server-side filtering.
   * Results are cached to avoid redundant API calls when the same service is selected in multiple rows.
   *
   * @param serviceOID - The service OID to filter templates by
   */
  private fetchTemplatesForService(serviceOID: number): void {
    // If already cached, no need to fetch again
    if (this.templateCache.has(serviceOID)) {
      return;
    }

    // Fetch templates with QMTemplate filter and service OID as filter parameter
    this.dictionaryService
      .getDictionary(DictionaryEnum.QMReviewTemplates, {
        Filter: DictFilter.QMTemplate,
        FilterParameter: serviceOID.toString(),
      })
      .subscribe({
        next: (result) => {
          // Wrap the DictLookupResults in DictLookupAndLookupResults format
          // that cm-dictionarylocal expects
          const wrappedResult = {
            DictNum: DictionaryEnum.QMReviewTemplates,
            Results: result
          };
          // Cache the wrapped result for this service
          this.templateCache.set(serviceOID, wrappedResult);
        },
        error: (err) => {
          console.error(`Error fetching templates for service ${serviceOID}:`, err);
        },
      });
  }

  /** get Row Detail Label will set the label for the dependent grid. */
  public getRowDetailLabel(): string {
    const eventField = this.theModel ? this.theModel.ReviewSeries[this.currentRow] : undefined;
    if (eventField) {
      if (eventField.ReviewType || eventField.ServiceCommitteeReviewing) {
        return 'Details for ' + eventField.ReviewType.Name + ' - ' + eventField.ServiceCommitteeReviewing.Name;
      }
    }
    return 'Details for ';
  }

  /** triggers when ever template is added and will check if Routing and Service are present */
  public addedTemplate(item: UntypedFormGroup): void {
    const routeDispHasValue = hasValue(item.get('RoutingDisposition'));
    const serviceCommitteeHasValue = hasValue(item.get('ServiceCommitteeReferral'));
    const templateHasValue = hasValue(item.get('Template'));

    if ((!routeDispHasValue || !serviceCommitteeHasValue) && templateHasValue) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Cannot Enter Template',
          message: 'You must first enter a routing disposition and service.',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      );
      this.bsModalRef = this.modalService.show(MessageComponent, modalOptions);
      item.get('Template').setValue({ Code: '', Name: '', OID: '' });
    }
  }

  /**
   * Returns the template dictionary for the given row.
   * - No service selected: returns ALL templates (unfiltered)
   * - Service selected: returns filtered templates for that service
   *
   * @param rowIndex - The index of the routing disposition row
   * @returns Template dictionary (all templates or filtered by service)
   */
  public getFilteredTemplates(rowIndex: number): DictLookupAndLookupResults | null {
    // If no form group or invalid row, return all templates (or null if not loaded yet)
    if (!this.currentFormGroup) {
      return this.allTemplates;
    }

    const routingDispositionsArray = this.currentFormGroup.get('RoutingDispositions') as UntypedFormArray;
    if (!routingDispositionsArray || rowIndex >= routingDispositionsArray.length || rowIndex < 0) {
      return this.allTemplates;
    }

    const row = routingDispositionsArray.at(rowIndex) as UntypedFormGroup;
    if (!row) {
      return this.allTemplates;
    }

    const selectedService = row.get('ServiceCommitteeReferral')?.value;

    // If no service is selected, return ALL templates (unfiltered)
    if (!selectedService || !selectedService.OID) {
      return this.allTemplates;
    }

    const selectedServiceOID = selectedService.OID;

    // Return cached filtered templates for this service
    // If not in cache yet, fall back to all templates while fetch is in progress
    const cachedData = this.templateCache.get(selectedServiceOID);
    return cachedData || this.allTemplates;
  }

  /**
   * showFileNumber - returns the number of files attached and also does an error check to update validation message
   * @param item Control used for file count
   */
  public showFileNumber(item: UntypedFormGroup): string | number {
    const fileNumber = this.CountFiles(item);
    return fileNumber >= 10 ? '9+' : fileNumber;
  }
  /** Validating date for the reviews */
  public dateValidation(): void {
    const revSeries: UntypedFormArray = this.theForm?.get('ReviewSeries') as UntypedFormArray;
    let refmsg = '';

    if (this.hasError(revSeries?.controls[this.currentRow]?.get('DateOfReview'))) {
      refmsg = this.validationError(revSeries?.controls[this.currentRow]?.get('DateOfReview')) as string;
    }
    this.errorMessage = refmsg;
  }
}
