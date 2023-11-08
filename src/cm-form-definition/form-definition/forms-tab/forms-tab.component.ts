import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UntypedFormGroup } from '@angular/forms';
import { FocusRestrictionModalComponent } from '../focus-restriction-modal/focus-restriction-modal.component';
import { DictionaryService } from 'src/cm-services/public-api';

@Component({
  selector: 'cm-app-forms-tab',
  templateUrl: './forms-tab.component.html',
  styleUrls: ['./forms-tab.component.scss'],
})
export class FormsTabComponent extends MidasTabPushComponent<number> implements OnInit, OnChanges, OnDestroy {
  @Input() PromptColumnWidth;
  @Input() AllowLoadFromLastEntry;
  @Input() FocusRestriction;
  @Input() formDesignerType;
  @Input() theForm: UntypedFormGroup;
  isAllowLastEntryData: boolean = false;
  isFocusDefinition: boolean = false;
  focusRestrictionData: string = '';
  isRDE: boolean = false;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    protected route: ActivatedRoute,
    private bsModalRef: BsModalRef,
    private dictService:DictionaryService
  ) {
    super(modalService, cdRef);
    this.dictService.getSelectedValue().subscribe(data => {
      this.FocusRestriction.Name = data?.DisplayValue;
      this.FocusRestriction.Code = data?.Code;
      this.FocusRestriction.OID = data?.OID;
      this.theForm.get('FocusRestriction').setValue(this.FocusRestriction);
    });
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
    if (changes?.PromptColumnWidth) {
      this.theForm?.get('PromptColumnWidth')?.setValue(this.PromptColumnWidth);
      this.theForm?.markAsPristine();
    }
    if (changes?.AllowLoadFromLastEntry) {
      this.theForm?.get('AllowLoadFromLastEntry')?.setValue(this.AllowLoadFromLastEntry);
      this.theForm?.markAsPristine();
    }
    if (changes?.FocusRestriction) {
      this.theForm?.get('FocusRestriction')?.setValue(this.FocusRestriction);
      this.theForm?.markAsPristine();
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
    
  }
}
