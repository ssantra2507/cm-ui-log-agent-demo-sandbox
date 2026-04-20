import { Injectable, signal } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { CommentTemplateOptions } from 'src/cm-core/classes/constant';

@Injectable({
  providedIn: 'root',
})
export class UIControlComponentService {
  //store the list of UIControl Name
  private _UIControlList = new Set<string>();

  //getter for list of UIControlList
  public get UIControlList(): Set<string> {
    return this._UIControlList;
  }
  //add uicontrol name to the list
  public addUIControlNameToList(uiControlName: string) {
    this._UIControlList.add(uiControlName);
  }
  //clear the list
  public clearUIControlList() {
    this._UIControlList.clear();
  }
   /** this subject indicates that UF are loaded in the tab
     so basically we send true or false so that, when clicked on save
     it loads conditionally if user doesnot goes to UF tab and doesn't defers through view port
     or vice versa */
  public saveOrTabDeferGeneric = new BehaviorSubject<boolean>(null);

  //to indicate the UF is from Riskevent to render
  public GenericUF = new BehaviorSubject<boolean>(null);

  //signal to indicate form patch is completed
  public formPatchCompleted = signal<boolean>(false);

  //subject which emit UIControlName whose value changes
  private UIControlValueChanges$ = new Subject<[string, unknown]>();
  //public readonly property of the UIControlValueChanges$
  readonly UIControlValueChanges = this.UIControlValueChanges$.asObservable();
  //emit the UIControlName - we have hooked this to (changed) event of dictionaryMultr/MultiText component
  public onUIControlValueChange(uiControlName: string, uiControlValue: unknown) {
    this.UIControlValueChanges$.next([uiControlName, uiControlValue]);
  }

  private templateParams = new BehaviorSubject<CommentTemplateOptions>(null);

  public getTemplateParams() {
    return this.templateParams?.asObservable();
  }

  public setTemplateParams(params) {
    this.templateParams.next(params);
  }


  /** Triggers for resetting userfields in case of changing the data without destroying the Fields. */
  private userFieldsReTrigger = new Subject<string>();

  public getRetrigger() {
    return this.userFieldsReTrigger?.asObservable();
  }

  public setRetrigger(fieldId: string) {
    this.userFieldsReTrigger.next(fieldId);
  }
}
