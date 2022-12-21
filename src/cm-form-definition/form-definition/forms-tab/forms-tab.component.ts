import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { constantRDE } from 'src/cm-core/classes/constant';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-forms-tab',
  templateUrl: './forms-tab.component.html',
  styleUrls: ['./forms-tab.component.scss'],
})
export class FormsTabComponent extends MidasTabPushComponent<number> implements OnInit, OnChanges {
  @Input() defaultPromptWidth;
  @Input() allowLoadFromLastEntry;
  @Input() focusRestriction;
  promtWidth: number = 0;
  isAllowLastEntryData: boolean = false;
  isFocusDefinition: boolean = false;
  focusRestrictionData: string;
  isRDE: boolean = false;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    protected route: ActivatedRoute
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.isFocusDefinition = this.route.snapshot.paramMap.get('FunctionCode') === 'FD' ? true : false;
    this.isRDE =
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDR' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEEHE' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDP'
        ? true
        : false;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.defaultPromptWidth) {
      if (this.isFocusDefinition || this.isRDE) {
        this.promtWidth = this.defaultPromptWidth ? this.defaultPromptWidth : constantRDE.defaultPromptValue ;
      } else {
        this.promtWidth = this.defaultPromptWidth;
      }
      this.promtWidth = this.defaultPromptWidth ? this.defaultPromptWidth : 120;
      this.isAllowLastEntryData = this.allowLoadFromLastEntry;
      this.focusRestrictionData = this.isFocusDefinition ? this.focusRestriction?.Name : '';
    }
  }
}
