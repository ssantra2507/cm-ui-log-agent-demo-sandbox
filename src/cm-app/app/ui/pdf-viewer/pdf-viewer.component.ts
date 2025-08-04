import { CUSTOM_ELEMENTS_SCHEMA, Component } from '@angular/core';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';

@Component({
  selector: 'cm-app-pdf-viewer',
  standalone: true,
  imports: [NgxExtendedPdfViewerModule],
  templateUrl: './pdf-viewer.component.html',
  styleUrl: './pdf-viewer.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PdfViewerComponent {
  pdfSrc;
}
