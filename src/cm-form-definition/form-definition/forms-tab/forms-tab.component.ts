import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { constantRDE } from 'src/cm-core/classes/constant';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Dictionary } from 'projects/cm-midas-api';
import { FocusRestrictionInnerModalComponent } from './focus-restriction-inner-modal/focus-restriction-inner-modal.component';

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
    protected route: ActivatedRoute,
    private bsModalRef: BsModalRef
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
    if (this.defaultPromptWidth === undefined) {
      if (this.isFocusDefinition || this.isRDE) {
        this.promtWidth = constantRDE.defaultPromptValue;
      }
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.defaultPromptWidth) {
      this.promtWidth = this.defaultPromptWidth;
      this.isAllowLastEntryData = this.allowLoadFromLastEntry;
      this.focusRestrictionData = this.isFocusDefinition ? this.focusRestriction?.Name : '';
    }
  }

  triggerModal() {
    const modalOptions = Utilities.getModalOptions(
      {
        title: 'Add to dictionary',
        restrictionData: {
          desc: '',
          code: '',
          OID: 0
        },
        dictionaryType: Dictionary.FocusRestriction105,
        dictionaryName: 'FOCUS RESTRICTION'
      },
      'focus-restriction-inner-modal',
      false
    );
    modalOptions.ignoreBackdropClick = true;
    this.bsModalRef = this.modalService.show<FocusRestrictionInnerModalComponent>(FocusRestrictionInnerModalComponent, modalOptions);
    this.subSink.sink = this.modalService.onHidden.subscribe();
  }
}
