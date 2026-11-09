import { Component, EventEmitter, OnDestroy, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { interval, Subscription } from 'rxjs';
import { ModalResponseButton } from '../../classes/utilities';

export enum MessageIcon {
  warning = 'warning',
  error = 'error',
  success = 'success',
  info = 'info',
  exit = 'exit',
  lock = 'lock',
  unlock = 'unlock',
}

export enum MessageButtonType {
  primary = 'primary',
  secondary = 'secondary',
  tertiary = 'tertiary',
}

export enum MessageAction {
  save = 'save',
  close = 'close',
  /** Fires `actionClicked` with the button's `value` without hiding the modal — for buttons like "Copy as text" that shouldn't dismiss the dialog. */
  action = 'action',
}

/** component declaration for the message component */
@Component({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'cm-message',
  templateUrl: './message.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./message.component.scss'],
})

/** class declaration for the Message Component.  This component will provide a standard message box for the
 * Care Management application.  To call, instantiate a NGX-BootStrap modal reference using Utility class:
 * const modalOptions = Utilities.getModalOptions<MessageComponent>(
 *     {
 *       title: 'Confirm Clear Recents',
 *       message: 'Continue?',
 *       icon: 'warning',
 *       responseButtons: [ {text: 'Clear Recents', value: 'clear', buttonType: MessageButtonType.primary, action: MessageAction.save} ]
 *     },
 *     class: 'message-dialog');
 *
 */
export class MessageComponent implements OnInit, OnDestroy {
  /** identifies the textual string for the dialog title. */
  title = '';
  /** identifies the textual string for the dialog message */
  message = ' ';
  /** identifies the icon to use for the dialog.  */
  icon: MessageIcon = MessageIcon.info;
  /** option to display icon (default is true) */
  iconDisplay = true;
  /** response buttons identifies any additional buttons including their result value and their text */
  responseButtons: ModalResponseButton[] = [
    { text: 'Save', value: 'save', buttonType: MessageButtonType.primary, action: MessageAction.save },
  ];
  /** emits a response button's `value` when it's clicked with `action: MessageAction.action` — the modal stays open */
  @Output() actionClicked = new EventEmitter<string>();
  /** value is the value returned from the dialog upon a save event (one of the response buttons getting clicked) */
  value = '';
  /** formsaved is set whenever a response button is clicked.  True indicates a response button was clicked */
  formsaved = null;
  /** formclosed is set whenever the form is hidden through normal means. */
  formclosed = false;
  /** idle message display */
  idle = false;
  /** total warning time for idle modal countdown (default = 60 seconds) */
  timeoutWarning = 60;
  /** modal countdown (interval in miliseconds) */
  timeElapsed = interval(1000);
  /** timeoutSubscription - A subscription object to subscribe to the countdown event */
  timeoutSubscription: Subscription;
  /** timed out flag */
  timedOut = false;

  /** constructor method for the message dialog
   * @param modalRef is the NGX Bootstrap Modal dialog object
   */
  constructor(public modalRef: BsModalRef) {}

  /** ngOnInit initializes the component and set default values when needed */
  ngOnInit() {
    this.formsaved = false;

    // Idle Timeout Subscription, if applicable (countdown by seconds)
    //  Note: This is for display purposes only. Elapsed time is based on idle timer within Authentication Service.
    if (this.idle) {
      this.timeoutSubscription = this.timeElapsed.subscribe((val) => {
        const elapsed = this.timeoutWarning - val - 1;
        if (elapsed < 0) {
          this.timeoutSubscription.unsubscribe();
          this.timedOut = true;
          this.close();
        } else {
          this.message = 'For security purposes you will be signed out in ' + elapsed.toString() + ' seconds.';
        }
      });
    }
  }

  /** ngOnDestroy is lifecycle event that executes when component gets removed */
  ngOnDestroy(): void {
    this.close();
    if (this.timeoutSubscription && !this.timeoutSubscription.closed) {
      this.timeoutSubscription.unsubscribe();
    }
  }

  /** getIcon gets the class for the icon being used in this.icon */
  public getIcon(): string {
    return MessageComponent.getIconName(this.icon);
  }

  /** clickAction handles the click action of a button */
  public clickAction(index: number, action: MessageAction): void {
    if (action === MessageAction.save) {
      this.save(index);
    } else if (action === MessageAction.action) {
      this.actionClicked.emit(this.responseButtons[index].value);
    } else {
      this.close();
    }
  }

  /** save performs the save event including setting the value of the form for the appropriate response button */
  public save(index: number): void {
    this.value = this.responseButtons[index].value;
    this.formsaved = true;
    this.formclosed = true;
    this.modalRef.hide();
  }

  /** close hides the message dialog without saving */
  public close(): void {
    this.formclosed = true;
    this.modalRef.hide();
  }

  /** returns sympl-icon name */
  public static getIconName(icon: MessageIcon): string {
    let name = 'si-help-circle';
    switch (icon) {
      case MessageIcon.success: {
        name = 'si-success-outline';
        break;
      }
      case MessageIcon.info: {
        name = 'si-info-square';
        break;
      }
      case MessageIcon.warning: {
        name = 'si-alert-diamond';
        break;
      }
      case MessageIcon.error: {
        name = 'si-alert-triangle';
        break;
      }
      case MessageIcon.exit: {
        name = 'si-log-out';
        break;
      }
      case MessageIcon.lock: {
        name = 'si-lock';
        break;
      }
      case MessageIcon.unlock: {
        name = 'si-unlock';
        break;
      }
    }

    return `${name}`;
  }
}
