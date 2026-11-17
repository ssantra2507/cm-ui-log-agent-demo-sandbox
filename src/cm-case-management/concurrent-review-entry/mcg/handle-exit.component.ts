import { DOCUMENT } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Inject, OnDestroy, OnInit, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'app-handle-exit',
  templateUrl: './handle-exit.component.html',
  styleUrls: ['./handle-exit.component.scss'],
  encapsulation: ViewEncapsulation.None,
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
})
export class MCGHandleExitComponent implements OnInit, OnDestroy {
  querySub: Subscription;

  constructor(private route: ActivatedRoute, @Inject(DOCUMENT) private document: Document) {}

  ngOnInit(): void {
    this.querySub = this.route.queryParams.subscribe((params) => {
      if (params) this.document.defaultView.parent.postMessage('MCG workflow complete');
    });
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }
}
