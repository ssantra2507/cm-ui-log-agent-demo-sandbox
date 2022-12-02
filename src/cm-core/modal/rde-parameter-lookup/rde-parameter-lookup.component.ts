import { Component, OnInit } from '@angular/core';
import { DictTerm } from 'projects/cm-midas-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';
import { BsModalRef } from 'ngx-bootstrap/modal';

@Component({
  selector: 'cm-app-openremotedataentryparameter',
  templateUrl: './rde-parameter-lookup.component.html',
  styleUrls: ['./rde-parameter-lookup.component.scss'],
})
export class RdeParameterLookupComponent implements OnInit {
  cmFunction: CMFunction;
  /** object containing message panel */
  messageRef: BsModalRef;
  /** the title of the form */
  isReady: boolean = true;
  title: string = '';
  closeFormRef: BsModalRef;
  /**  Facility: Used as a search parameter  */
  remote: DictTerm = null;
  /*** @param helpService is the instance of Help Service
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   */
  constructor(protected helpService: HelpService, public modalRef: BsModalRef) {}

  ngOnInit(): void {}
  /** Loads Help Documentation */
  /**  close - closes the modal  */
  public close(): void {
    this.modalRef.hide();
    // if (!this.addRemoteDataEntryButton) {
    //   this.modalRef.hide();
    // } else if (this.addRemoteDataEntryButton === true && this.theForm.get('rdeName').dirty) {
    //   const modalOptions = Utilities.getModalOptions<MessageComponent>(
    //     {
    //       title: constantRDE.UnsavedChanges,
    //       message: constantRDE.CloseMessage,
    //       icon: MessageIcon.warning,
    //       cancelbuttontext: 'Cancel',
    //       responseButtons: [
    //         { text: 'Save Changes', value: 'Save' },
    //         { text: 'Discard Changes', value: 'Discard' },
    //       ],
    //     },
    //     'message-dialog'
    //   );
    // //   this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);
    //   this.subSink.sink = this.modalService.onHidden.subscribe(() => {
    //     if (this.closeFormRef?.content?.formclosed) {
    //       if (this.closeFormRef?.content?.value === 'Save') {
    //         /** Save / Discard not yet completed , need to integrate on uocoming sprint */
    //         this.saveRemoteDataEntry();
    //       } else if (this.closeFormRef.content.value === 'Discard') {
    //         this.addRemoteDataEntryButton = false;
    //         this.theForm.get('rdeName').setValue('');
    //       }
    //     }
    //   });
    // } else if (this.addRemoteDataEntryButton || !this.theForm.get('rdeName').dirty) {
    //   this.addRemoteDataEntryButton = false;
    //   this.theForm.get('rdeName').setValue('');
    // }
  }
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }

  /**Save the data */
  public saveRemoteDataEntry(): void {}
}
