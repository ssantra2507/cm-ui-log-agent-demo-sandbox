import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  OnInit,
  ElementRef,
  ViewEncapsulation,
  Output,
  EventEmitter,
  ChangeDetectorRef,
} from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
@Component({
  selector: 'cm-app-entries',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './entries.component.html',
  styleUrl: './entries.component.scss',
})
export class EntriesComponent implements OnChanges, OnInit {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Output() selectedRow = new EventEmitter<object>();
  private attachModalRef: BsModalRef;
  public isTabDevice: boolean;
  public rowBasedContextList: ISymplContextualMenuItem[] = [];

  constructor(
    protected fb: UntypedFormBuilder,
    private uiControlService: UIControlComponentService,
    private cmValidators: CMValidators,
    public elementRef: ElementRef,
    protected authenticationService: AuthenticationService,
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    this.rowBasedContextList = this.setDefaultMenuItems();
  }
  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
  }
  public closeRowExpansion(index): void {
    let Btn: string = 'btnName' + index;
    const btnSelct = `#${Btn}`;
    const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
    eleValue.click();
  }
  get avoidableDeniedDays(): UntypedFormArray {
    return this.theForm.get('AvoidableDeniedDays') as UntypedFormArray;
  }
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }
  public getSelectedRows(rowData) {
    this.selectedRow.emit(rowData);
  }
  public CountFiles(rowData) {
    const f = new Filefunctions();
    return rowData ? f.CountFiles(rowData) : 0;
  }
  public AttachFiles(rowData, event?) {
    this.handleRowEdit(event);
    const f = new Filefunctions();
    f.AttachFile(rowData, this.attachModalRef, this.isInquiry, 'Avoidable/Denied Days', this.modalService, []);
  }
  public setDefaultMenuItems(isInquiryMode: boolean = false) {
    return [
      {
        text: 'Duplicate',
        icon: 'pi si-copy',
        key: 'CloneRow',
        disabled: !isInquiryMode,
      },

      {
        text: 'Delete',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled: isInquiryMode,
      },
    ];
  }
  oncontextMenuClick(menuItemKey: string, rowIndex, gridData): void {
    switch (menuItemKey) {
      case 'CloneRow':
        //this.cloneRow(rowIndex, gridData);
        return;
      case 'Delete':
        // this.removeRow(rowIndex, gridData);
        return;
    }
    console.log(rowIndex, gridData);
  }
  handleRowEdit(event) {
    event?.stopPropagation();
  }
}
