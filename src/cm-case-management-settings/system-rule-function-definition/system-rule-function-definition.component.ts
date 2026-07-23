import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { hasValue } from 'src/cm-core/classes/utilities';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';

export interface SystemRuleFunctionDefinitionStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-system-rule-function-definition',
  templateUrl: './system-rule-function-definition.component.html',
  styleUrls: ['./system-rule-function-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class SystemRuleFunctionDefinitionComponent
  extends OpenComponent<SystemRuleFunctionDefinitionStorageEntity>
  implements OnInit, OnDestroy
{
  title: string = 'System Rule Function Definition';
  functionCode: MidasFunctions;

  theForm: FormGroup;

  hasValue = hasValue;

  private clipboard: Record<string, AbstractControl> = {};

  systemRuleOptions: Array<{ label: string; value: string | number }> = [];
  facilityArray: { facility: object; facilityName: string }[] = [];
  reviewCommentTemplate = { Comments: [''], Lines: [''] };

  public userOID: number;
  public lookupID: string | number;
  public filterParameter: string = 'R';
  public _functionCode: string = 'SRF';
  public _filter: string = 'FacilitiesForUser';

  private authService = inject(AuthenticationService);

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private fb: FormBuilder,
    private route: ActivatedRoute
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    this.theForm = this.fb.group({
      SystemRule: [null],
      facilities: this.fb.array([]),
      ReviewComment: this.fb.array([]),
    });

    this.reviewCommentFormArray.push(this.fb.group({ ...this.reviewCommentTemplate }));

    this.userOID = this.authService.getUser()?.OID;
    const midasUser = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookupID = midasUser?.SessionID;

    const moduleFunction = CMFunctionsTree.SystemRuleFunctionDefinition;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title;
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): SystemRuleFunctionDefinitionStorageEntity {
    return { Title: this.title };
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  onSystemRuleChanged(event: { detail?: { value?: string | number } } | string | number): void {
    const value = typeof event === 'object' ? event?.detail?.value : event;
    this.theForm.get('SystemRule')?.setValue(value ?? null);
  }

  get reviewCommentFormArray(): FormArray {
    return this.theForm.get('ReviewComment') as FormArray;
  }

  getReviewCommentControls(): AbstractControl[] {
    return this.reviewCommentFormArray.controls;
  }

  canDeleteItem(index: number, item: AbstractControl): boolean {
    if (!item) {
      return false;
    }
    const fa = item.parent as FormArray;
    if (hasValue(item) || fa.length > index + 1) {
      return true;
    }
    if (fa.length - 2 >= 0 && !hasValue(fa.controls[fa.length - 2])) {
      return true;
    }
    return false;
  }

  removeItem(index: number, item: AbstractControl, itemTemplate: {}): void {
    const fa = item.parent as FormArray;
    if (fa.length === 1) {
      this.clearItem(item);
      return;
    }
    if (index === fa.length - 1 && !hasValue(item) && fa.length - 2 >= 0 && hasValue(fa.controls[fa.length - 2])) {
      return;
    }
    fa.removeAt(index);
    this.fillLastItem(fa, itemTemplate);
  }

  insertItem(index: number, item: AbstractControl, itemTemplate: {}): void {
    const fa = item.parent as FormArray;
    fa.insert(index + 1, this.fb.group({ ...itemTemplate }));
    this.clearItem(fa.controls[index + 1]);
  }

  cutItem(index: number, item: AbstractControl, itemName: string, itemTemplate: {}): void {
    if (!hasValue(item)) {
      return;
    }
    const fa = item.parent as FormArray;
    if (fa.length === 1) {
      return;
    }
    this.clipboard[itemName] = fa.controls[index];
    this.removeItem(index, item, itemTemplate);
  }

  copyItem(index: number, item: AbstractControl, itemName: string): void {
    if (!hasValue(item)) {
      return;
    }
    const fa = item.parent as FormArray;
    this.clipboard[itemName] = fa.controls[index];
  }

  pasteItem(index: number, item: AbstractControl, itemName: string, itemTemplate: {}): void {
    const fa = item.parent as FormArray;
    const fc = this.clipboard[itemName];
    if (!fc) {
      return;
    }
    const pasteGroup = this.fb.group({ ...fc.value });
    if (hasValue(item)) {
      fa.insert(index + 1, pasteGroup);
    } else {
      item.setValue(pasteGroup.value);
    }
    this.fillLastItem(fa, itemTemplate);
  }

  isClipboardEmpty(itemName: string): boolean {
    return !this.clipboard || this.clipboard[itemName] == null;
  }

  private clearItem(item: AbstractControl): void {
    const group = item as FormGroup;
    Object.keys(group.controls).forEach((key) => {
      if (!Array.isArray(group.get(key)?.value)) {
        group.get(key)?.setValue('');
      }
    });
  }

  private fillLastItem(fa: FormArray, itemTemplate: {}): void {
    if (fa.length < 1 || hasValue(fa.controls[fa.length - 1])) {
      fa.insert(fa.length, this.fb.group({ ...itemTemplate }));
    }
  }
}
