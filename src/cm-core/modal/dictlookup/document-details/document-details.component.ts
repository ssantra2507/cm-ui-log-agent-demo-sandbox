import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { HelpService } from 'src/cm-help/service/help.service';
import { CoreService, ReporTrackReportItem, ReporTrackReportParameter } from 'projects/cm-midas-api';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DeviceDetectorService } from 'ngx-device-detector';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ActivatedRoute } from '@angular/router';
import { AuthenticationService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MessageAction, MessageButtonType, MessageComponent } from 'src/cm-core/modal/message/message.component';
import {
  extReporTrackDocument,
  ReportType,
} from '../generate-document-dictlookup/generate-document-dictlookup.component';

// report-item-type.enum.ts

enum ReportItemType {
  SQLDataField = 0,
  FormulaField = 1,
  Section = 2,
  Label = 3,
  SpecialFieldGroupedValue = 4,
  SpecialFieldPageNumber = 5,
  SpecialFieldPageTotal = 6,
  SpecialFieldPageNofM = 7,
  SpecialFieldReportTitle = 8,
  SpecialFieldReportUser = 9,
  SpecialFieldPrintDate = 10,
  SpecialFieldPrintTime = 11,
  SpecialFieldPrintDateTime = 12,
  SpecialFieldSelectionCriteria = 13,
  SpecialFieldTracer = 14,
  FreeText = 15,
  PageBreak = 16,
  SpecialFieldConfidentialityStatement = 17,
  SpecialFieldReportUserFL = 18,
  SpecialFieldReportUserFML = 19,
  SpecialFieldReportUserF = 20,
  SpecialFieldReportUserLFM = 21,
  SpecialFieldReportUserL = 22,
  SpecialFieldReportUserM = 23,
  SpecialFieldReportUserS = 24,
  SpecialFieldReportUserLF = 25,
  SpecialFieldUserPrompt = 26,
  SpecialFieldCPTNotice = 27,
}

interface FormattedParameter {
  text: string;
}

@Component({
  selector: 'cm-app-document-details',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, TooltipModule, FormsModule, CmCoreModule],
  templateUrl: './document-details.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './document-details.component.scss',
})
export class DocumentDetailsComponent extends CleanUpComponent implements OnInit {
  /** title */
  public title: string;
  /** lookup title */
  public lookuptitle: string;
  /** Field Label text of the dictionary */
  public fieldLabelText: string;

  public data: extReporTrackDocument;
  public reportType: boolean;

  public functionCode: string;
  public patientOID: string;
  public encounterOID: string;
  public episodeOID: string;
  formattedParameters: FormattedParameter[] = [];
  /** filter name */

  documentFields: { field: string }[] = [];
  sendFormatFields: { field: string }[] = [];
  emailFields: { field: string }[] = [];
  faxFields: { field: string }[] = [];

  /** reusable class from utils */
  public setStyleProperty = Utilities.setStyleProperty;

  /** lookup Grid view child used for the grid control */
  @ViewChild('lookupGrid') lookupGrid: Table;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('gridWrapper') gridWrapper: ElementRef;

  /** constructor method for the Dictionary Lookup component
   * @param dictLookupRef is the modal dialog reference object for this component
   *  @param helpService is the instance of Help Service.
   *
   */
  constructor(
    public dictLookupRef: BsModalRef,
    protected helpService: HelpService,
    public utils: Utilities,
    public deviceService: DeviceDetectorService,
    private route: ActivatedRoute,
    protected modalRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private coreService: CoreService,
    private toastService: ToastNotificationService,
    private modalService: BsModalService
  ) {
    super();
  }

  ngOnInit() {
    this.loadParameters();
    const sections = this.processReportSections(this.data.Report.ReportItems);
    this.documentFields = sections.documentFields.filter((item) => item.field && item.field.trim() !== '');
    this.sendFormatFields = sections.sendFormatFields.filter((item) => item.field && item.field.trim() !== '');
    this.emailFields = sections.emailFields.filter((item) => item.field && item.field.trim() !== '');
    this.faxFields = sections.faxFields.filter((item) => item.field && item.field.trim() !== '');
  }

  public close(): void {
    this.dictLookupRef.hide();
  }

