import { Component, ElementRef, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { saveAs } from 'file-saver';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { FileDictTerm } from 'projects/cm-midas-api';
import { FileAttachment } from 'src/cm-model/core';
import { FileService } from 'src/cm-services/core/file.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { take } from 'rxjs';
import { FileViewerComponent } from '../fileviewer/fileviewer.component';
import {
  validFileType,
  supportedExtensions,
  SupportedFilesMessage,
  ErrormessageText,
  headerText,
} from './attachfile.const';

/** Attach file component. */
@Component({
  standalone: false,
  selector: 'core-attachfile-modal',
  templateUrl: './attachfile.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./attachfile.component.scss'],
})

/** Class Definition for Attachfile Component */
export class AttachfileComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** File Selector */
  @ViewChild('fileSelector') fileSelector: ElementRef;
  /** List of files currently uploaded or attached */
  public Files: FileAttachment[];

  public isInquiry: boolean;

  public disableFields: boolean;

  /** Save Changes boolean will determine if we hit the ok or cancel button. */
  public SaveChanges = false;

  /** Closed will indicate if the form is closed or not to allow subscriptions on child modals to not trigger the close event  */
  public Closed = false;

  /** Flag that indicates whether the OK button should be enabled */
  public EnableOKbutton: { flag: boolean };
  /** Flag that indicates whether new files may be attached */
  public ViewOnly: boolean;
  /** Flag that indicates whether uer has permissions to delete files */
  public CanDeleteFiles: boolean;
  /** Sequence number of file to be previewed */
  public ShowImagePreview: number;
  /** handle for modal panel */
  private messageRef: BsModalRef;
  /** List of files to be deleted (array of OIDs) */
  private DeleteList: FileAttachment[];
  /** Preview URL */
  public PreviewURL: string | ArrayBuffer | SafeUrl;
  /** Title is the title of the dialog box */
  public Title = '';
  /** File Extension */
  private fileExtension = '';
  /** Allowed file formats for upload */
  private validFileTypes = validFileType;
  /** Supported extensions */
  public readonly supportedExtensions = supportedExtensions;

  /** Constructor for current instance
   * @param attachRef is the modal panel for the settings
   * @param modalService is the service handling modal pop-ups
   * @param fileService is the service for file uploads
   * @param authenticationService is the service for authentication
   * @param toastr is the service providing toastr notifications
   * @param helpService is the instance of Help Service.
   */
  constructor(
    public attachRef: BsModalRef,
    private modalService: BsModalService,
    private fileService: FileService,
    private authenticationService: AuthenticationService,
    private coreService: CoreService,
    private toastr: ToastrService,
    private spinner: NgxSpinnerService,
    protected helpService: HelpService,
    private domSanitizer: DomSanitizer,
    protected toastService: ToastNotificationService
  ) {
    super();
  }

  /** Initialize current instance */
  ngOnInit() {
    this.SaveChanges = false;
    this.Closed = false;
    this.EnableOKbutton = { flag: false };
    this.CanDeleteFiles = false;
    this.ShowImagePreview = -1;
    this.DeleteList = new Array();
    this.CanDeleteFiles = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'LFDEL',
      true,
      false,
      true,
      false
    );
  }

  /** Destroy current instance */
  ngOnDestroy() {
    this.spinner.hide();
    super.ngOnDestroy();
  }

  /** Upload file
   * @param event - The event listing the files
   */
  public fileChange(event): void {
    const fileList: FileList = event.target.files;
    let [skipIndices, invalidFormats] = this.validateFileType(fileList);
    let linebreak = '';
    let messages = '';
    let message = '';
    let count = 0;
    let header = '';
    let caption = '';
    const ok = [];
    let reponseStatus: boolean = true;
    if (skipIndices?.length) {
      header = `Invalid File Format${skipIndices?.length > 1 ? 's' : ''}`;
      messages = `Sorry, .${invalidFormats.join(', .')} ${SupportedFilesMessage}`;
      this.openMessage(
        header,
        messages,
        MessageIcon.warning,
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }],
        -1
      );
      return;
    }
    for (let i0 = 0; i0 < fileList.length; i0++) {
      const file: File = fileList[i0];
      ok[i0] = true;
      if (file.size < 1) {
        message = file.name + ' has no contents and cannot be uploaded.';
        messages = messages + linebreak + message;
        linebreak = '<br/>';
        count++;
        ok[i0] = false;
      }
    }
    if (count > 0) {
      caption = 'Empty File';
      if (count > 1) {
        caption = caption + 's';
      }
      header = header === '' ? caption : 'Multiple Issues Found';
    }
    count = 0;
    for (let i0 = 0; i0 < fileList.length; i0++) {
      const file: File = fileList[i0];
      if (file.size > 100000000) {
        message = `${file.name} cannot be uploaded.`;
        messages = messages + linebreak + message;
        linebreak = '<br/>';
        count++;
        ok[i0] = false;
      }
    }
    if (count > 0) {
      caption = 'Invalid File';
      if (count > 1) {
        caption = caption + 's';
      }
      header = header === '' ? caption : 'Multiple Issues Found';
      messages = messages + '<br/>Files cannot be larger than 25 MB.';
    }
    count = 0;
    for (let i0 = 0; i0 < fileList.length; i0++) {
      const file: File = fileList[i0];
      let same = '';
      for (const _file of this.Files) {
        if (_file.Name === file.name) {
          same = _file.Linked ? 'attached' : 'uploaded';
        }
      }
      if (same !== '') {
        message = 'A file of the name "' + file.name + '" is already ' + same + '.';
        messages = messages + linebreak + message;
        linebreak = '<br/>';
        count++;
        ok[i0] = false;
      }
    }
    if (count > 0) {
      caption = 'Already Exists';
      header = header === '' ? caption : 'Multiple Issues Found';
    }
    for (let i = 0; i < fileList.length; i++) {
      const file: File = fileList[i];
      if (ok[i]) {
        this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
        this.subSink.sink = this.fileService.fileChange(event, i).subscribe(
          (response) => {
            if (response === 0) {
              if (reponseStatus) {
                this.spinner.hide();
                header = headerText;
                messages = ErrormessageText;
                reponseStatus = false;
                this.openMessage(
                  header,
                  messages,
                  MessageIcon.warning,
                  [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }],
                  -1
                );
                return;
              }
            } else {
              this.spinner.hide();
              this.Files.push({ Name: file.name, OID: response, Linked: false });
              this.EnableOKbutton.flag = true;
              this.ShowImagePreview = this.Files.length - 1;
            }
          },
          (err) => {
            this.spinner.hide();
            console.log('Upload Error: ' + err);
          }
        );
      }
    }
    if (messages !== '') {
      this.openMessage(
        header,
        messages,
        MessageIcon.warning,
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }],
        -1
      );
    }
  }

  /** Determine whether this user has permission to delete this file
   *  @param index is the sequence number of the file
   *  @returns flag indicating whether this user has permission
   */
  public canDeleteFile(index: number): boolean {
    let permission = true;
    if (this.Files[index].Linked) {
      permission = this.CanDeleteFiles;
    }
    // Override permissions for RDE access
    if (!this.authenticationService.isAppModeCM()) {
      return true;
    }
    return permission;
  }

  /** Close Settings panel */
  private close(): void {
    this.attachRef.hide();
  }

  /** Disable OK button?
   * @returns a flag indicating whether or not to disable the OK button
   */
  public disableOK(): boolean {
    let flag = true;
    if (this.EnableOKbutton) {
      flag = !this.EnableOKbutton.flag;
    }
    return flag;
  }

  /** Select row for preview
   *  @param index is the sequence number of the file to be selected
   */
  public selectRow(index: number): void {
    this.ShowImagePreview = index;
    const type = this.getFileType().toLowerCase();
    if (type === 'png' || type === 'jpeg' || type === 'jpg' || type === 'gif') {
      this.PreviewURL = ' ';
      this.subSink.sink = this.fileService.downloadFile(this.Files[index].OID).subscribe((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          this.PreviewURL = this.domSanitizer.bypassSecurityTrustUrl(reader.result as string);
        };
        reader.readAsDataURL(blob);
      });
    } else {
      this.PreviewURL = null;
    }
    let row = null;
    for (let ii = 0; ii < this.Files.length; ii++) {
      row = document.getElementById('UploadRow_' + ii);
      if (row) {
        row.style.backgroundColor = ii === index ? '#dae8ff' : 'white';
      }
    }
  }

  /** Extract file type from file name
   *  @returns string indicating the file type
   */
  private getFileType(): string {
    let type = '';
    if (this.ShowImagePreview > -1) {
      if (this.Files) {
        if (this.Files[this.ShowImagePreview]) {
          const name: string = this.Files[this.ShowImagePreview].Name;
          const dot = name.lastIndexOf('.') + 1;
          type = name.substr(dot);
        }
      }
    }
    return type;
  }

  /** Download uploaded file
   *  @param index is the sequence number of the file to be downloaded
   */
  public downloadFile(index: number): void {
    this.subSink.sink = this.fileService
      .downloadFile(this.Files[index].OID)
      .subscribe((blob) => saveAs(blob, this.Files[index].Name));
  }

  /** This Method will open a FileViewer Component to Preview the Media Files, Image File Types */
  private openFileViewer(index: number) {
    const modalOptions = Utilities.getModalOptions<FileViewerComponent>(
      {
        fileOID: this?.Files[index]?.OID,
        fileExtension: this.fileExtension,
      },
      'patient-lookup-modal'
    );
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.modalService.show(FileViewerComponent, modalOptions);
  }

  /** Preview the File in the Browser with out downloading to Users Downloads Folder
   * Depending on the File Extension types, this will open the files.
   * HTML5 Audio/Video Controls for Media Files,
   * Image controls for Image Files
   * ngx-extended-pdf-viewer for all the doc files. All the Doc files are converted to pdf using LibreOffice JDK file converter service
   * @param index : Index is the index of Selected file in the Attachments list
   */
  private previewFile(index: number) {
    switch (this.getFileExtension(index)) {
      case 'mp3':
      case 'wav':
      case 'ogg':
      case 'mp4':
      case 'webm':
      case 'bmp':
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
      case 'svg':
      case 'pdf':
      case 'xlsx':
      case 'xls':
      case 'docx':
      case 'doc':
      case 'pptx':
      case 'ppt':
      case 'tiff':
      case 'rtf':
      case 'txt':
      case 'csv':
        this.openFileViewer(index);
        break;
      // For the file types other than above mentioned, a default case as download file with a warning msg to the User. //
      // will revisit later based on the requirement
      default:
        this.downloadMiscFiles(index);
        break;
    }
  }
  /** This method will display a Warning msg to the user wh
  /** This method will display a Warning msg to the user when trying to open files which are not supported for preview */
  public downloadMiscFiles(index) {
    let headerMsg = 'Preview not Available';
    let warningMsg =
      'The File' +
      ' ' +
      this.Files[index]?.Name +
      ' cannot be previewed because it' +
      '<br/>' +
      'is not a supported file type. Choose the download option instead. ';

    this.openMessage(
      headerMsg,
      warningMsg,
      MessageIcon.warning,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }],
      -1
    );
  }
  /** Gets the Extension of File selected
   * @Param is the index of the Selected file from the Attachments list
   */
  public getFileExtension(index: number): string {
    const name: string = this.Files[index]?.Name;
    const dot = name.lastIndexOf('.') + 1;
    this.fileExtension = name?.substr(dot)?.toLowerCase();
    return this.fileExtension;
  }

  /** Delete uploaded file
   *  @param index is the sequence number of the file to be deleted
   */
  public deleteFile(index: number): void {
    let header = 'Confirm Delete Attachment';
    if (!this.Files[index].Linked) {
      header = 'Confirm Delete Uploaded File';
    }
    this.openMessage(
      header,
      'Are you sure you want to delete "' + this.Files[index].Name + '"?',
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'OK', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      index
    );
  }

  /** Add an attached file
   * @returns handle to service
   */
  public addFile(): void {
    this.fileSelector.nativeElement.click();
  }

  /** Action for Cancel button */
  public cancel(): void {
    let OKtoCancel = true;
    let FileList = '';
    const ToBeDeleted: FileAttachment[] = new Array();
    for (const item of this.DeleteList) {
      if (!item.Linked) {
        ToBeDeleted.push(item);
        OKtoCancel = false;
        FileList = FileList + '<br/>' + item.Name;
      }
    }
    for (const _file of this.Files) {
      if (!_file.Linked) {
        OKtoCancel = false;
        FileList = FileList + '<br/>' + _file.Name;
      }
    }
    if (OKtoCancel) {
      this.Closed = true;
      this.close();
    } else {
      // It was decided (2018-01-21) to delete the files without warning
      for (let ii = this.Files.length; ii > 0; ii--) {
        if (!this.Files[ii - 1].Linked) {
          this.deleteOneUploadedFile(this.Files[ii - 1].OID);
        }
      }
      for (const item of this.DeleteList) {
        if (!item.Linked) {
          this.deleteOneUploadedFile(item.OID);
        }
      }
      this.Closed = true;
      this.close();
    }
  }

  /** Link newly attached files to episode */
  public save(): void {
    this.coreService.fileDirty.next(true);
    let anyFiles = false;
    let anyDeleted = false;
    let newFiles: FileDictTerm[] = new Array();
    for (const item of this.DeleteList) {
      this.deleteOneUploadedFile(item.OID);
      anyDeleted = true;
    }
    if (anyDeleted) {
      newFiles = new Array();
      for (const _file of this.Files) {
        if (_file.Linked) {
          newFiles.push({ File: _file });
        }
      }
      this.SaveChanges = true;
    }
    newFiles = new Array();
    let addFiles: FileDictTerm = null;
    for (const _file of this.Files) {
      addFiles = { File: { Name: _file.Name, OID: _file.OID } };
      newFiles.push(addFiles);
      if (!_file.Linked) {
        anyFiles = true;
      }
    }
    if (!anyFiles) {
      if (!anyDeleted) {
        this.openMessage(
          'No Action Taken',
          'All listed files are already attached to this episode, no new files added...',
          MessageIcon.info,
          [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }],
          -1
        );
      }
    } else {
      this.SaveChanges = true;
    }
    this.Closed = true;
    this.close();
  }

  /** Mark one uploaded file as delete
   *  Don't really delete it until the user clicks on Save.
   *  @param index is the sequence number of the file to be deleted
   */
  private deleteUploadedFile(index: number): void {
    this.ShowImagePreview = -1;
    this.PreviewURL = null;
    this.DeleteList.push(this.Files[index]);
    this.Files.splice(index, 1);
    this.EnableOKbutton.flag = false;
    for (const _file of this.Files) {
      if (!_file.Linked) {
        this.EnableOKbutton.flag = true;
      }
    }
    for (const item of this.DeleteList) {
      if (item.Linked) {
        this.EnableOKbutton.flag = true;
      }
    }
  }

  /** Actually delete one uploaded file
   *  @param OID is the OID in the Cache database of the file to be deleted
   */
  private deleteOneUploadedFile(OID: number): void {
    this.fileService.deleteUploadedFile(OID).pipe(take(1)).subscribe(
      (response) => {
        if (response) {
          for (let ii = 0; ii < this.Files.length; ii++) {
            if (this.Files[ii].OID === OID) {
              this.Files.splice(ii, 1);
              break;
            }
          }
        }
      },
      (err) => console.log(err)
    );
  }

  /** Open message box with info about status of latest activity
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param cancelText is the text for the cancel button
   * @param buttons is the array of texts and values for the other buttons, if any
   * @param cancelStyle is the display style for the cancel button (default is btn-light)
   * @param index is the index in the file list in case the user decides to act on it.
   */
  private openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    buttons: ModalResponseButton[],
    index: number
  ): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        if (this.messageRef.content.formsaved) {
          if (this.messageRef.content.value === 'Save') {
            // this.saveButton();
          }
          if (this.messageRef.content.value === 'Leave') {
            this.Closed = true;
            this.close();
          }
          if (this.messageRef.content.value === 'DeleteOrphan') {
            for (let ii = this.Files.length; ii > 0; ii--) {
              if (!this.Files[ii - 1].Linked) {
                this.deleteOneUploadedFile(this.Files[ii - 1].OID);
              }
            }
            for (const item of this.DeleteList) {
              if (!item.Linked) {
                this.deleteOneUploadedFile(item.OID);
              }
            }
            this.Closed = true;
            this.close();
          }
          if (this.messageRef.content.value === 'Delete') {
            this.deleteUploadedFile(index);
          }
        }
      }
    });
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('FileLink_LinkFiles');
  }

  private validateFileType(fileList: FileList) {
    let skipIndices: number[] = [];
    let invalidFileFormatss = new Set();
    for (let i = 0; i < fileList?.length; i++) {
      if (!(this.validFileTypes.includes(fileList?.item(i)?.type) && this.textFilesCheck(fileList?.item(i)))) {
        skipIndices.push(i);
        invalidFileFormatss.add(fileList.item(i)?.name.split('.').slice(-1));
      }
    }
    return [skipIndices, [...invalidFileFormatss]];
  }

  private textFilesCheck(file: File) {
    const fileExt = file?.name?.split('.');
    return (
      file?.type !== 'text/plain' || (file?.type === 'text/plain' && fileExt?.length > 1 && fileExt?.at(-1) === 'txt')
    );
  }
}
