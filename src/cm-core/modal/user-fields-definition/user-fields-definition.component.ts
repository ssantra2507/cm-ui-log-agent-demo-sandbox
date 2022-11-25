import { Component, OnInit } from '@angular/core';
import { MidasFunctions, UserFieldItem } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { UserFieldDefinitionService } from 'src/cm-services/user-field-definition/user-field-definition.service';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { Navigation } from 'src/cm-core/classes/navigation';
import { AuthenticationService, EncounterService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { FormBuilder } from '@angular/forms';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';

@Component({
  selector: 'cm-app-user-fields-definition',
  templateUrl: './user-fields-definition.component.html',
  styleUrls: ['./user-fields-definition.component.scss'],
})
export class UserFieldsDefinitionComponent implements OnInit {
  title = 'User Fields Definition';
  functioncode: MidasFunctions;
  public userFieldItems: UserFieldItem[] = [];
  selectedUFD: number;
  navParams = {};
  messageRef: BsModalRef;
  nv: Navigation;
  cmFunction: CMFunction;

  /** class constructor
   * @param UserFieldDefinitionService
   */

   constructor(
    private userFieldDefinitionService: UserFieldDefinitionService,
    protected toastr: ToastrService,
    protected router: Router,
    public modalRef: BsModalRef,
    public helpService: HelpService,
    public authservice: AuthenticationService,
    protected modalService: BsModalService,
    protected fb: FormBuilder,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
  ) {
    this.nv = new Navigation(
      this.toastr,
      this.router,
      this.authservice,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService
    );
  }

  ngOnInit(): void {
    this.userFieldDefinitionService
      .getUserFieldDefinitionList()
      .subscribe((response) => {this.userFieldItems = response.UserFieldItems
        .sort((secondUserFieldItem, firstUserFieldItems) => secondUserFieldItem.Name.localeCompare(firstUserFieldItems.Name));
      this.selectedUFD = this.userFieldItems[0].OID;
      });
  }

  public submitUFD() {
    if (!this.selectedUFD) {
      this.toastr.error('Please select a User Field Definition');
    } else {
      this.router.navigate(['/user-field-definition', 'ESD', this.selectedUFD]);
      this.nv.navigate(
        'ESD',
        0,
        0,
        0,
        '',
        this.messageRef,
        this.modalRef,
        this.navParams,
        this.selectedUFD
      );
      this.close();
    }
  }

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
    this.closeAllToasts();
  }

    /** Close All Toast messages */
  private closeAllToasts(): void {
    this.toastr.toasts.forEach((message) => {
      this.toastr.clear(message.toastId);
    });
  }

  /** Loads Help Documentation
  */
  public loadHelpDocument() {
   this.helpService.loadHelpDocument('', '', 'CareMgmt');
 }
}
