import { Injectable } from '@angular/core';
import { saveAs } from 'file-saver';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { IntegrationService } from 'projects/cm-midas-api';
import { filter, switchMap, take, tap } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { LocalStorageService } from 'src/cm-services/core/local-storage.service';

export enum HostOS {
  Windows,
  MacOS,
  iOS,
  Android,
  Linux,
}

/** injectable declaration for the desktop icon service */
@Injectable({
  providedIn: 'root',
})
/** Desktop Icon Service to display icon to launch .net application on windows platform. */
export class DesktopIconService {
  /** handle for modal panel */
  messageRef: BsModalRef;
  /**
   * Creates an instance of desktop icon component.
   * @param apiIntegrationService service to control the business logic for the desktop icon component.
   * @param modalService is the service that manages modal windows
   * @param localStorage is the instance of LocalStorageService
   */

  constructor(
    private apiIntegrationService: IntegrationService,
    private modalService: BsModalService,
    private localStorage: LocalStorageService
  ) {}

  /**
   * Returns OS name for .net application launch icon logic   *
   * @param userAgent of the browser device.
   * @param platform of the browser device.
   */
  public getOS(userAgent: string, platform: string): HostOS {
    const macosPlatforms = ['Macintosh', 'MacIntel', 'MacPPC', 'Mac68K'];
    const windowsPlatforms = ['Win32', 'Win64', 'Windows', 'WinCE'];
    const iosPlatforms = ['iPhone', 'iPad', 'iPod'];
    let os: HostOS = null;

    if (macosPlatforms.indexOf(platform) !== -1) {
      os = HostOS.MacOS;
    } else if (iosPlatforms.indexOf(platform) !== -1) {
      os = HostOS.iOS;
    } else if (windowsPlatforms.indexOf(platform) !== -1) {
      os = HostOS.Windows;
    } else if (/Android/.test(userAgent)) {
      os = HostOS.Android;
    } else if (!os && /Linux/.test(platform)) {
      os = HostOS.Linux;
    }

    return os;
  }

  /** Download the Registry Script file */
  public downloadRegFile(): void {
    let message = `<div class="message-download"><p>
      To open Care Management desktop, a one-time registry file installation is required.</p>
      <ol>
     <li>Click the 'Download Plug-In' button</li>
     <li>Double-click the downloaded file</li>
     <li>Click Yes or OK on all dialogs that pop up</li>
     <li>The next time you click the 'CM Desktop' button the application will open</li>
     <p> <b> Important!</b> It is strongly recommended to install the plug-in immediately. <br/>If you cannot install now, double-click on the registry file from your downloads folder at a later time.  </p></ol></div>`;

    this.openMessage(
      'Install Plug-In',
      message,
      MessageIcon.info,
      'Cancel',
      [{ text: 'Download Plug-In', value: 'DownloadPlugin' }],
      'btn-light'
    );
  }

  /** Open message box with info about editing status
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param cancelText is the text for the cancel button
   * @param buttons is the array of texts and values for the other buttons, if any
   * @param cancelStyle is the display style for the cancel button (default is btn-light)
   */
  private openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    cancelText: string,
    buttons: [{ text: string; value: string }],
    cancelStyle: string
  ): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        cancelbuttontext: cancelText,
        cancelstyle: cancelStyle,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    let downloadRegFile$ = this.apiIntegrationService.downloadRegFile().pipe(
      take(1),
      tap((blob) => saveAs(blob, 'CMDesktop.reg'))
    );

    this.modalService.onHidden
      .pipe(
        take(1),
        filter(() => this.messageRef.content.formclosed && this.messageRef.content.value === 'DownloadPlugin'),
        switchMap(() => downloadRegFile$)
      )
      .subscribe(() => {
        this.localStorage.setItem<boolean>('DownloadPlugin', true);
      });
  }
}
