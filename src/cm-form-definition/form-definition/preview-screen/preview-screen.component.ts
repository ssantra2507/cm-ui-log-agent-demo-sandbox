import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Subscription } from 'rxjs';

@Component({
  standalone: false,
  selector: 'cm-app-preview-screen',
  templateUrl: './preview-screen.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./preview-screen.component.scss'],
})
export class PreviewScreenComponent implements OnInit, OnDestroy {
  PreviewClassName: string = 'main-content-pt-header-expanded-without-patient';
  constructor(protected fb: FormBuilder, private formDefinitionService: FormDefinitionService) {}
  public previewSubscription: Subscription;
  public theForm = this.fb.group({});

  ngOnInit(): void {
    this.formDefinitionService.PreviewClass$.subscribe((className: string) => {
      this.PreviewClassName = className;
    });
  }

  ngOnDestroy(): void {
    if (this.previewSubscription) {
      this.previewSubscription.unsubscribe();
    }
  }
}
