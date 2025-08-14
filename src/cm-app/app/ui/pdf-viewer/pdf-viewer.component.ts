import { HttpClient } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA, Component, OnInit } from '@angular/core';
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { DocumentService } from 'src/cm-services/core/document.service';

@Component({
  selector: 'cm-app-pdf-viewer',
  standalone: true,
  imports: [NgxExtendedPdfViewerModule, NgxSpinnerModule],
  templateUrl: './pdf-viewer.component.html',
  styleUrl: './pdf-viewer.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PdfViewerComponent implements OnInit {
  pdfSrc: any;
  fileId: any;
  loading: boolean;
  constructor(
    private http: HttpClient,
    private spinner: NgxSpinnerService,
    private sanitizer: DomSanitizer,
    private documentService: DocumentViewerService,
    private route: ActivatedRoute
  ) {}
  ngOnInit(): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loading = true;
    this.route.queryParamMap.subscribe((params) => {
      this.fileId = params.get('id');
      console.log('File ID from URL:', this.fileId);

      if (this.fileId) {
        // Call your PDF load function here
        this.documentService.getFileByOID(this.fileId).subscribe((blob: any) => {
          if (blob) {
            const blobUrl = URL.createObjectURL(blob);
            console.log('bloburl', blobUrl);
            this.pdfSrc = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
            console.log(this.pdfSrc);
            this.loading = false;
            console.log(this.pdfSrc);
            this.spinner.hide();
          }
        });
      }
    });
  }

  // ngOnInit() {
  //   this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

  //   this.route.queryParamMap.subscribe((params) => {
  //     this.fileId = params.get('id');
  //     console.log('File ID from URL:', this.fileId);

  //     if (this.fileId) {
  //       // Call your PDF load function here
  //       this.http
  //         .get(`https://localhost:5001/api/DocumentViewer/GetFileByOID/${this.fileId}`, { responseType: 'blob' })
  //         .subscribe(
  //           (blob) => {
  //             console.log(blob);
  //             if (blob) {
  //               const blobUrl = URL.createObjectURL(blob);
  //               this.pdfSrc = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
  //               console.log(this.pdfSrc);
  //               this.spinner.hide();
  //             }
  //             // this.pdfSrc = new Uint8Array(data);

  //             // const reader = new FileReader();
  //             // reader.onload = () => {
  //             //   console.log('Base64 data:', reader.result); // should start with data:application/pdf;base64,...

  //             //   this.pdfSrc = reader.result as string;
  //             // };
  //             // reader.readAsDataURL(blob);
  //           },
  //           (error) => {
  //             console.error('Failed to fetch PDF:', error);
  //           }
  //         );
  //     }
  //   });
  // }
}
