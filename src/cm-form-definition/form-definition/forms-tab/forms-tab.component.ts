import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { constantRDE } from 'src/cm-core/classes/constant';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { SubSink } from 'subsink';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FocusRestrictionModalComponent } from '../focus-restriction-modal/focus-restriction-modal.component';

@Component({
  selector: 'cm-app-forms-tab',
  templateUrl: './forms-tab.component.html',
  styleUrls: ['./forms-tab.component.scss'],
})
export class FormsTabComponent extends MidasTabPushComponent<number> implements OnInit, OnChanges, OnDestroy {
  @Input() defaultPromptWidth;
  @Input() allowLoadFromLastEntry;
  @Input() focusRestriction;
  @Input() formDesignerType;
  promtWidth: number = 0;
  isAllowLastEntryData: boolean = false;
  isFocusDefinition: boolean = false;
  focusRestrictionData: string = '';
  isRDE: boolean = false;
  public bsModalRef: BsModalRef;
  private subScription = new SubSink();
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

  onClickFocusRestriction() {
    const modalOptions = Utilities.getModalOptions<FocusRestrictionModalComponent>(
      {
        title: 'Focus restrictions dictionary',
        cancelbuttontext: 'Cancel',
      },
      'focus-restriction-dialog modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = false;
    const modalRef = this.modalService.show(FocusRestrictionModalComponent, modalOptions);
    this.subScription.sink = modalRef.content.passEntry.subscribe((data) => {
      this.focusRestrictionData = data.DisplayValue;
    });
  }

  ngOnDestroy() {
    this.subScription.sink.unsubscribe();
  }
}
