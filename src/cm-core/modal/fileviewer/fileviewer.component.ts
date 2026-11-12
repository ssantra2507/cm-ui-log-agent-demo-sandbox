import { Component, OnInit, AfterViewInit, Input, ViewChild, ElementRef, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { FileService } from 'src/cm-services/core/file.service';

@Component({
  standalone: false,
  selector: 'file-viewer',
  templateUrl: './fileviewer.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./fileviewer.component.scss'],
})
export class FileViewerComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() public fileOID: number;
  @Input() public fileExtension: string;
  @ViewChild('fileViewer') fileViewer: ElementRef;
  // Sanitized URL for the BlobURL
  public previewURL: string | SafeUrl | SafeResourceUrl | ArrayBuffer;
  // Booleans for FileExtn Types
  public imgExtnType: boolean = false;
  public videoExtnType: boolean = false;
  public audioExtnType: boolean = false;
  public miscExtnType: boolean = false;
  public txtExtnType: boolean = false;
  public docExtnType: boolean = false;
  constructor(
    public modalRef: BsModalRef,
    private fileService: FileService,
    private modalService: BsModalService,
    private spinner: NgxSpinnerService,
    private domSanitizer: DomSanitizer
  ) {}
  ngOnInit() {
    this.extnType(this.fileExtension);
    this.openFileViewer(this?.fileOID, this.fileExtension);
  }
  public close(): void {
    this.modalRef?.hide();
  }

  ngAfterViewInit(): void {}
  /**
   * Method to open the file for Preview
   * @param fileOID : OID of the File to be opened or preview
   * @param fileExtn : FileType Extension: ex: doc, pdf, xlsx,jpeg,bmp etc
   */

  public openFileViewer(fileOID: number, fileExtn: string) {
    this.previewURL = null;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.fileService.openFile(fileOID, fileExtn).subscribe((blob) => {
      if (this.docExtnType) {
        this.previewURL = blob;
      } else {
        this.previewURL = window.URL.createObjectURL(blob);
      }
      this.spinner.hide();
    });
  }
  ngOnDestroy() {
    window.URL.revokeObjectURL(this?.previewURL as string);
    this.modalRef.hide();
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }

  /**
   * Function to set the  ExtnType boolean for a given file extension
   * @param extension is fileType extension:
   */
  public extnType(fileExtension: string): void {
    switch (fileExtension) {
      case 'png':
      case 'bmp':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'svg':
        this.imgExtnType = true;
        break;
      case 'mp3':
      case 'wav':
      case 'ogg':
        this.audioExtnType = true;
        break;
      case 'mp4':
      case 'webm':
        this.videoExtnType = true;
        break;
      case 'docx':
      case 'doc':
      case 'xlsx':
      case 'xls':
      case 'pptx':
      case 'ppt':
      case 'pdf':
      case 'tiff':
      case 'txt':
      case 'rtf':
      case 'csv':
        this.docExtnType = true;
        break;
      default:
        this.miscExtnType = true;
        break;
    }
  }
}
