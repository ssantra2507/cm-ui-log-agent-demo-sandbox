import { Component } from '@angular/core';

@Component({
  selector: 'cm-app-inquiry-details-modal',
  standalone: true,
  imports: [],
  templateUrl: './inquiry-details-modal.component.html',
  styleUrl: './inquiry-details-modal.component.scss',
})
export class InquiryDetailsModalComponent {
  isOpen = false;

  openModal() {
    this.isOpen = true;
  }

  closeModal() {
    this.isOpen = false;
  }
}
