import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Input } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-footer',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  @Input() isInquiry: boolean;
}
