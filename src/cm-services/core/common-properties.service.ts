import { Injectable } from '@angular/core';
import { map, shareReplay, take } from 'rxjs/operators';
import { CoreService } from 'projects/cm-midas-api';
import { MidasUser } from 'src/cm-model/user';
import { Subject } from 'rxjs';
import { SessionStorageService } from './session-storage.service';
import { LocalStorageService } from './local-storage.service';

@Injectable({
  providedIn: 'root',
})
export class CommonPropertiesService {
  constructor(
    private coreService: CoreService,
    private localStorage: LocalStorageService,
    private sessionStorage: SessionStorageService
  ) {}

  public inlineError = new Subject<boolean>();
  // subject which emit the HTMLTextAreaElement
  private commentTextArea$ = new Subject<HTMLTextAreaElement>();
  //public readonly poperty to access the commentTextArea$ subject
  readonly commentTextArea = this.commentTextArea$.asObservable();
  //to emit next value from commentTextArea$ subject
  setCommentTextArea(tb: HTMLTextAreaElement): void {
    this.commentTextArea$.next(tb);
  }

  //CPTCopyrightNotice observable
  private CPTCopyrightNotice$ = this.coreService.getSiteParameter('CPT Copyright Notice').pipe(take(1), shareReplay());

  /**
   * getLoginCPTCopyrightNotice
   * @returns CPT Copyright Notice for login screens
   */
  public getLoginCPTCopyrightNotice() {
    return this.CPTCopyrightNotice$.pipe(
      map((val) => {
        return val
          .split('\\') // Split to an array
          .slice(0, 1) // collect first array value
          .join('') // prepare string
          .replace(/<br>/gi, ' | '); // replace from <br> to | entire string
      })
    );
  }

  /**
   * getModuleCPTCopyrightNotice
   * @returns CPT Copyright Notice for module screens
   */
  public getModuleCPTCopyrightNotice() {
    return this.CPTCopyrightNotice$.pipe(
      map((val) => {
        return val
          .split('\\') // Split to an array
          .slice(-1) // last array value
          .join(''); // prepare string
      })
    );
  }

  /** getExpandHeader - gets the value from localstorage, with a default value of true  */
  public getExpandHeader(): boolean {
    return this.localStorage.getItemAsValue<boolean>('ExpandPatientHeader', true);
  }

  /** setExpandHeader - sets the value in localstorage */
  public setExpandHeader(isExpanded: boolean): void {
    this.localStorage.setItem<boolean>('ExpandPatientHeader', isExpanded);
  }

  /** getShowFavorites - gets the value from localstorage, with a default value of true  */
  public getShowFavorites(): boolean {
    return this.localStorage.getItemAsValue<boolean>('ShowFavorites', true);
  }

  /** setShowFavorites - sets the value in localstorage  */
  public setShowFavorites(showFavorites: boolean): void {
    this.localStorage.setItem<boolean>('ShowFavorites', showFavorites);
  }

  /** getShowReminderNotes - gets the value from localstorage, with a default value of true  */
  public getShowReminderNotes(): boolean {
    return this.localStorage.getItemAsValue<boolean>('ShowReminderNotes', true);
  }

  /** setShowReminderNotes - sets the value in localstorage */
  public setShowReminderNotes(showReminderNotes: boolean): void {
    this.localStorage.setItem<boolean>('ShowReminderNotes', showReminderNotes);
  }

  /** getMidasCareManagementWLFP - gets the value from localstorage */
  public getMidasCareManagementWLFP(): number {
    return this.localStorage.getItemAsValue<number>('MidasCareManagementWLFP');
  }

  /** setMidasCareManagementWLFP - sets the value in localstorage */
  public setMidasCareManagementWLFP(freezePoint: number): void {
    this.localStorage.setItem<number>('MidasCareManagementWLFP', freezePoint);
  }

  /** getMidasUser - gets the value from sessionStorage */
  public getMidasUser(): MidasUser {
    return this.sessionStorage.getItemAsValue<MidasUser>('MidasUser');
  }

  /** getMidasUser - sets the value in sessionStorage */
  public setMidasUser(midasUser: MidasUser): void {
    this.sessionStorage.setItem<MidasUser>('MidasUser', midasUser);
  }

  public inlineErrorResponseCheck(responseSubscribe: boolean) {
    let inlineResponse: boolean = false;

    inlineResponse = responseSubscribe ? true : false;
    return inlineResponse;
  }
}