  public loadParameters(): void {
    // Extract parameters from the data object
    const parameters: ReporTrackReportParameter[] = this.data?.Report?.Parameters || [];

    if (!parameters || parameters.length === 0) {
      this.formattedParameters = [];
      return;
    }

    this.formattedParameters = [];
    let parentParam: ReporTrackReportParameter | null = null;
    let isInGroup = false;
    let groupStart = '';

    const operatorMap: Record<string, string> = {
      EqualTo: ' Is Equal To ',
      GreaterThan: ' Is Greater Than ',
      InList: ' Is One Of The Following: ',
      Between: ' Is Between ',
      IsEntered: ' Is Entered',
      IsLike: ' Is Like ',
      IsNotEntered: ' Is Not Entered',
      IsNotLike: ' Is Not Like ',
      LessThan: ' Is Less Than ',
      NotBetween: ' Is Not Between ',
      NotEqualTo: ' Is Not Equal To ',
      NotGreaterThan: ' Is Not Greater Than ',
      NotInList: ' Is Not One Of The Following: ',
      NotLessThan: ' Is Not Less Than ',
    };

    for (const [i, rp] of parameters.entries()) {
      let displayText = ' ';

      // Handle parameter grouping logic
      if (rp.ParameterType !== 'ParameterGroup') {
        if (parentParam) {
          if (rp.ContainerParameterOID && rp.ContainerParameterOID === parentParam.OID) {
            displayText += rp.DisplayName;
          } else {
            if (this.formattedParameters.length > 0) {
              this.formattedParameters[this.formattedParameters.length - 1].text += ')';
            }
            displayText = ` ${parentParam.LogicalJoin ?? ''} ${rp.DisplayName}`;
            isInGroup = false;
            parentParam = null;
          }
        } else {
          displayText += rp.DisplayName;
        }
        // Add operator text
        displayText += operatorMap[rp.Operator] || ` ${rp.Operator} `;
        // Handle values
        if (rp.PromptForValues) {
          displayText += '<Ask>';
        } else if (rp.PredicateValues && rp.PredicateValues.length > 0) {
          switch (rp.Operator) {
            case 'InList':
            case 'NotInList':
              {
                this.formattedParameters.push({ text: displayText });
                rp.PredicateValues.forEach((pv) => {
                  this.formattedParameters.push({
                    text: ` ${(pv.Name || pv.OID?.toString()) ?? ''}`,
                  });
                });
                displayText = ''; // Clear since we already added the lines
              }
              break;
            case 'Between':
            case 'NotBetween':
              {
                if (rp.PredicateValues.length >= 2) {
                  const val1 = rp.PredicateValues[0]?.Name || rp.PredicateValues[0]?.OID?.toString() || '';
                  const val2 = rp.PredicateValues[1]?.Name || rp.PredicateValues[1]?.OID?.toString() || '';
                  displayText += `${val1} and ${val2}`;
                }
              }
              break;
            default:
              {
                const firstValue = rp.PredicateValues[0];
                if (firstValue) {
                  displayText += firstValue.Name || firstValue.OID?.toString() || '';
                }
              }
              break;
          }
        }
      } else {
        // Handle parameter groups
        if (isInGroup && parentParam) {
          if (this.formattedParameters.length > 0) {
            this.formattedParameters[this.formattedParameters.length - 1].text += ')';
          }
          displayText = ` ${parentParam.LogicalJoin ?? ''} (`;
        } else {
          displayText += '(';
        }
        groupStart = displayText;
        parentParam = rp;
        isInGroup = true;
      }
      // Add the formatted parameter to results
      if (displayText.trim() && !isInGroup) {
        this.formattedParameters.push({ text: displayText });
      } else if (isInGroup && parentParam !== rp) {
        this.formattedParameters.push({ text: displayText });
      }
      // Handle logical joins for next iteration
      if (!isInGroup && i < parameters.length - 1) {
        displayText = ` ${rp.LogicalJoin ?? ''} `;
      } else if (isInGroup && parentParam !== rp && i < parameters.length - 1) {
        switch (groupStart.trim()) {
          case '(':
          case 'AND (':
          case 'OR (':
            displayText = ` ${rp.LogicalJoin ?? ''} `;
            break;
        }
      }
    }

    // Close any remaining group
    if (isInGroup && this.formattedParameters.length > 0) {
      this.formattedParameters[this.formattedParameters.length - 1].text += ')';
    }
  }

