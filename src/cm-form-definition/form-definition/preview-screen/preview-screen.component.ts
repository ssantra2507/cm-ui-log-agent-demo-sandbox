import { Component } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';

@Component({
  selector: 'cm-app-preview-screen',
  templateUrl: './preview-screen.component.html',
  styleUrls: ['./preview-screen.component.scss'],
})
export class PreviewScreenComponent {
  constructor(protected fb: FormBuilder) {}

  public theForm = this.fb.group({});
}
