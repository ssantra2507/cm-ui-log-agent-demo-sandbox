import { Component, ViewChild, OnInit, ElementRef, AfterViewInit, Input } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import WebViewer, { WebViewerInstance } from '@pdftron/webviewer';
import { NgxSpinnerService } from 'ngx-spinner';

import { FileService } from 'src/cm-services/core/file.service';

@Component({
  selector: 'web-viewer',
  templateUrl: './webviewer.component.html',
  styleUrls: ['./webviewer.component.css'],
})
export class WebViewerComponent implements OnInit, AfterViewInit {
  @ViewChild('viewer', { static: true }) viewer: ElementRef;
  @Input() public extension: string;
  @Input() public fileOID: number;

  wvInstance: WebViewerInstance;
  constructor(public modalRef: BsModalRef, private fileService: FileService, private spinner: NgxSpinnerService) {}
  ngOnInit() {
    this.spinner.show();
    this.wvDocumentLoadedHandler = this.wvDocumentLoadedHandler.bind(this);
  }
  public close(): void {
    this.modalRef?.hide();
  }
  wvDocumentLoadedHandler(): void {}

  ngAfterViewInit(): void {
    if (this?.extension === 'tiff') {
      this.loadTiffWebViewer();
    } else {
      this.loadWebViewer();
    }
  }
  /**
   * This method will load WebViewer for MS Office Extn File Formats and also PDf files
   */
  public loadWebViewer() {
    this.fileService.openFile(this.fileOID).subscribe((blob) => {
      // The following code initiates a new instance of WebViewer.
      WebViewer(
        {
          path: 'wv-resources/lib',
        },
        this.viewer.nativeElement
      ).then((instance) => {
        this.wvInstance = instance;
        this.setWebViewerSettings(instance);
        instance.UI.loadDocument(blob, { extension: this.extension });
        this.spinner.hide();

        this.viewer.nativeElement.addEventListener('pageChanged', (e) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const [pageNumber] = e.detail;
        });
        instance.Core.documentViewer.addEventListener('documentLoaded', this.wvDocumentLoadedHandler);
        instance.Core.documentViewer.zoomTo(1);
      });
    });
  }
  /** This Method wil set the WebViewerSettings */
  public setWebViewerSettings(instance: WebViewerInstance) {
    let FitMode = instance.UI.FitMode;
    instance.UI.setFitMode(FitMode.FitWidth);
    // The below settings are required not to show any the features like Annotations, download, Print TextSelection options
    instance.UI.setToolbarGroup(instance.UI.ToolbarGroup.VIEW);
    instance.UI.disableElements(['panToolButton']);
    instance.UI.disableElements(['leftPanelButton']);
    instance.UI.disableElements(['pageNavOverlay']);
    instance.UI.disableFeatures([instance.UI.Feature.TextSelection]);
    instance.UI.disableFeatures([instance.UI.Feature.Annotations]);
    instance.UI.disableFeatures([instance.UI.Feature.Ribbons]);
    instance.UI.disableFeatures([instance.UI.Feature.NotesPanel]);
    instance.UI.disableFeatures([instance.UI.Feature.FilePicker]);
    instance.UI.disableFeatures([instance.UI.Feature.Print]);
    instance.UI.disableFeatures([instance.UI.Feature.Download]);
  }
  /** Method to load WebViewer for .TIFF file formats
   * tiff/TIFF file formats are not supported for Preview on Chrome Browser. They are supported in Safari and iPad.
   * To preview the tiff files in Chrome Browser, using PdfTron WebViwer - full API version which will support .tiff file format
   */
  public loadTiffWebViewer() {
    this.fileService.openFile(this.fileOID).subscribe((blob) => {
      this.spinner.hide();
      // The following code initiates a new instance of WebViewer.
      WebViewer(
        {
          path: 'wv-resources/lib',
          fullAPI: true,
        },
        this?.viewer?.nativeElement
      ).then(async (instance) => {
        const { PDFNet } = instance.Core;
        let doc = null;
        const licenseKey = ''; // will be replaced by Actual License Key
        const url = window?.URL?.createObjectURL(blob);
        await PDFNet.runWithoutCleanup(async () => {
          // create an empty document
          doc = await PDFNet?.PDFDoc?.create();
          doc.initSecurityHandler();
          doc.lock();
          const tiffFile = await PDFNet?.Filter?.createURLFilter(url);
          await PDFNet.Convert.fromTiff(doc, tiffFile);
          doc.unlock();
        }, licenseKey);
        //load document with tiff
        this.setWebViewerSettings(instance);
        instance.UI.loadDocument(doc);
        this.spinner.hide();
        instance.Core.documentViewer.addEventListener('documentLoaded', this.wvDocumentLoadedHandler);
        instance.Core.documentViewer.zoomTo(1);
      });
    });
  }
}
