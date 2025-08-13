import { HttpClient } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA, Component, OnInit } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { DocumentService } from 'src/cm-services/core/document.service';

@Component({
  selector: 'cm-app-pdf-viewer',
  standalone: true,
  imports: [NgxExtendedPdfViewerModule],
  templateUrl: './pdf-viewer.component.html',
  styleUrl: './pdf-viewer.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PdfViewerComponent implements OnInit {
  pdfSrc: any;
  constructor(
    private http: HttpClient,
    private sanitizer: DomSanitizer,
    private documentService: DocumentViewerService
  ) {}
  ngOnInit(): void {
    this.documentService.getDocument().subscribe((response: any) => {
      const blob = new Blob([response], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      this.pdfSrc = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    });
  }
}