  // Helper to build the source string like legacy
  buildLegacySourceString(sourceData: string[]): string {
    if (!sourceData || sourceData.length === 0) return '';
    let src = sourceData[0];
    for (let i = 1; i < sourceData.length; ++i) {
      const parts = sourceData[i].split('.');
      const lastPart = parts[parts.length - 1];
      src += '@' + lastPart;
    }
    return src;
  }
  processReportSections(reportItems: ReporTrackReportItem[]) {
    const documentFields: { field: string }[] = [];
    const sendFormatFields: { field: string }[] = [];
    const emailFields: { field: string }[] = [];
    const faxFields: { field: string }[] = [];

    const htFields = new Map<string, ReporTrackReportItem>();
    let riSendFormat: ReporTrackReportItem | null = null;

    for (const ri of reportItems) {
      const name = ri.DisplayName;

      const isExcludedPrefix =
        name.startsWith('EMailSend_') ||
        name.startsWith('FaxSend_') ||
        name.startsWith('FaxSendTo_') ||
        name.startsWith('SendFormat_') ||
        name.startsWith('SendFormatEMail_') ||
        name.startsWith('SendFormatFax_') ||
        name.startsWith('SendFormatFaxTo_');

      if (!isExcludedPrefix) {
        // ---------- Document Fields ----------
        if (!htFields.has(name)) {
          htFields.set(name, ri);
          let sS = '  ' + name;

          if (ri.Type === ReportItemType.FormulaField) {
            sS += ' (Formula Field)';
          } else if (
            [
              ReportItemType.SpecialFieldConfidentialityStatement,
              ReportItemType.SpecialFieldPrintDate,
              ReportItemType.SpecialFieldPrintDateTime,
              ReportItemType.SpecialFieldPrintTime,
              ReportItemType.SpecialFieldReportTitle,
              ReportItemType.SpecialFieldReportUser,
              ReportItemType.SpecialFieldTracer,
              ReportItemType.SpecialFieldSelectionCriteria,
            ].includes(ri.Type)
          ) {
            sS += ' (Special Field)';
          }

          documentFields.push({ field: sS });

          if (ri.Type === ReportItemType.SQLDataField && ri.SourceData?.length) {
            const src = this.buildLegacySourceString(ri.SourceData);
            documentFields.push({ field: '    ' + src });
          }
        }
      } else if (name.startsWith('EMailSend_')) {
        // ---------- Email Fields ----------
        let sS = '  ' + name.substring(10);
        if (ri.Type === ReportItemType.FormulaField) sS += ' (Formula Field)';
        emailFields.push({ field: sS });

        if (ri.Type === ReportItemType.SQLDataField && ri.SourceData?.length) {
          const src = this.buildLegacySourceString(ri.SourceData);
          emailFields.push({ field: '     ' + src });
        }
      } else if (name.startsWith('FaxSend_')) {
        // ---------- Fax Number Fields ----------
        let sS = '  Fax No.: ' + name.substring(8);
        if (ri.Type === ReportItemType.FormulaField) sS += ' (Formula Field)';
        faxFields.push({ field: sS });

        if (ri.Type === ReportItemType.SQLDataField && ri.SourceData?.length) {
          const src = this.buildLegacySourceString(ri.SourceData);
          faxFields.push({ field: '     ' + src });
        }
      } else if (name.startsWith('FaxSendTo_')) {
        // ---------- Fax To Fields ----------
        let sS = '  To: ' + name.substring(10);
        if (ri.Type === ReportItemType.FormulaField) sS += ' (Formula Field)';
        faxFields.push({ field: sS });

        if (ri.Type === ReportItemType.SQLDataField && ri.SourceData?.length) {
          const src = this.buildLegacySourceString(ri.SourceData);
          faxFields.push({ field: '     ' + src });
        }
      } else if (name.startsWith('SendFormat_')) {
        riSendFormat = ri;
      }
    }

    // ---------- Send Format ----------
    if (riSendFormat) {
      let sS = '  ' + riSendFormat.DisplayName.substring(11);
      if (riSendFormat.Type === ReportItemType.FormulaField) sS += ' (Formula Field)';
      sendFormatFields.push({ field: sS });

      if (riSendFormat.Type === ReportItemType.SQLDataField && riSendFormat.SourceData?.length) {
        const src = this.buildLegacySourceString(riSendFormat.SourceData);
        sendFormatFields.push({ field: '     ' + src });
      }
    }

    return {
      documentFields,
      sendFormatFields,
      emailFields,
      faxFields,
    };
  }

  onDocument(name: string) {
    this.subSink.sink = this.coreService.getSiteParameter('REPORT TEMP PATH').subscribe((path) => {
      if (path) {
        if (this.data.Report.ReportStyle !== ReportType.WordDocument) {
          const confirmRef = this.modalService.show(
            MessageComponent,
            Utilities.getModalOptions<MessageComponent>(
              {
                title: 'Download Document',
                message: `Envelopes, Labels, and Listings are generated as downloadable files. Do you want to proceed with the download?`,
                iconDisplay: false,
                responseButtons: [
                  { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
                  { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
                ],
              },
              'message-dialog'
            )
          );
          const sub = confirmRef.onHidden.subscribe(() => {
            sub.unsubscribe();
            if (confirmRef.content.value === 'Yes') {
              const downloadId = `doc-download-${Date.now()}`;
              const channel = new BroadcastChannel(downloadId);
              channel.onmessage = (event) => {
                if (event.data === 'success') {
                  this.toastService.genericToast(`${name} downloaded successfully`, '', 'success');
                  channel.close();
                }
              };
              window.open(this.generateRDEURL(name, downloadId), '_blank');
            }
          });
        } else {
          window.open(this.generateRDEURL(name), '_blank');
        }
      } else {
        this.toastService.ErrorToast(
          'Something went wrong',
          'The temporary folder for storing reporting files is either not specified or lacks read/write permissions. Please reach out to your system administrator.'
        );
      }
    });
  }

  private generateRDEURL(name: string, downloadId?: string): string {
    let baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const userId = this.authenticationService.getUser().OID.toString();
    const sessionID = this.authenticationService.getSessionId().toString();
    const type = 'single';
    const params = new URLSearchParams({
      name,
      functionCode: this.functionCode,
      patientOID: this.patientOID,
      encounterOID: this.encounterOID,
      userId,
      sessionID,
      type,
    });
    if (this.episodeOID) {
      params.set('episodeOID', this.episodeOID);
    }
    if (downloadId) {
      params.set('downloadId', downloadId);
    }
    return `${baseHref}#/document-viewer?${params.toString()}`;
  }
}
