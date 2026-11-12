import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PatReg } from 'src/cm-model/public-api';

/** Component declarator for the Registration Home component */
@Component({
  standalone: false,
  selector: 'cm-rg-home',
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./home.component.scss'],
})
/** Export class for the Registration Home component */
export class RGHomeComponent extends MidasTabComponent<PatReg> implements OnInit {
  /** utils set of shared, commonly used functions */
  utils = new Utilities();
  /** Invalid Email check */
  invalidEmail = false;
  /** Invalid Zipcode check */
  invalidZip = false;

  /**
   * Creates an instance of rghome component.
   */
  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /**
   * Initialization Function
   */
  ngOnInit() {
    this.checkForValidEmail();
    this.checkForValidZip();
  }

  /** checks if email address is valid */
  checkForValidEmail() {
    this.invalidEmail = this.theForm.get('HomeEmail').invalid;
  }

  /** checks if zip code is valid */
  checkForValidZip() {
    this.invalidZip = this.theForm.get('ZIP').invalid;
  }

  /** changes the state name value to the abbreviated state name to match .net */
  stateChanged() {
    const oldState = this.theForm.get('State').value;
    if (oldState.Code === oldState.Name) {
      return;
    }
    this.theForm.get('State').setValue({ OID: oldState.OID, Code: oldState.Code, Name: oldState.Code });
  }
}
