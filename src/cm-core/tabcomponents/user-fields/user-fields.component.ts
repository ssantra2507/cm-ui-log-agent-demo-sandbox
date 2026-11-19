import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EffectRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  effect,
  inject,
} from '@angular/core';
import { SubSink } from 'subsink';
import { Router } from '@angular/router';
import { AbstractControl, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { FormlyConfig, FormlyFieldConfig } from '@ngx-formly/core';
import { RdeService } from 'src/cm-services/core/rde.service';
import { from } from 'linq-to-typescript';
import { FocusNumOrTextValidation, UserFormField, UserFormFieldData, UserFormForm } from 'projects/cm-midas-api';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { GroupFieldType } from 'src/cm-model/core';
import { ControlDataType, RadioControlDataType, UserFieldsModel } from 'src/cm-model/user-fields';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService, RuleDisplayData, RuleField } from 'src/cm-services/core/field-rules.service';
import { ContextInterface, RulesService } from 'src/cm-services/core/rules.service';
import { DxClickCacheService } from 'src/cm-services/core/dx-click-cache.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { BehaviorSubject, combineLatest, filter, firstValueFrom, interval, Subscription, takeWhile, tap, timer } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { htmlStringToElement, isComputedField, Utilities } from '../../classes/utilities';
import { CMValidators, ValidationFnReturnType } from '../../classes/validators';

// Type to store grid field state. For ex: <fieldid, {disabled,mandatory}>
type gridFieldState = Map<string, { disabled: boolean; mandatory: boolean }>;
// Type to store grid Row state For ex: <RowIndex,gridFieldState >
type gridFieldRowState = Map<number, gridFieldState>;
/** Created a new interface and extend the API - auto genarated interface.
 *  This new property is used to identify the first elemnt of a tab.
 */
interface ExtendedUserFormField extends UserFormField {
  FirstTabElement?: Boolean;
}
// Type  to store the state of  multiple fields inside a grid: For ex: <gridId,gridFieldRowState>
export type gridFieldsState = Map<string, gridFieldRowState>;

type formlyFunction = (model: UserFieldsModel, formState, field: FormlyFieldConfig) => boolean;

class FieldsGroupModel {
  type?: string;
  className?: string;
  fieldGroupClassName?: string;
  fieldGroup: TabFieldData[];
}

class TabFieldData {
  id: string;
  type: string;
  fieldGroup: FieldsGroupModel[];
  hideExpression: string | formlyFunction;
  data: {
    fieldID: string;
    inGrid: boolean;
    isInquiry: boolean;
    rulesDisplayData: RuleDisplayData[];
    fieldHeight?: number;
    hScroll?: boolean;
  };
  templateOptions: {
    tabTitle: string;
  };
}

class GroupFieldData {
  className?: string;
  fieldGroupClassName: string;
  fieldGroup: FieldsGroupModel[];
  data: {
    fieldID: string;
    inGrid: boolean;
    isInquiry: boolean;
    rulesDisplayData: RuleDisplayData[];
  };
  expressionProperties: {};
  templateOptions?: {
    groupTitle: string;
  };
}

/** Component declaration. */
@Component({
  standalone: false,
  selector: 'cm-tab-user-fields',
  templateUrl: './user-fields.component.html',
  styleUrls: ['./user-fields.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Export class for User Fields Component */
export class UserFieldsComponent implements ContextInterface, OnChanges, OnDestroy, AfterViewInit, OnInit {
  /** User Fields form group */
  public theForm = new UntypedFormGroup({});
  /** User Fields model */
  public theModel: UserFieldsModel;

  /** formRawData is the form data from parent component */
  @Input() public formRawData: UserFormForm;
  /** Is used to disable form if in inquiry mode */
  @Input() private isInquiry: boolean;
  /** Time Delay to trigger form load */
  @Input() private loadDelay = 0;
  /** loaded event emitter */
  @Output() public loaded = new EventEmitter<boolean>(false);
  /** Indicates if the user fields tab is selected */
  @Input() public tabIsSelected: boolean = false;
  @Input() public deferRenderUntilSelected: boolean = false;
  /** Considering this incase there are multiple user fields in a module. */
  @Input() public userFieldsID;
  /**
   * Opt-in: hold back 'nothing entered yet' errors (an empty mandatory date's inline 'Required', a
   * mandatory grid's 'Enter at least one value') until the user edits or attempts Save. Off by default,
   * so only hosts that set it see a change.
   */
  @Input() public deferInitialValidation = false;
  /** The form fields, updated by service response */
  public fields: FormlyFieldConfig[][];
  /** flat list of user fields */
  public userFields = new Map<string, ExtendedUserFormField>();
  /** Field Data is the JSON object that the User Fields can use to render a dynamic form */
  /** Tabs to be consumed by tabs-wrapper component */
  private tabs: TabFieldData[] = [];
  /** Focus Study Web Path Site Parameter Value */
  private focusStudyWebPath: string;
  /**  groupingState is used to determine whether a field is a tab */
  private groupingState = false;
  /** Rule conditions control fields array */
  public ruleControlFields = new Map<string, number[]>();

  /**  var for current tabset */
  private currTabsetField: FieldsGroupModel;

  /** lastGroupType */
  private lastGroupType: GroupFieldType;
  /** Curr tabset of user fields component */
  private currTabset: FieldsGroupModel;

  /** Determines whether form is loading */
  public isLoading = true;

  /** Determines whether set tabs has */
  public hasSetTabs = false;
  /** Determines whether we can save data or not. */
  public canSave = true;
  /** App var data of user fields component */
  public appVarData: {} = {};
  /**dynamic column threshold limit to fit in single window beyond it scroll with width:max-content will be applied */
  private columnThresholdToFitWindow: number = 4;
  /** Rde page image value */
  private webPathRDE: string;
  /** Memoized load of the image web-path site parameter (see `loadImageWebPaths`) */
  private imageWebPathsLoad: Promise<void>;

  public isprocessOnSaveRules = new BehaviorSubject<boolean>(true);

  private subSink = new SubSink();

  /** Subscription to visibility changes - tracked separately to prevent accumulation */
  private visibilityChangeSubscription: Subscription;

  /**
   * The formly config whose type registry this form resolves against. Held only so `ngOnDestroy` can drop
   * formly's per-type component cache - see `releaseFormlyTypeRefs`.
   */
  private readonly formlyConfig = inject(FormlyConfig, { optional: true });

  /** Releases DevExtreme's last-click cache on destroy so the click that closed this form can't pin it. */
  private readonly dxClickCache = inject(DxClickCacheService);

  /**
   * Set in `ngOnDestroy`. Fields still have deferred work in flight when this component goes away — the
   * 1s `onChange()` timers in the date / select / select-from-list fields, the deferred on-load rule pass in
   * `initForm` — and each of those would re-claim the root `RulesService` context for this dead component
   * (a released context reads as "differs", so they would call `establishContext()`), leaking it again
   * straight after `ngOnDestroy` released it.
   */
  private destroyed = false;

  /** processes change from child component fields */
  public onChange = (fieldID: string, gridFieldID?: string) => {
    if (this.destroyed) {
      return;
    }
    if (this.formRawData?.Name !== this.rulesService?.context?.formRawData?.Name) {
      this.establishContext();
    }
    if (gridFieldID) {
      this.rulesService.setGridName(gridFieldID);
    }
    this.rulesService.processRuleByConditionalID(fieldID);
  };
  tabUFLoadedForModule: boolean;
  subtabUFLoadedForRisk: Subscription;
  subRiskUF: Subscription;
  UFLoadedForModule: boolean;
  hasRun = false;
  hasRunonLoad = false;
  UfLoaded: boolean;
  enteredTab: boolean = true;
  public patchCompleted: boolean;
  private myEffect!: EffectRef;
  private finishInitTriggered = false;
  private UFloadedReady: boolean = false;
  private timerSubscription: Subscription;
  isfromOninitCheck: boolean;
  triggeronLoad: boolean;
  constructor(
    public fb: UntypedFormBuilder,
    protected coreService: CoreService,
    protected customValidators: CMValidators,
    protected rulesService: RulesService,
    protected authenticationService: AuthenticationService,
    protected fieldRulesService: FieldRulesService = null,
    private cd: ChangeDetectorRef,
    private zone: NgZone,
    private router: Router,
    private uiControlService: UIControlComponentService,
    public spinner: NgxSpinnerService = null,
    public rdeService: RdeService
  ) {
    // React to formPatchCompleted signal changes
    this.myEffect = effect(() => {
      const newPatchCompleted = this.uiControlService.formPatchCompleted();
      if (this.patchCompleted !== newPatchCompleted) {
        this.patchCompleted = newPatchCompleted;
        if (this.patchCompleted) {
          this.checkAndTriggerFinishInit();
        }
      }
    });
  }

  /** Function to create user fields */
  async getFields(fromCheckAndTrigger: boolean = true) {
    this.isLoading = true;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setGridControls('', true);

    try {
      await this.loadImageWebPaths();
      await new Promise((resolve) => setTimeout(resolve, 10));
      this.finishInit(fromCheckAndTrigger);
    } finally {
      this.isLoading = false;
      this.spinner.hide();
    }
  }

  assignVariablesOnChange() {
    this.tabs = [];
    this.theForm = new UntypedFormGroup({});
    this.fields = [];
    this.groupingState = false;
    this.hasSetTabs = false;
    this.canSave = true;
    this.columnThresholdToFitWindow = 4;
    this.isprocessOnSaveRules = new BehaviorSubject<boolean>(true);
    this.UFloadedReady = false;
  }

  /**
   * Loads the web path `buildImage()` rewrites relative (`../clientimages/...`) image sources onto.
   * Memoized per instance (a failed lookup is not kept, so a later call retries). Started from `ngOnInit`
   * for every init path: the `GenericUF` (module) path builds the form via `finishInit()` without ever calling `getFields()`, so before this the
   * path stayed unset and images resolved against the SPA base instead of the Focus Study web path (AB#1797671).
   */
  private loadImageWebPaths(): Promise<void> {
    this.imageWebPathsLoad ??= (async () => {
      if (this.router?.url?.includes('rde')) {
        const parameter = await firstValueFrom(this.coreService?.getSiteParameter('RDE WEB PATH'));
        this.webPathRDE = parameter;
      } else {
        const parameter = await firstValueFrom(this.coreService?.getSiteParameter('FOCUS STUDY WEB PATH'));
        if (parameter?.length > 0) {
          this.focusStudyWebPath = Utilities.getFocusStudyBasePath(parameter);
        }
      }
    })().catch((error) => {
      // Forget a failed lookup so the next getFields() (e.g. a retrigger) retries it, as before.
      this.imageWebPathsLoad = undefined;
      throw error;
    });
    return this.imageWebPathsLoad;
  }

  ngOnInit() {
    // Start the image web-path lookup before any init path can build the form (AB#1797671).
    // Errors still surface through getFields()'s own await; here only avoid an unhandled rejection.
    this.loadImageWebPaths().catch(() => undefined);

    // Use combineLatest to ensure both observables have initial values
    this.subSink.sink = combineLatest([
      this.uiControlService.GenericUF,
      this.uiControlService.saveOrTabDeferGeneric,
    ]).subscribe(([genericUF, tabDefer]) => {
      if (genericUF) {
        this.UFLoadedForModule = genericUF;
      }
      this.tabUFLoadedForModule = tabDefer;
      // Set UfLoaded to true if tabUFLoadedForModule is not null or undefined
      if (this.tabUFLoadedForModule !== null && this.tabUFLoadedForModule !== undefined) {
        this.UfLoaded = true;
      }
      if (this.tabUFLoadedForModule && !this.UFloadedReady) {
        this.finishInit(false);
        this.UFloadedReady = true;
      } else {
        this.checkAndTriggerFinishInit(false);
      }
      this.cd.detectChanges();
    });

    // Only call these methods if finishInit was not triggered and genericUF is null/false
    if (!this.finishInitTriggered && !this.UFLoadedForModule) {
      /**assigning values to variables on ngonchanges , while enabling and disabling form */
      this.assignVariablesOnChange();
      /**create fields,on first load of page and also while enabling and disabling the form*/
      this.getFields();
    }
  }

  userFieldsTabSelected() {
    setTimeout(() => {
      const scrollBar = document.querySelector('.userfields-tab-overflow');
      scrollBar?.setAttribute('style', 'overflow: auto');
    }, 0);
  }

  ngOnChanges(changes: SimpleChanges) {
    // If the user fields tab is selected, run change detection
    if (this.deferRenderUntilSelected && changes?.tabIsSelected?.currentValue) {
      if (this.formRawData?.Name !== this.rulesService?.context?.formRawData?.Name) {
        this.establishContext();
      }
      if (
        this.UfLoaded &&
        this.tabUFLoadedForModule !== null &&
        this.enteredTab &&
        this.UFLoadedForModule &&
        !this.UFloadedReady
      ) {
        this.finishInit(false);
        this.enteredTab = false;
      }
      this.cd.markForCheck();
    }
  }

  private checkAndTriggerFinishInit(status: boolean = true): void {
    if (this.finishInitTriggered) return;
    status = this.UFLoadedForModule ? false : true;
    if (
      this.tabUFLoadedForModule !== false &&
      this.enteredTab &&
      (this.patchCompleted || !status) &&
      this.UFLoadedForModule
    ) {
      this.finishInitTriggered = true;
      this.timerSubscription = timer(500).subscribe(() => {
        if (!this.UFloadedReady) {
          this.finishInit(true);
          // Only redo the canonical build (site parameters, dictionaries) if finishInit didn't
          // already produce a real form - otherwise this wipes the just-built (possibly invalid) form.
          if (this.UFLoadedForModule && !this.isFormBuilt()) {
            this.assignVariablesOnChange();
            this.getFields(false);
          }
        }
      });
    }
  }

  private finishInit(isFromOnInit: boolean = false): void {
    this.establishContext();
    this.initModel();
    if (this.formRawData) {
      this.fieldRulesService.buildRulesDisplay(this.formRawData);
      this.initForm(this.formRawData, false, isFromOnInit);
    }
  }
  /** marking as hasrun as flag as for defer render we are retriggering finishit
      and won't effect other modules as it will run for the first time */

  shouldRunRules(): boolean {
    if (this.hasRun) return false;
    this.hasRun = true;
    return true;
  }
  shouldonLoad(): boolean {
    if (this.hasRunonLoad) return false;
    this.hasRunonLoad = true;
    return true;
  }

  ngAfterViewInit() {
    this.subSink.sink = this.uiControlService
      .getRetrigger()
      .pipe(filter((fieldId: string) => this.userFieldsID && fieldId === this.userFieldsID))
      .subscribe(() => {
        /**assigning values to variables on ngonchanges , while enabling and disabling form */
        this.assignVariablesOnChange();
        /**create fields,on first load of page and also while enabling and disabling the form*/
        setTimeout(() => {
          this.getFields();
        });
      });

    if (!this.deferRenderUntilSelected) {
      this.cd.detectChanges();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    // Hand the root rules context back (to the previous live owner, or to nobody) so it does not keep
    // this component and its whole form reachable after it is gone.
    this.rulesService.releaseContext(this);
    this.rulesService.clearGridFieldState();
    // Drop the root service's cached grid rows (FormGroups of this form). Through their controls' callbacks and the
    // field configs they reach this form's field components, ElementRefs and LViews, i.e. the whole destroyed User
    // Fields view and grid DOM (AB#1804700: ~25.7k detached nodes in a Focus Definition heap snapshot). Otherwise only
    // reset by the next getFields(); the next grid rule re-reads it lazily from the live context.
    this.rulesService.setGridControls('', true);
    this.subSink.unsubscribe();
    this.visibilityChangeSubscription?.unsubscribe();
    this.uiControlService.GenericUF.next(null);
    this.uiControlService.saveOrTabDeferGeneric.next(null);
    this.uiControlService.formPatchCompleted.set(false);
    this.deferRenderUntilSelected = null;
    this.myEffect?.destroy();
    this.enteredTab = true;
    this.timerSubscription?.unsubscribe();
    this.releaseFormlyTypeRefs();
    this.dxClickCache.releaseIfDetached();
  }

  /**
   * Drops ngx-formly's per-type `_componentRef` cache so it cannot keep this destroyed form alive.
   *
   * `FormlyConfig.resolveFieldTypeRef` (ngx-formly 6.3.x) creates a throwaway instance of each field type the
   * first time the type is resolved, destroys it, and parks the `ComponentRef` on the type definition in the
   * app-lifetime `FormlyConfig.types` registry. That ref's injector is the resolving form's element injector,
   * so it pins the whole rendered form - for a 1000-field Form Definition preview ~37k detached DOM nodes and
   * ~55 MB - after every reference of our own has been released.
   *
   * Formly reads the cache only for `defaultOptions` and as a fallback behind each field's own component
   * proxy, and `resolveFieldTypeRef` rebuilds it on demand against whichever form asks next. Clearing it is
   * therefore safe even while another formly form is still open: that form simply re-resolves against itself.
   */
  private releaseFormlyTypeRefs(): void {
    const types = this.formlyConfig?.types;
    if (!types) {
      return;
    }
    Object.values(types).forEach((type) => {
      if ((type as { _componentRef?: unknown })?._componentRef) {
        delete (type as { _componentRef?: unknown })._componentRef;
      }
    });
  }

  /** establishContext sets the context for this instance of the component. */
  public establishContext(): void {
    // A destroyed component must never (re-)claim the root context - see `destroyed`.
    if (this.destroyed) {
      return;
    }
    this.rulesService.setContext(this);

    // Unsubscribe previous visibility change subscription to prevent accumulation
    this.visibilityChangeSubscription?.unsubscribe();

    // Subscribe to visibility changes and trigger change detection
    this.visibilityChangeSubscription = this.rulesService.fieldVisibilityChange$.subscribe(() => {
      this.cd.markForCheck();
    });
  }

  public isFormBuilt(): boolean {
    return Object.keys(this.theForm?.controls ?? {}).length > 0;
  }

  public userFieldsData(): UserFormForm {
    // Preserve data when form is unbuilt (pill return, before rebuild completes)
    if (!this.isFormBuilt() && this.formRawData?.Data?.length) {
      return this.formRawData;
    }

    this.coreService.buildExtScreenData(this.theForm, this.theModel, this.formRawData, this.getHiddenTabControls());

    return this.formRawData;
  }

  /**
   * Collects the controls of fields inside a tab hidden by a rule. Formly unregisters them from theForm when the tab's
   * hideExpression turns true, so without this their values (resetOnHide is off) are silently left out of the save -
   * and a rule-driving field inside the tab is then blank on reload, so the onload rule no longer hides the tab.
   * Fields that are themselves invisible are skipped - buildExtScreenData already saves those from the model.
   * @returns detached controls keyed by FieldID
   */
  private getHiddenTabControls(): Map<string, AbstractControl> {
    const detached = new Map<string, AbstractControl>();
    const collect = (field: FormlyFieldConfig): void => {
      const key = field?.key;
      if (
        typeof key === 'string' &&
        field.formControl &&
        !this.theForm.get(key) &&
        this.theModel?.isVisible?.get(key) !== false
      ) {
        detached.set(key, field.formControl);
      }
      // Grid rows are keyed by row index - the grid's own FormArray carries them
      if (!field?.fieldArray) {
        field?.fieldGroup?.forEach(collect);
      }
    };
    try {
      this.fields?.flat().forEach(collect);
    } catch (error) {
      console.error('[userFieldsData] Could not collect hidden-tab fields', error);
    }
    return detached;
  }

  /**
   * Process on save rules
   * @returns boolean determining whether we can save or not.
   */
  async processOnSaveRules() {
    // Build now if the deferred form was never rendered, so Save validates real data instead of a vacuously-valid empty form.
    // Mark ready immediately after (like ngOnInit's own finishInit path) so a pending checkAndTriggerFinishInit() timer doesn't wipe this rebuild back to empty afterward.
    if (!this.isFormBuilt() && this.formRawData?.RootField?.Fields?.length) {
      this.finishInit(true);
      this.UFloadedReady = true;
    }

    if (this.formRawData?.Name !== this.rulesService?.context?.formRawData?.Name) {
      this.establishContext();
    }
    let canSaveGrid = true;
    this.canSave = true;
    if (this.rulesService.canCheckGridValidations) {
      canSaveGrid = await this.rulesService.gridTypeValidateAsync();
      if (this.theModel.invalidGrids?.length) canSaveGrid = false;
    }

    await this.waitWhileLoading();
    if (this.isLoading) return false;
    this.rulesService.setclikedsaveformStatus(true);

    if (this.theModel?.invalidMultiDictControls?.length) return false;

    await this.rulesService.processOnSaveRules();
    this.canSave = this.rulesService.context?.canSave ?? true;
    this.theForm.updateValueAndValidity();
    this.isprocessOnSaveRules.next(this.canSave && canSaveGrid);
    return this.canSave && canSaveGrid;
  }

  private waitWhileLoading(maxAttempts: number = 40, intervalMs: number = 50): Promise<void> {
    return new Promise((resolve) => {
      let attempts = 0;
      this.subSink.sink = interval(intervalMs)
        .pipe(
          takeWhile(() => this.isLoading && attempts < maxAttempts),
          tap(() => attempts++)
        )
        .subscribe({
          complete: () => resolve(),
          error: () => resolve()
        });
    });
  }

  /**
   * Updates app var data
   * @param appVarID app var id
   * @param value value
   */
  public updateAppVarData(appVarID: number, value): void {
    let changed = false;
    if (this.appVarData[appVarID]?.data) {
      if (value && +value?.OID >= 0) {
        changed =
          this.appVarData[appVarID].data.DisplayValue !== value.Name ||
          this.appVarData[appVarID].data.LogicalValue !== value.OID;
        this.appVarData[appVarID].data.DisplayValue = value.Name;
        this.appVarData[appVarID].data.LogicalValue = value.OID;
      } else {
        changed =
          this.appVarData[appVarID].data.DisplayValue !== value ||
          this.appVarData[appVarID].data.LogicalValue !== value;
        this.appVarData[appVarID].data.DisplayValue = value;
        this.appVarData[appVarID].data.LogicalValue = value;
      }
    }

    if (changed) {
      if (this.formRawData?.Name !== this.rulesService?.context?.formRawData?.Name) {
        this.establishContext();
      }
      if (this.isfromOninitCheck && this.triggerOnce()) {
        this.processOnLoad();
        this.isfromOninitCheck = false;
      } else {
        this.rulesService.processRuleByAppVarID(appVarID);
      }
    }
  }

  processOnLoad() {
    this.rulesService
      .processOnLoadRules(this.isfromOninitCheck) // Pass isFromOnInit to indicate if this is from defer modules
      .then(() => {
        console.log('user fields rules trigger');
      })
      .catch((error) => {
        console.log(error);
      })
      .finally(() => {
        // finishLoading() may have deferred userFieldLoaded$ to false while this on-load rules pass ran;
        // release it now so callers awaiting the signal (e.g. the module spinner) are not blocked indefinitely.
        this.fieldRulesService.setUserFieldLoaded(true);
      });
  }

  triggerOnce(): boolean {
    if (this.triggeronLoad) return false;
    this.triggeronLoad = true;
    return true;
  }

  /** Inits model */
  public initModel(): void {
    this.theModel = {
      isVisible: new Map<string, boolean>(),
      isDisabled: new Map<string, boolean>(),
      isRequired: new Map<string, boolean>(),
      isReadOnly: new Map<string, boolean>(),
      isMandatory: new Map<string, boolean>(),
      isSecureComments: new Map<string, boolean>(),
      fieldType: new Map<string, BaseFieldTypes>(),
      categoricalFields: new Map<string, { value: ControlDataType; label: string }>(),
      isInquiry: false,
      tabList: [],
      invalidGrids: [],
      invalidMultiDictControls: [],
      deferInitialValidation: this.deferInitialValidation,
    };
  }

  /**
   * Get Field List.
   * Goes trough response object, parses and extracts field data
   * @returns outputFields, an array of objects formatted for ngx-formly.
   */
  public initForm(
    rawData: UserFormForm,
    loadLastValueBtnClicked: boolean = false,
    isFromOnInit: boolean = false
  ): void {
    // Only skip initialization when not from ngOnInit and tab is not selected
    // This prevents unnecessary processing when the tab isn't visible
    if (
      !isFromOnInit &&
      this.deferRenderUntilSelected &&
      !this.tabIsSelected &&
      !this.tabUFLoadedForModule &&
      this.UFLoadedForModule
    ) {
      this.fieldRulesService.setUserFieldLoaded(false);
      return;
    }
    if (this.shouldonLoad()) {
      this.isfromOninitCheck = isFromOnInit;
      this.rulesService.getConditionalFields(rawData.Rules);
    }
    this.rulesService.setOnLoad(true);
    if (this.formRawData?.RootField?.Fields && this.formRawData?.RootField?.Fields?.length > 0) {
      //sorting the UserFormField to arrange it based on row and column
      this.sortUserFields(rawData.RootField.Fields);
      // Group the UserFormField objects based on row:column map matrix: Map[x].value[y].value[z]
      //  Where,
      // x = collection of fields within same 'row' designation (as defined in form definition)
      //     (Note: zero key row will be the last and is reserved for fields with no layout designation)
      // y = collection of fields within same 'column' designation (as defined in form definition)
      //     (Note: groups not equal to the row count will have 0 fields - representing spacing of columns across row)
      // z = UserFormField objects for each row within given column
      let userFieldsGroupByRow = this.groupByRowUserFields(rawData.RootField.Fields);
      // Need to clear field array so each instance of component has its own fields.
      this.fields = [];
      // Clear this.tabs too - a stale array here makes tabs.length skip past 1, so the tabset never gets re-attached to this.fields below.
      this.tabs = [];
      this.hasSetTabs = false;
      let tabset: FieldsGroupModel;
      //get the firstvalue from the userFieldsGroupByRow Map, Note each row will have same column based on maxColumn for the group
      const [firstRowValue] = userFieldsGroupByRow.values();

      // Precompute frequently used values
      const baseFieldTypes = BaseFieldTypes;
      const isGroupOpen = this.isGroupOpen.bind(this);
      const setGroupingState = this.setGroupingState.bind(this);
      const addFieldTo = this.addFieldTo.bind(this);
      const getFieldGroupClass = this.getFieldGroupClass.bind(this);
      const hasRowColumnSettings = this.hasRowColumnSettings.bind(this);
      const getTabFields = this.getTabFields.bind(this);
      const getGridFields = this.getGridFields.bind(this);
      const getGroupFields = this.getGroupFields.bind(this);
      const getGroupFieldType = this.getGroupFieldType.bind(this);
      const rulesService = this.rulesService;

      //looping each Map[x] array item (see above for Map[] array details)
      for (let [userFieldsRowKey, userFieldsGroupByColumn] of userFieldsGroupByRow) {
        // get the className as defined in the style.css, width:maxcontent does not work with empty fields, used calculated field width
        const rowFieldsClassName = getFieldGroupClass(
          firstRowValue.size,
          hasRowColumnSettings(userFieldsRowKey, userFieldsGroupByColumn)
        );
        // initialize field group
        const RowFields: FieldsGroupModel = { fieldGroupClassName: rowFieldsClassName, fieldGroup: [] };

        // Looping each Map[x].value[y] item (e.g. columns within row)
        for (let userFieldsInColumn of userFieldsGroupByColumn.values()) {
          const ColFields = { fieldGroup: [], className: 'col' };
          // Looping each Map[x].value[y].value[z] item (e.g. user fields within column)
          for (const field of userFieldsInColumn || []) {
            // Specially handling for grouped field types (Tabs, Grids, and Groups)
            if (
              field.Type === baseFieldTypes.Tab ||
              field.Type === baseFieldTypes.Grid ||
              field.Type === baseFieldTypes.Group
            ) {
              const groupType = getGroupFieldType(field.Type);
              // Check opened state of grouped fields and initialize tabset, if applicable
              if (!isGroupOpen()) {
                setGroupingState(true);
                tabset = this.createTabset();
              }
              //  Tab field types require extra care since multiple tabs may appear throughout form definition, each with a
              //    different collection name (e.g. 'Tab1' and 'Tab2') but all need to be grouped together in a single 'tab set'.
              //  Group and Grid field types are easier since each collection can be associated with a single collection name (e.g. 'Group1', 'Grid1', etc.)
              switch (groupType) {
                case 'tab': {
                  this.lastGroupType = 'tab';
                  const nextTab = getTabFields(field, field.Prompt);
                  const tabIndex = this.tabs.findIndex((tab) => tab.id === nextTab.id);
                  // If this is first tab, initialize tabset.  Otherwise, update tabs array within existing tabset.
                  if (tabIndex < 0) {
                    this.addFieldTo(this.tabs, nextTab);
                    tabset = tabset || { fieldGroup: this.tabs };
                    tabset.fieldGroup = this.tabs;
                  } else {
                    this.tabs[tabIndex] = nextTab;
                  }
                  // Only add tabset to field group for the first tab.  Otherwise, nextTab was added to field group (above)
                  if (this.tabs.length === 1) {
                    addFieldTo(ColFields.fieldGroup, tabset);
                  }
                  break;
                }
                case 'grid':
                  this.lastGroupType = 'grid';
                  // eslint-disable-next-line no-case-declarations
                  const fieldData = getGridFields(field);
                  addFieldTo(ColFields.fieldGroup, fieldData);
                  break;

                case 'group':
                  // eslint-disable-next-line no-case-declarations
                  const fieldData1 = getGroupFields(field, field.Prompt);
                  if (rulesService?.getMemberFields(field?.FieldID)?.length > 0) {
                    this.lastGroupType = 'group';
                  } else {
                    this.lastGroupType = '';
                  }
                  addFieldTo(ColFields.fieldGroup, fieldData1);
                  break;

                default:
                  break;
              }
            }
            //uncommented below code as it is needed when "load last values" is performed also adding a flag so this code will only applied when load last value clicked
            if (isGroupOpen() && loadLastValueBtnClicked) {
              if (this.lastGroupType === 'tab' && !this.hasSetTabs) {
                tabset = tabset || { fieldGroup: this.tabs };
                tabset.fieldGroup = this.tabs;
                addFieldTo(ColFields.fieldGroup, tabset);
                setGroupingState(false);
                this.hasSetTabs = true;
              } else if (this.lastGroupType === 'group' && this.tabs.length > 0) {
                tabset = tabset || { fieldGroup: this.tabs };
                tabset.fieldGroup = this.tabs;
                addFieldTo(ColFields.fieldGroup, tabset);
                addFieldTo(ColFields.fieldGroup, this.currTabset);
              }
            }

            setGroupingState(false);

            this.addFieldToCol(field, ColFields, false, false);
          }
          // Group fields can land in the same column with unrelated fields (row 0 is a catch-all for
          // fields with no row/column designation), so scoping the scroll to the column would stretch it
          // across everything stacked there. Wrap just the consecutive grid fields so the scroll area is
          // sized to their own content and multiple adjacent grids still share one scroll, in sync.
          ColFields.fieldGroup = this.wrapConsecutiveGridFields(ColFields.fieldGroup);
          addFieldTo(RowFields.fieldGroup, ColFields);
        }
        addFieldTo(this.fields, RowFields);
      }
    }
    this.cd.markForCheck();
    this.zone.runOutsideAngular(() => {
      setTimeout(() => {
        // Closed before this deferred pass ran: running it now would drive the rules engine against
        // whichever surface holds the context instead of this (dead) form.
        if (this.destroyed) {
          return;
        }
        if (this.formRawData?.Name !== this.rulesService?.context?.formRawData?.Name) {
          this.establishContext();
        }
        // Only show warning popup if this is the first run (from ngOnInit)
        if ((isFromOnInit || this.shouldRunRules()) && (!this.enteredTab || this.UFLoadedForModule === undefined)) {
          this.rulesService.clearWarnings();
          this.rulesService
            .processOnLoadRules(isFromOnInit) // Pass isFromOnInit to indicate if this is from ngOnInit
            .then(() => {
              console.log('user fields loaded');
              this.finishLoading();
            })
            .catch((error) => {
              console.log(error);
            });
        } else {
          // Skip warning popup for subsequent runs from ngOnChanges
          this.finishLoading();
        }
        this.userFieldsTabSelected();
      }, 0);
    });
  }
  /**
   * check whether the fields in the row have row column settings
   * @param userFieldsRowKey - row number
   * @param userFieldsGroupByColumn - column map object
   * @returns boolean
   */
  private hasRowColumnSettings(
    userFieldsRowKey: number,
    userFieldsGroupByColumn: Map<number, ExtendedUserFormField[]>
  ): boolean {
    return userFieldsRowKey > 0 && [...userFieldsGroupByColumn.keys()]?.some((key) => key > 0);
  }
  /**
   * getFieldGroupClass - get the class for the field group
   * @param maxColumnCount - number of column in the Map of groupByRowUserFields
   * @returns string - class name
   */
  private getFieldGroupClass(maxColumnCount: number, hasRowColumnSetting: boolean): string {
    if (hasRowColumnSetting) {
      //if the column count is less then threshold use class = row, else class ="row focus-form-row-col-X" x is the column count
      return maxColumnCount > this.columnThresholdToFitWindow ? `row focus-form-row-col-${maxColumnCount}` : 'row';
    } else {
      return maxColumnCount > this.columnThresholdToFitWindow
        ? `row focus-form-row-col-${this.columnThresholdToFitWindow}`
        : 'row';
    }
  }

  /**
   * Get the Map object which contain the row number and maxcolumn against it
   * @param userfields -Array of Userfields
   * @returns a map object Map<row,maxcolumn>
   */
  private getMaxColumnCountForRows(userfields: ExtendedUserFormField[]): Map<number, number> {
    return userfields.reduce((columnRow, userField) => {
      //check if the columnRow Map<row,maxcolumn> has the row
      if (columnRow.has(userField.Row)) {
        //compare the existing maxColumn value with the row column, and update accordingly
        if (columnRow.get(userField.Row) < userField.Column) {
          columnRow.set(userField.Row, userField.Column);
        }
      } else {
        //in case row does not exist then add the key value to map
        columnRow.set(userField.Row, userField.Column);
      }
      return columnRow;
    }, new Map<number, number>());
  }

  /**
   * Initialize the userFieldsGrouped by adding the structure of row column
   * @param userfields - Array of Userfields
   * @param userFieldsGrouped - Map object which store key:row, value : Map<column,userfiled[]>
   */
  private initUserFieldsGrouped(
    userfields: ExtendedUserFormField[],
    userFieldsGrouped: Map<number, Map<number, ExtendedUserFormField[]>>
  ): void {
    //get the Map object Map<row,maxColumn>
    let maxColumnForEachRow: Map<number, number> = this.getMaxColumnCountForRows(userfields);
    //get the max column value from the group of row column, the column layout will be based on maxColumnInGroup
    let maxColumnInGroup = Math.max(...maxColumnForEachRow.values());
    //looping through the Map object to generate the structure for row column,
    //which will be overwritten at later stage, means it will generate empty fields for the column where value is not overwritten
    maxColumnForEachRow.forEach((maxColumn, row) => {
      //check row not present create the row entry
      if (!userFieldsGrouped.has(row)) {
        userFieldsGrouped.set(row, new Map());
      }
      if (maxColumn > 0) {
        //loop and create the column entry based on mxColumnInGroup
        for (let col = 1; col <= maxColumnInGroup; col++) {
          //check column not present create the column entry
          if (!userFieldsGrouped.get(row).has(col)) {
            userFieldsGrouped.get(row).set(col, []);
          }
        }
      }
    });
  }

  /**
   * Group the User fields based on row
   * @param userfields
   * @returns Map<row, Map<column, UserFormField[]>>
   */
  private groupByRowUserFields(userfields: ExtendedUserFormField[]): Map<number, Map<number, ExtendedUserFormField[]>> {
    let userFieldsGrouped: Map<number, Map<number, ExtendedUserFormField[]>> = new Map();
    //Intialize the userFieldsGrouped - with row column structure
    this.initUserFieldsGrouped(userfields, userFieldsGrouped);

    for (let userfield of userfields) {
      //check row not present create the row entry
      if (!userFieldsGrouped.has(userfield.Row)) {
        userFieldsGrouped.set(userfield.Row, new Map());
      }
      //check column not present create the column entry
      if (!userFieldsGrouped.get(userfield.Row).has(userfield.Column)) {
        userFieldsGrouped.get(userfield.Row).set(userfield.Column, []);
      }

      //add the userfield to the column array
      userFieldsGrouped.get(userfield.Row).get(userfield.Column).push(userfield);
    }
    return userFieldsGrouped;
  }

  /**
   * Sort the user fields based on row and column value
   * @param userfields
   */
  private sortUserFields(userfields: ExtendedUserFormField[]): void {
    //move the non zero Row to the end and sort by non zero row
    userfields.sort((field1, field2) => {
      //Don't need sort for Tab field items.
      if (field1.Type === BaseFieldTypes.Tab) {
        return 1;
      }
      if (field1?.Row === 0) {
        return 1;
      } else if (field2?.Row === 0) {
        return -1;
      } else if (field1?.Row === field2?.Row) {
        return field1?.Column - field2?.Column; //if row is same then use column for sorting
      } else {
        return field1?.Row - field2?.Row; // if row is different
      }
    });

    //recursively called to sort till nth level
    userfields.forEach((userfield) => {
      if (userfield?.Fields?.length > 0) {
        this.sortUserFields(userfield.Fields);
      }
    });
  }

  private finishLoading(): void {
    this.rulesService.setOnLoad(false);
    this.theForm.markAsPristine();
    this.isLoading = false;
    this.loaded.emit(true);
    let status = this.patchCompleted ? false : true;
    this.fieldRulesService.setUserFieldLoaded(status);
    if (!this.deferRenderUntilSelected) {
      this.cd.detectChanges();
    }
    if (this.enteredTab && this.isfromOninitCheck && this.patchCompleted) {
      this.processOnLoad();
    } else if (!status) {
      // Release deferred signal so callers awaiting userFieldLoaded$ are not blocked indefinitely.
      this.fieldRulesService.setUserFieldLoaded(true);
    }
  }

  /**
   * Adds field to target
   * @param target target instance
   * @param field field instance
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private addFieldTo(target: any[], field): void {
    if (target && field) {
      target.push(field);
    }
  }

  /**
   * Wraps consecutive grid fields within a column's fieldGroup in their own `grid-scroll-group` so a
   * horizontal scroll can be scoped to just their own height. A column's fieldGroup can mix grids with
   * unrelated fields (row 0 is a catch-all for fields with no row/column designation), so scrolling the
   * column itself would stretch the scroll area across everything stacked there. Wrapping only the
   * consecutive grid run keeps adjacent grids sharing one scrollbar, in sync, without that side effect.
   * @param fieldGroup a column's fieldGroup array
   * @returns the same array with any consecutive run of grid fields replaced by one wrapper entry
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private wrapConsecutiveGridFields(fieldGroup: any[]): any[] {
    const result = [];
    let gridRun = [];
    const flushGridRun = () => {
      if (gridRun.length) {
        result.push({ fieldGroupClassName: 'grid-scroll-group', fieldGroup: gridRun });
        gridRun = [];
      }
    };
    for (const item of fieldGroup || []) {
      if (item?.type === 'cm-formly-datatable') {
        gridRun.push(item);
      } else {
        flushGridRun();
        result.push(item);
      }
    }
    flushGridRun();
    return result;
  }

  /**
   * Gets array data
   * @param field field to get data
   * @param fieldType field type of the data
   */
  private getArrayData(field: ExtendedUserFormField, fieldType: string): ControlDataType[] {
    const tempArray: ControlDataType[] = [];
    const fieldsData = this.formRawData?.Data?.filter((data) => data.FieldID === field.FieldID);
    if (fieldsData) {
      fieldsData.forEach((fieldData) => {
        tempArray.push(this.getData(fieldData, fieldData.RowID, fieldType));
      });
    }
    return tempArray;
  }

  /** Get Data return appropriate display object/string given user field data object.
   * @param field - field data object of various types
   * @param row - index within multiple or grid (optional)
   * @param fieldType - type of field (optional)
   * @param inGrid - boolean to identify if field is in grid or not
   * @returns appropriate display value
   */
  private getData(
    field: ExtendedUserFormField,
    row?: number,
    fieldType?: string,
    inGrid: boolean = false
  ): ControlDataType {
    if (this.formRawData.Data) {
      if (field.Type) {
        fieldType = field.Type;
      }
      let thisFieldData: UserFormFieldData;
      if (row) {
        thisFieldData = this.formRawData.Data.find((data) => data.FieldID === field.FieldID && data.RowID === row);
      } else {
        thisFieldData = this.formRawData.Data.find((data) => data.FieldID === field.FieldID);
        if (thisFieldData && typeof thisFieldData.RowID !== 'undefined') {
          row = thisFieldData.RowID;
        } else {
          row = 0;
        }
      }

      if (thisFieldData) {
        if (
          fieldType === BaseFieldTypes.YesNo ||
          fieldType === BaseFieldTypes.YesNoBlank ||
          fieldType === BaseFieldTypes.YesNoNABlank ||
          fieldType === BaseFieldTypes.YesNoUnknown ||
          fieldType === BaseFieldTypes.YesNoUnknownBlank ||
          fieldType === BaseFieldTypes.CheckBox ||
          fieldType === BaseFieldTypes.RadioGroup
        ) {
          switch (fieldType) {
            case BaseFieldTypes.YesNo:
              switch (thisFieldData.DisplayValue) {
                case 'Y':
                  return inGrid ? { value: 'Y', label: 'Yes' } : 'Y';
                case 'N':
                  return inGrid ? { value: 'N', label: 'No' } : 'N';
                default:
                  return null;
              }
            case BaseFieldTypes.YesNoBlank:
              switch (thisFieldData.DisplayValue) {
                case 'Y':
                  return inGrid ? { value: 'Y', label: 'Yes' } : 'Y';
                case 'N':
                  return inGrid ? { value: 'N', label: 'No' } : 'N';
                // blank and default option
                default:
                  return inGrid ? { value: '', label: '' } : '';
              }
            case BaseFieldTypes.YesNoNABlank:
              switch (thisFieldData.DisplayValue) {
                case 'Y':
                  return inGrid ? { value: 'Y', label: 'Yes' } : 'Y';
                case 'N':
                  return inGrid ? { value: 'N', label: 'No' } : 'N';
                case 'NA':
                  return inGrid ? { value: 'NA', label: 'N/A' } : 'NA';
                // blank and default option
                default:
                  return inGrid ? { value: '', label: '' } : '';
              }
            case BaseFieldTypes.YesNoUnknown:
              switch (thisFieldData.DisplayValue) {
                case 'Y':
                  return inGrid ? { value: 'Y', label: 'Yes' } : 'Y';
                case 'N':
                  return inGrid ? { value: 'N', label: 'No' } : 'N';
                case 'U':
                  return inGrid ? { value: 'U', label: 'Unknown' } : 'U';
                default:
                  return null;
              }
            case BaseFieldTypes.YesNoUnknownBlank:
              switch (thisFieldData.DisplayValue) {
                case 'Y':
                  return inGrid ? { value: 'Y', label: 'Yes' } : 'Y';
                case 'N':
                  return inGrid ? { value: 'N', label: 'No' } : 'N';
                case 'U':
                  return inGrid ? { value: 'U', label: 'Unknown' } : 'U';
                // blank and default option
                default:
                  return inGrid ? { value: '', label: '' } : '';
              }
            case BaseFieldTypes.CheckBox:
              if (inGrid) {
                switch (thisFieldData.DisplayValue) {
                  case 'True':
                    return true;
                  case 'False':
                    return false;
                  default:
                    return false;
                }
              } else {
                return thisFieldData.DisplayValue;
              }
            case BaseFieldTypes.RadioGroup: {
              let haveRowId = 0;
              field?.Fields?.forEach((fieldData) => {
                if (fieldData.Row) {
                  haveRowId++;
                }
              });
              let fieldItem: ExtendedUserFormField = {};
              if (haveRowId) {
                fieldItem = field?.Fields?.find(
                  (data) => thisFieldData.DisplayValue === data.RadioButtonValue && data.Row === row
                );
              } else {
                fieldItem = field?.Fields?.find((data) => thisFieldData?.DisplayValue === data?.RadioButtonValue);
              }
              return fieldItem?.RadioButtonValue;
            }
          }
        } else if (fieldType === BaseFieldTypes.SelectSingleFromList) {
          if (Number(thisFieldData.LogicalValue) === 0) return null;
          return { label: thisFieldData.DisplayValue, value: thisFieldData.LogicalValue };
        } else if (
          fieldType === BaseFieldTypes.SelectSingleFromLookup ||
          fieldType === BaseFieldTypes.SelectMultipleFromLookup
        ) {
          return { Name: thisFieldData.DisplayValue, OID: thisFieldData.LogicalValue };
        } else {
          // this.theModel[field.FieldID] = thisFieldData.DisplayValue;
          return thisFieldData.DisplayValue;
        }
      } else {
        return null;
      }
    }
  }

  /**
   * Adds field
   * @param field is the field
   * @param inGrid is check if field is part of a grid
   * @param inGroup is check if field is part of a group
   */
  private addField(field: ExtendedUserFormField, inGrid = false, inGroup: boolean): void {
    this.userFields.set(field.FieldID, field);
    const newField = this.buildField(field, inGrid, inGroup);
    if (Object.keys(newField).length >= 1) {
      this.addFieldTo(this.fields, newField);
    }
    // Filters out duplicate fields
    this.fields = this.fields.filter((item, index) => this.fields.indexOf(item) === index);
  }

  /**Add the user field configuration to row */
  private addFieldToCol(
    field: ExtendedUserFormField,
    colFields: FieldsGroupModel,
    inGrid = false,
    inGroup: boolean
  ): void {
    this.userFields.set(field.FieldID, field);
    const newField = this.buildField(field, inGrid, inGroup);
    if (Object.keys(newField).length >= 1) {
      this.addFieldTo(colFields.fieldGroup, newField);
    }
    // Filters out duplicate fields
    colFields.fieldGroup = colFields.fieldGroup.filter((item, index) => colFields.fieldGroup.indexOf(item) === index);
  }

  /** Build each field */
  private buildField(field: ExtendedUserFormField, inGrid: boolean, inGroup: boolean) {
    let fieldData = {};
    switch (field.Type) {
      case BaseFieldTypes.Group:
      case BaseFieldTypes.Tab:
      case BaseFieldTypes.Grid:
        break;
      case BaseFieldTypes.YesNo:
      case BaseFieldTypes.YesNoBlank:
      case BaseFieldTypes.YesNoNABlank:
      case BaseFieldTypes.YesNoUnknown:
      case BaseFieldTypes.YesNoUnknownBlank:
      case BaseFieldTypes.RadioGroup:
        fieldData = this.buildRadioGroupInput(field, inGrid);
        break;
      case BaseFieldTypes.SelectSingleFromList:
      case BaseFieldTypes.SelectSingleFromLookup:
      case BaseFieldTypes.SelectMultipleFromLookup:
        fieldData = this.buildSelectInput(field, inGrid);
        break;
      case BaseFieldTypes.Comments:
      case BaseFieldTypes.WordProcessing:
        fieldData = this.buildCommentsInput(field, inGrid);
        break;
      case BaseFieldTypes.CheckBox:
        fieldData = this.buildCheckBoxInput(field, inGrid, inGroup);
        break;
      case BaseFieldTypes.Literal:
        fieldData = this.buildHTMLField(field, inGrid);
        break;
      case BaseFieldTypes.Space:
        fieldData = this.buildSpaceField(field);
        break;
      case BaseFieldTypes.CombinedDateTime:
        fieldData = this.buildDateTimeField(field, inGrid, inGroup);
        break;
      case BaseFieldTypes.DateField:
        fieldData = this.buildDateField(field, inGrid, inGroup);
        break;
      case BaseFieldTypes.ElapsedCombinedDateTime:
      case BaseFieldTypes.ElapsedDays:
      case BaseFieldTypes.ElapsedTime:
      case BaseFieldTypes.Computed:
        fieldData = this.buildComputedField(field, inGrid, inGroup);
        break;
      default:
        fieldData = this.buildDefaultInput(field, inGrid);
        break;
    }
    return fieldData;
  }

  /** Parse incoming JSON into Group field */
  private buildGridFieldGroup(parentField: ExtendedUserFormField) {
    const groupFields = parentField?.Fields?.map((field) => {
      return this.addField(field, false, true);
    });

    return {
      fieldGroupClassName: 'row',
      fieldGroup: from(groupFields)
        .where((f) => f !== undefined)
        .toArray(),
    };
  }

  /** Parse incoming JSON into Group field */
  private buildCheckBoxInput(field: RuleField, inGrid: boolean, inGroup: boolean) {
    this.setModelFieldProperties(field);
    return {
      className: !inGrid ? (field.Row ? ' ps-3 my-n3' : 'col-12') : '',
      data: {
        fieldType: field.Type,
        inGrid,
        inGroup,
        fieldWidth: this.getFieldClassName(field.FieldWidth),
        promptWidth: this.getPromptClassName(field.PromptWidth),
        onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
        isInquiry: this.isInquiry,
        rulesDisplayData: field.rulesDisplayData,
        fieldName: field.Name,
        field,
      },
      expressionProperties: {
        'templateOptions.disabled': this.isFormlyFieldDisabled,
        'templateOptions.required': this.isFormlyFieldRequired,
        // eslint-disable-next-line @typescript-eslint/no-shadow
        className: (model, formState, field) => {
          return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
        },
      },
      type: this.translateFieldType(field.Type),
      wrappers: !inGrid ? ['horizontal-field-wrapper'] : '',
      key: field.FieldID,
      defaultValue: this.getData(field) === 'True',
      templateOptions: {
        label: field.Prompt, // || field.Prompt === '' ? field.Prompt : field.Name,
        helpText: this.getInstructions(field),
        hideLabel: true,
        disabled: this.isInquiry || this.rulesService.context.theModel.isDisabled.get(field.FieldID),
      },
    };
  }

  /** Parse incoming JSON into Radio Group field */
  private buildRadioGroupInput(field: RuleField, inGrid = false) {
    this.setModelFieldProperties(field);
    let selectedValue;
    let radioBtns: RadioControlDataType[];

    if (field) {
      switch (field.Type) {
        case BaseFieldTypes.YesNo:
          radioBtns = [
            { value: 'Y', label: 'Yes' },
            { value: 'N', label: 'No' },
          ];
          selectedValue = this.getData(field);
          break;
        case BaseFieldTypes.YesNoBlank:
          radioBtns = [
            { value: 'Y', label: 'Yes' },
            { value: 'N', label: 'No' },
          ];
          this.addBlankOptionToRadioGroup(radioBtns, inGrid);
          selectedValue = this.getData(field);
          break;
        case BaseFieldTypes.YesNoNABlank:
          radioBtns = [
            { value: 'Y', label: 'Yes' },
            { value: 'N', label: 'No' },
            { value: 'NA', label: 'NA' },
          ];
          this.addBlankOptionToRadioGroup(radioBtns, inGrid);
          selectedValue = this.getData(field);
          break;
        case BaseFieldTypes.YesNoUnknown:
          radioBtns = [
            { value: 'Y', label: 'Yes' },
            { value: 'N', label: 'No' },
            { value: 'U', label: 'Unk.' },
          ];
          selectedValue = this.getData(field);
          break;
        case BaseFieldTypes.YesNoUnknownBlank:
          radioBtns = [
            { value: 'Y', label: 'Yes' },
            { value: 'N', label: 'No' },
            { value: 'U', label: 'Unk.' },
          ];
          this.addBlankOptionToRadioGroup(radioBtns, inGrid);
          selectedValue = this.getData(field);
          break;

        default: {
          radioBtns = field?.Fields?.map((item) => {
            if (item.IsDefaultRadioButton) {
              selectedValue = item?.RadioButtonValue;
            }
            return { value: item?.RadioButtonValue, label: item.Prompt };
          });

          const fieldData = this.getData(field);
          if (fieldData || fieldData === '0') {
            selectedValue = fieldData;
          }

          break;
        }
      }

      radioBtns?.forEach((each) => {
        if (each.label === this.getData(field)) {
          this.theModel[field.FieldID] = selectedValue;
          selectedValue = each.value;
        }
      });
      return {
        fieldGroup: [
          {
            key: field.FieldID,
            id: field.FieldID,
            defaultValue: !inGrid ? selectedValue : undefined,
            className: !inGrid ? 'col' : '',
            data: {
              fieldType: field.Type,
              inGrid,
              fieldWidth: this.getFieldClassName(field.FieldWidth, field),
              promptWidth: this.getPromptClassName(field.PromptWidth),
              onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
              isInquiry: this.isInquiry,
              rulesDisplayData: field.rulesDisplayData,
              fieldName: field.Name,
              field,
            },
            expressionProperties: {
              'templateOptions.disabled': this.isFormlyFieldDisabled,
              'templateOptions.required': this.isFormlyFieldRequired,
              // eslint-disable-next-line @typescript-eslint/no-shadow
              className: (model, formState, field) => {
                return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
              },
            },
            type: this.translateFieldType(inGrid ? BaseFieldTypes.SelectSingleFromList : field.Type),
            wrappers: !inGrid ? ['horizontal-field-wrapper'] : '',
            templateOptions: {
              label: field.Prompt, // || field.Prompt === '' ? field.Prompt : field.Name,
              helpText: this.getInstructions(field),
              options: radioBtns,
              selectedValue,
              disabled: this.isInquiry,
            },
            appendToID: this.userFieldsID ? `#${this.userFieldsID}` : '#formly-wrapper',
          },
        ],
      };
    }
  }

  /**
   * addBlankOptionToRadioGroup - Add a blank option/button to the radioBtns array
   * @param radioBtns - radioBtns value and label
   * @param inGrid - in case of inGrid the radio group will be convert into a select control,
   *  where blank option will be at beging in case of select control and at the last for radio group control
   */
  private addBlankOptionToRadioGroup(radioBtns: RadioControlDataType[], inGrid: boolean): void {
    if (inGrid) {
      radioBtns.unshift({ value: '', label: '' });
    } else {
      radioBtns.push({ value: '', label: 'Blank' });
    }
  }

  /**
   * Returns help text for the field.
   * @param field Instance of the field.
   */
  private getInstructions(field: ExtendedUserFormField): string {
    return (field && field?.HelpText) || '';
  }

  /** Parse incoming JSON into Select input */
  private buildSelectInput(field: RuleField, inGrid: boolean) {
    if (field) {
      this.setModelFieldProperties(field);

      const expressionProperties = inGrid
        ? {
            'templateOptions.disabled': this.isFormlyFieldDisabled,
            'templateOptions.required': this.isFormlyFieldRequired,
          }
        : {
            'templateOptions.disabled': this.isFormlyFieldDisabled,
            'templateOptions.dictionaryRequired': this.isFormlyFieldRequired,
            // eslint-disable-next-line @typescript-eslint/no-shadow
            className: (model, formState, field) => {
              return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
            },
          };

      return {
        key: field.FieldID,
        data: {
          fieldType: field.Type,
          inGrid,
          fieldWidth: this.getFieldClassName(field.FieldWidth),
          promptWidth: this.getPromptClassName(field.PromptWidth),
          onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
          isInquiry: this.isInquiry,
          rulesDisplayData: field.rulesDisplayData,
          fieldName: field.Name,
          field,
        },
        expressionProperties,
        defaultValue: inGrid
          ? null
          : field.Type === BaseFieldTypes.SelectMultipleFromLookup
          ? this.getArrayData(field, field.Type)
          : this.getData(field),
        wrappers: !inGrid ? ['horizontal-field-wrapper'] : '',
        type: this.translateFieldType(field.Type),
        templateOptions: {
          queryParams: {
            Dictionary: field?.Dictionary,
            DictLookupID: field?.DictLookupID,
            DictSortID: field?.DictSortID,
          },
          label: field.Prompt,
          helpText: this.getInstructions(field),
          multiple: field.Type === BaseFieldTypes.SelectMultipleFromLookup,
          disabled: this.isInquiry || this.theModel.isDisabled.get(field.FieldID),
          model: this.theModel,
          fieldID: field.FieldID,
          required: inGrid && this.theModel?.isMandatory.get(field.FieldID),
        },
        validators: {
          validation: this.getCustomValidators(field, inGrid),
        },
        appendToID: this.userFieldsID ? `#${this.userFieldsID}` : '#formly-wrapper',
      };
    }
  }

  /** Parse incoming JSON into Computed input
   */
  private buildComputedField(field: RuleField, inGrid: boolean, inGroup: boolean) {
    if (field) {
      this.setModelFieldProperties(field);
      return {
        data: {
          fieldType: field.Type,
          inGrid,
          inGroup,
          fieldWidth: this.getFieldClassName(field.FieldWidth, field),
          promptWidth: this.getPromptClassName(field.PromptWidth),
          onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
          isInquiry: this.isInquiry,
          isComputed: true,
          rulesDisplayData: field.rulesDisplayData,
          fieldName: field.Name,
          field,
        },
        expressionProperties: {
          'templateOptions.required': this.isFormlyFieldRequired,
          // eslint-disable-next-line @typescript-eslint/no-shadow
          className: (model, formState, field) => {
            return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
          },
        },
        type: this.translateFieldType(field.Type),
        defaultValue: inGrid ? null : this.getData(field),
        wrappers: !inGrid ? ['horizontal-field-wrapper'] : '',
        key: field.FieldID,
        templateOptions: {
          label: field.Prompt, // || field.Prompt === '' ? field.Prompt : field.Name,
          helpText: this.getInstructions(field),
          disabled: true,
        },
      };
    }
  }

  /** Parse incoming JSON into Date input
   */
  private buildDateField(field: RuleField, inGrid: boolean, inGroup: boolean) {
    if (field) {
      this.setModelFieldProperties(field);
      return {
        data: {
          fieldType: field.Type,
          inGrid,
          inGroup,
          fieldWidth: this.getFieldClassName(field.FieldWidth, field),
          promptWidth: this.getPromptClassName(field.PromptWidth),
          onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
          isInquiry: this.isInquiry,
          isComputed: isComputedField(field.Type),
          rulesDisplayData: field.rulesDisplayData,
          fieldName: field.Name,
          isDisplayValidation: true,
          field,
        },
        expressionProperties: {
          'templateOptions.disabled': (model, formState, fld) =>
            this.isFormlyFieldDisabled(model, formState, fld) || (fld.data.isComputed as boolean),
          'templateOptions.required': this.isFormlyFieldRequired,
          // eslint-disable-next-line @typescript-eslint/no-shadow
          className: (model, formState, field) => {
            return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
          },
        },
        type: this.translateFieldType(field.Type),
        defaultValue: inGrid ? null : this.getData(field),
        wrappers: !inGrid ? ['horizontal-field-wrapper'] : '',
        key: field.FieldID,
        templateOptions: {
          label: field.Prompt, // || field.Prompt === '' ? field.Prompt : field.Name,
          helpText: this.getInstructions(field),
          rows: Math.ceil(field.FieldHeight / 30) || 1,
          disabled:
            this.isInquiry ||
            field.Type === BaseFieldTypes.ElapsedCombinedDateTime ||
            this.theModel.isDisabled.get(field.FieldID),
        },
        validators: {
          validation: this.getCustomValidators(field),
        },
      };
    }
  }

  /** Parse incoming JSON into Date Time input
   */
  private buildDateTimeField(field: RuleField, inGrid: boolean, inGroup: boolean) {
    if (field) {
      this.setModelFieldProperties(field);
      return {
        data: {
          fieldType: field.Type,
          inGrid,
          inGroup,
          fieldWidth: this.getFieldClassName(field.FieldWidth, field),
          promptWidth: this.getPromptClassName(field.PromptWidth),
          onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
          isInquiry: this.isInquiry,
          rulesDisplayData: field.rulesDisplayData,
          fieldName: field.Name,
          isDisplayValidation: true,
          field,
        },
        expressionProperties: {
          'templateOptions.disabled': this.isFormlyFieldDisabled,
          'templateOptions.required': this.isFormlyFieldRequired,
          // eslint-disable-next-line @typescript-eslint/no-shadow
          className: (model, formState, field) => {
            return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
          },
        },
        type: this.translateFieldType(field.Type),
        defaultValue: inGrid ? null : this.getData(field),
        wrappers: !inGrid ? ['date-time-field-wrapper'] : '',
        key: field.FieldID,
        templateOptions: {
          label: field.Prompt, // || field.Prompt === '' ? field.Prompt : field.Name,
          helpText: this.getInstructions(field),
          rows: Math.ceil(field.FieldHeight / 30) || 1,
          disabled: this.isInquiry || this.rulesService.context.theModel.isDisabled.get(field.FieldID),
        },
        validators: {
          validation: !this.isInquiry ? this.getCustomValidators(field) : [],
        },
      };
    }
  }

  /** Parse incoming JSON into HTML Output */
  private buildHTMLField(field: RuleField, inGrid = false) {
    if (field) {
      this.setModelFieldProperties(field);

      let defaultValue = null;
      switch (field.Type) {
        case BaseFieldTypes.HTMLCode: // html code
        case BaseFieldTypes.Image: // image (This does not work)
          defaultValue = field.HTML;
          break;
        case BaseFieldTypes.Literal: // label
          defaultValue = this.buildLiteral(field);
          break;
      }

      return {
        data: {
          fieldType: field.Type,
          inGrid,
          fieldWidth: 'col',
          onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
          isInquiry: this.isInquiry,
          rulesDisplayData: field.rulesDisplayData,
        },
        expressionProperties: {
          'templateOptions.disabled': this.isFormlyFieldDisabled,
          'templateOptions.required': this.isFormlyFieldRequired,
          // eslint-disable-next-line @typescript-eslint/no-shadow
          className: (model, formState, field) => {
            return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
          },
        },
        type: this.translateFieldType(field.Type),
        defaultValue: inGrid ? null : defaultValue,
        wrappers: !inGrid ? ['horizontal-field-wrapper'] : '',
        key: field.FieldID,
        templateOptions: {
          rows: Math.ceil(field.FieldHeight / 30) || 1,
          disabled: this.isInquiry,
        },
      };
    }
  }

  private buildSpaceField(field: RuleField) {
    if (field) {
      return {
        className: '',
        data: {
          fieldType: field.Type,
          rulesDisplayData: field.rulesDisplayData,
        },
        type: this.translateFieldType(field.Type),
        defaultValue: `<div style='height: ${field.FieldHeight}px;'>&nbsp;</div>`,
        wrappers: '',
        key: field.FieldID,
        templateOptions: {},
      };
    }
  }

  /**
   * Parse incoming JSON into Literal or Image
   * @param field
   * @returns html image or literal
   */
  public buildLiteral(field: RuleField): string {
    //parse html string for image element and modify the src attribute
    if (field?.HTML?.indexOf('<img') !== -1) {
      field.HTML = this.buildHTMLElement('img', field.HTML);
    }
    //parse the html string for hr element and adjust the style
    if (field?.HTML?.indexOf('<hr') !== -1) {
      field.HTML = this.buildHTMLElement('hr', field.HTML);
    }
    //parse the html string for span element and adjust the style
    if (field?.HTML?.indexOf('<span') !== -1) {
      field.HTML = this.buildHTMLElement('span', field.HTML);
    }
    //parse the html string for anchor element and modify the target attribute
    if (field?.HTML?.indexOf('<a') !== -1) {
      field.HTML = this.buildHTMLElement('a', field.HTML);
    }

    return field?.HTML ? field?.HTML : field?.Prompt;
  }

  /**
   * buildHTMLElement - parse the htmlstring and modified the styles/attributes
   * @param elementName - which element to parse
   * @param fieldHtml - html string
   * @returns - modified html string
   */
  private buildHTMLElement(elementName: 'img' | 'hr' | 'span' | 'a', fieldHtml: string): string {
    let htmlObject = htmlStringToElement(fieldHtml);
    htmlObject?.content?.querySelectorAll(elementName)?.forEach((el) => {
      switch (elementName) {
        case 'img':
          this.buildImage(el as HTMLImageElement);
          break;
        case 'hr':
          this.buildLine(el as HTMLHRElement);
          break;
        case 'span':
          this.buildLabel(el as HTMLSpanElement);
          break;
        case 'a':
          el.setAttribute('target', '_blank');
          break;
        default:
          break;
      }
    });

    return htmlObject.innerHTML;
  }

  /**
   * buildImage - set the image src attribute incase the src is clientimages directory
   * @param el - image element
   */
  private buildImage(el: HTMLImageElement): void {
    //used getattribute to get the src string value
    //in case of el.src it was getting resolved to url, and was causing issue
    if (el.getAttribute('src')?.startsWith('../') && (this.focusStudyWebPath || this.webPathRDE)) {
      let src = el.getAttribute('src').slice(2);
      if (this.router?.url?.includes('rde')) {
        el.src = this.webPathRDE?.concat(src);
      } else {
        el.src = this.focusStudyWebPath?.concat(src);
      }
    }
  }

  /**
   * buildLine - set styles for the line(hr) element
   * @param el - hr element
   */
  private buildLine(el: HTMLHRElement): void {
    el.style.height = '1px'; // Height is required for backgroundcolor property
    el.style.border = 'none'; // Overriding other package default style
    el.style.opacity = '1'; // Overriding other package default style
    if (el.style.color) {
      el.style.backgroundColor = Utilities.getColorHexCode(el.style.color);
      el.style.color = '';
    } else {
      el.style.backgroundColor = Utilities.getColorHexCode(el.style.backgroundColor);
    }

    if (el.style.textAlign === 'left') {
      el.style.marginLeft = '0';
      el.style.marginRight = 'auto';
    } else if (el.style.textAlign === 'right') {
      el.style.marginLeft = 'auto';
      el.style.marginRight = '0';
    } else if (el.style.textAlign === 'center') {
      el.style.margin = '0 auto';
    }
  }

  /**
   * buildLabel- modify style for the label(span) element
   * @param el - span element
   */
  private buildLabel(el: HTMLSpanElement): void {
    el.style.fontFamily = 'Lato';
    el.style.color = Utilities.getColorHexCode(el.style.color);
    el.style.backgroundColor = Utilities.getColorHexCode(el.style.backgroundColor);
  }

  /** Parse incoming JSON into Comments input
   */
  private buildCommentsInput(field: RuleField, inGrid: boolean) {
    if (field) {
      this.setModelFieldProperties(field);
      this.theModel.isSecureComments.set(field.FieldID, field.SecureComments ? true : false);
      return {
        data: {
          fieldType: field.Type,
          inGrid,
          fieldWidth: this.getFieldClassName(field.FieldWidth),
          promptWidth: this.getPromptClassName(field.PromptWidth),
          onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
          isInquiry: this.isInquiry,
          isSecureComments: this.theModel.isSecureComments.get(field.FieldID),
          rulesDisplayData: field.rulesDisplayData,
          fieldName: field.Name,
          isDisplayValidation: !this.theModel.isSecureComments.get(field.FieldID),
          field,
        },
        expressionProperties: {
          'templateOptions.disabled': this.isFormlyFieldDisabled,
          'templateOptions.required': this.isFormlyFieldRequired,
          // eslint-disable-next-line @typescript-eslint/no-shadow
          className: (model, formState, field) => {
            return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
          },
        },
        type: this.translateFieldType(field.Type),
        defaultValue: inGrid ? null : this.getData(field) ?? '',
        wrappers: !inGrid ? ['horizontal-field-wrapper'] : '',
        key: field.FieldID,
        templateOptions: {
          label: field.Prompt, // || field.Prompt === '' ? field.Prompt : field.Name,
          helpText: this.getInstructions(field),
          rows: Math.ceil(field.FieldHeight / 30) || 1,
          disabled: this.isInquiry || this.rulesService.context.theModel.isDisabled.get(field.FieldID),
        },
        validators: {
          validation: this.getCustomValidators(field),
        },
      };
    }
  }

  /** Parse incoming JSON into Default input
   */
  private buildDefaultInput(field: RuleField, inGrid: boolean) {
    if (field) {
      this.setModelFieldProperties(field);
      if (field.Type === BaseFieldTypes.Categorical && field.Prompt) {
        this.theModel.categoricalFields.set(field.FieldID, {
          label: field.Prompt,
          value: this.getData(field) as string,
        });
      }
      return {
        data: {
          fieldType: field.Type,
          inGrid,
          fieldWidth: this.getFieldClassName(field.FieldWidth, field),
          promptWidth: this.getPromptClassName(field.PromptWidth),
          onChange: this.ruleControlFields.get(field.FieldID) ? this.onChange : null,
          isInquiry: this.isInquiry,
          isComputed: isComputedField(field.Type),
          rulesDisplayData: field.rulesDisplayData,
          fieldName: field.Name,
          isDisplayValidation: true,
          isCurrency:
            field.Type === BaseFieldTypes.Numeric &&
            field.NumericValidation &&
            field.NumericValidation === FocusNumOrTextValidation.Currency
              ? true
              : false,
          field,
        },
        expressionProperties: {
          'templateOptions.disabled': (model, formState, fld) =>
            this.isFormlyFieldDisabled(model, formState, fld) || (fld.data.isComputed as boolean),
          'templateOptions.required': this.isFormlyFieldRequired,
          // eslint-disable-next-line @typescript-eslint/no-shadow
          className: (model, formState, field) => {
            return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
          },
        },
        id: field.FieldID,
        type: this.translateFieldType(field.Type),
        wrappers: !inGrid ? ['horizontal-field-wrapper'] : '',
        key: field.FieldID,
        defaultValue: inGrid ? '' : this.getData(field),
        templateOptions: {
          label: field.Prompt, // || field.Prompt === '' ? field.Prompt : field.Name,
          helpText: this.getInstructions(field),
          rows: Math.ceil(field.FieldHeight / 10) || 1,
          fieldType: field.Type,
          disabled: this.isInquiry || this.theModel.isDisabled.get(field.FieldID),
        },
        validators: {
          validation: this.getCustomValidators(field, inGrid),
        },
      };
    }
  }

  /**Get the bootstrap column for the element against the total width passed */
  private getColClass(elementWidth: number, rowWidth: number): string {
    //calcuate percentage make 12 as the base value
    let controlSize = Math.floor((elementWidth / rowWidth) * 12);
    return `col-lg-${controlSize}`;
  }

  /** Gets control size (label + field) */
  private getControlClassName(row: number, controlWidth: number, rowWidth: number = 0): string {
    if (row === 0) {
      return 'col-lg-12 col-md-12'; //stack the userfields of having 0/default row
    } else {
      //consider a minimum width in case of one control in a row
      rowWidth = rowWidth > 600 ? rowWidth : 600;
      return `${this.getColClass(controlWidth, rowWidth)} col-md-12`;
    }
  }

  /** Gets column size based on field width */
  private getFieldClassName(fieldWidth: number, field?: RuleField): string {
    //special case for radio groups, as they can wrap we want those to take all space avaiable
    if (
      (field?.Type === BaseFieldTypes.RadioGroup && (fieldWidth >= 210 || !fieldWidth)) ||
      this.fieldWithException(field)
    ) {
      return '';
    }
    return fieldWidth ? fieldWidth + 'px' : '100%';
  }

  private fieldWithException(field?: RuleField) {
    //Added few more fields as per the requirement to not expand above their minwidth.
    switch (field?.Type) {
      case BaseFieldTypes.CombinedDateTime:
      case BaseFieldTypes.Computed:
      case BaseFieldTypes.DateField:
      case BaseFieldTypes.ElapsedCombinedDateTime:
      case BaseFieldTypes.ElapsedDays:
      case BaseFieldTypes.ElapsedTime:
      case BaseFieldTypes.Numeric:
      case BaseFieldTypes.TimeField:
        return true;
      default:
        return false;
    }
  }

  /** Gets column size based on field width */
  private getPromptClassName(fieldWidth: number): string {
    return fieldWidth ? fieldWidth + 'px' : '100%';
  }

  /**
   * Gets custom validators
   * @param field field
   * @returns  custom validators array
   */
  public getCustomValidators(field: RuleField, inGrid = false): Validators[] {
    const customValidators: Validators[] = [];
    switch (field.Type) {
      case BaseFieldTypes.TimeField:
        customValidators.push(this.customValidators.noInvalidCacheCharacters(), this.customValidators.validateTime());
        break;
      case BaseFieldTypes.Numeric:
        customValidators.push(...this.getCustomValidatorsForNumeric(field.NumericValidation));
        break;
      case BaseFieldTypes.CombinedDateTime:
        break;
      case BaseFieldTypes.TextSingle:
        if (field.TextValidation) {
          if (field.TextValidation === FocusNumOrTextValidation.Email) {
            customValidators.push(
              this.customValidators.noInvalidCacheCharacters(),
              this.customValidators.emailValidator()
            );
          } else if (field.TextValidation === FocusNumOrTextValidation.LastNameFirstName) {
            customValidators.push(
              this.customValidators.noInvalidCacheCharacters(),
              this.customValidators.nameValidator()
            );
          } else if (field.TextValidation === FocusNumOrTextValidation.SSN) {
            customValidators.push(
              this.customValidators.noInvalidCacheCharacters(),
              this.customValidators.ssnValidator()
            );
          } else if (field.TextValidation === FocusNumOrTextValidation.ZipCode) {
            customValidators.push(
              this.customValidators.noInvalidCacheCharacters(),
              this.customValidators.zipCodeValidator()
            );
          } else if (field.TextValidation === FocusNumOrTextValidation.Phone) {
            customValidators.push(
              this.customValidators.noInvalidCacheCharacters(),
              this.customValidators.phoneValidator()
            );
          }
        }
      case BaseFieldTypes.Comments:
      case BaseFieldTypes.WordProcessing:
        customValidators.push(this.customValidators.noInvalidCacheCharacters());
        break;
      case BaseFieldTypes.DateField:
        customValidators.push(this.customValidators.dateSyntaxValidator());
        break;
      case BaseFieldTypes.SelectSingleFromList:
      case BaseFieldTypes.SelectSingleFromLookup:
        if (inGrid) {
          if (this.theModel.isMandatory.get(field.FieldID)) {
            customValidators.push(this.customValidators.dictionaryRequiredValidator());
          }
        } else {
          customValidators.push(
            this.customValidators.userFieldsDictionaryRequiredValidator(this.theModel, field?.FieldID)
          );
        }
        break;
      case BaseFieldTypes.SelectMultipleFromLookup:
        customValidators.push(
          this.customValidators.userFieldsNoDuplicateValidator(field?.FieldID),
          this.customValidators.userFieldsMultiDictionaryRequiredValidator(this?.theModel, field?.FieldID)
        );
        break;
    }

    return customValidators;
  }

  /**
   * get Custom Validators For Numeric
   * @param numericValidation
   * @returns customValidators
   */
  private getCustomValidatorsForNumeric(numericValidation: string): ValidationFnReturnType[] {
    const customValidators: ValidationFnReturnType[] = [];
    customValidators.push(this.customValidators.noInvalidCacheCharacters());
    switch (numericValidation) {
      case FocusNumOrTextValidation.Currency:
        customValidators.push(this.customValidators.currency());
        break;
      case FocusNumOrTextValidation.Integer:
        customValidators.push(this.customValidators.integer());
        break;
      case FocusNumOrTextValidation.NonNegativeInteger:
        customValidators.push(this.customValidators.nonNegativeInteger());
        break;
      case FocusNumOrTextValidation.NonNegativeNumeric:
        customValidators.push(this.customValidators.nonNegativeNumeric());
        break;
      case FocusNumOrTextValidation.PositiveInteger:
        customValidators.push(this.customValidators.positiveInteger());
        break;
      case FocusNumOrTextValidation.PositiveNumeric:
        customValidators.push(this.customValidators.positiveNumeric());
        break;
      default:
        customValidators.push(this.customValidators.validNumber());
    }
    return customValidators;
  }

  /**
   * translateFieldType - convert the Conduent field type to a formly field type
   */
  private translateFieldType(conduentType: BaseFieldTypes): string {
    let formType: string;

    switch (conduentType) {
      case BaseFieldTypes.Categorical:
        formType = 'cm-formly-text'; // categorical
        break;

      case BaseFieldTypes.TextMultiple:
        formType = 'cm-formly-multitext'; // multi text
        break;

      case BaseFieldTypes.CheckBox:
        formType = 'cm-formly-checkbox'; // checkbox
        break;

      case BaseFieldTypes.CombinedDateTime:
        formType = 'cm-formly-date-time'; // combine date/time
        break;

      case BaseFieldTypes.Comments:
        formType = 'cm-formly-comments'; // comments
        break;

      case BaseFieldTypes.Computed:
        formType = 'cm-formly-text'; // computed
        break;

      case BaseFieldTypes.DateField:
        formType = 'cm-formly-date'; // date
        break;

      case BaseFieldTypes.SelectSingleFromList:
        formType = 'cm-formly-select-from-list'; // drop down single select
        break;

      case BaseFieldTypes.ElapsedCombinedDateTime:
        formType = 'cm-formly-text'; // elapsed combined date/time
        break;

      case BaseFieldTypes.ElapsedDays:
        formType = 'cm-formly-text'; // elapsed days
        break;

      case BaseFieldTypes.ElapsedTime:
        formType = 'cm-formly-text'; // elapsed time
        break;

      case BaseFieldTypes.Grid:
        formType = 'cm-formly-grid'; // grid
        break;

      case BaseFieldTypes.Group:
        formType = 'cm-formly-text'; // group
        break;

      case BaseFieldTypes.HTMLCode:
        formType = 'cm-formly-html'; // html code
        break;

      case BaseFieldTypes.Image:
        formType = 'cm-formly-html'; // image
        break;

      case BaseFieldTypes.Literal:
        formType = 'cm-formly-html'; // label
        break;

      case BaseFieldTypes.Numeric:
        formType = 'cm-formly-text'; // numeric
        break;

      case BaseFieldTypes.RadioGroup:
        formType = 'cm-formly-radio-group'; // radio group
        break;

      case BaseFieldTypes.RadioButton:
        formType = 'cm-formly-radio-group'; // radio button group ? not sure on this
        break;

      case BaseFieldTypes.SelectMultipleFromLookup:
        formType = 'cm-formly-select'; // select multiple
        break;

      case BaseFieldTypes.SelectSingleFromLookup:
        formType = 'cm-formly-select'; // select single
        break;

      case BaseFieldTypes.Space:
        formType = 'cm-formly-html'; // space
        break;

      case BaseFieldTypes.Tab:
        formType = 'cm-formly-text'; // tab
        break;

      case BaseFieldTypes.TextSingle:
        formType = 'cm-formly-text'; // text
        break;

      case BaseFieldTypes.TimeField:
        formType = 'cm-formly-time'; // time
        break;

      case BaseFieldTypes.WordProcessing:
        formType = 'cm-formly-comments'; // word processing
        break;

      case BaseFieldTypes.YesNo:
        formType = 'cm-formly-radio-group'; // yes/no
        break;

      case BaseFieldTypes.YesNoBlank:
        formType = 'cm-formly-radio-group'; // yes/no/blank
        break;

      case BaseFieldTypes.YesNoNABlank:
        formType = 'cm-formly-radio-group'; // yes/no/na/blank
        break;

      case BaseFieldTypes.YesNoUnknown:
        formType = 'cm-formly-radio-group'; // yes/no/unknown
        break;

      case BaseFieldTypes.YesNoUnknownBlank:
        formType = 'cm-formly-radio-group'; // yes/no/unknown/blank
        break;

      default:
        formType = 'cm-formly-text'; // we got something we didnt plan for
        break;
    }

    return formType;
  }

  /**
   * isGroupOpen
   * @returns state bool
   */
  private isGroupOpen(): boolean {
    return this.groupingState;
  }

  /**
   * setGroupingState
   * @param state bool
   */
  private setGroupingState(state: boolean): void {
    this.groupingState = state;
  }

  /**
   * createTabset - create an empty tabset that we can add tabs in the fieldGroup []
   * @returns object
   */
  private createTabset(): FieldsGroupModel {
    this.currTabsetField = {
      className: 'col-12 my-2',
      type: 'cm-formly-tab',
      fieldGroup: [],
    };
    this.currTabset = this.currTabsetField;
    return this.currTabsetField;
  }

  /**
   * getTabObjectFields - get a tab field w/its components
   * @param string srcTabField
   * @returns object tabfield
   */
  private getTabFields(srcTabField: RuleField, label: string): TabFieldData {
    let targetTab: TabFieldData;
    let currField;

    const subTabset: FieldsGroupModel = {
      className: 'col-12 my-2',
      type: 'cm-formly-tab',
      fieldGroup: [],
    };
    this.setModelFieldProperties(srcTabField);
    this.theModel.tabList.push(srcTabField.FieldID);
    targetTab = {
      type: 'tab',
      id: `tab-${srcTabField.FieldID}`,
      data: {
        fieldID: srcTabField.FieldID,
        inGrid: false,
        isInquiry: this.isInquiry,
        rulesDisplayData: srcTabField.rulesDisplayData,
        fieldHeight: srcTabField?.FieldHeight,
        hScroll: false,
      },
      templateOptions: {
        tabTitle: label,
      },
      fieldGroup: [],
      hideExpression: this.isFormlyFieldHidden,
    };

    // populate the fieldGroup array of the tab
    if (srcTabField?.Fields && srcTabField?.Fields?.length > 0) {
      let childFieldsGroupByRow = this.groupByRowUserFields(srcTabField?.Fields);
      let maxicol = this.maximumOfColumnInGroupOrGrid(srcTabField?.Fields);
      const [firstRowValue] = childFieldsGroupByRow.values();
      if (
        !targetTab.data?.hScroll &&
        (firstRowValue?.size > this.columnThresholdToFitWindow || maxicol > this.columnThresholdToFitWindow)
      ) {
        targetTab.data.hScroll = true;
      }
      for (let [userFieldsRowKey, userFieldsGroupByColumn] of childFieldsGroupByRow) {
        let RowFields: FieldsGroupModel = {
          fieldGroupClassName: this.getFieldGroupClass(
            firstRowValue.size,
            this.hasRowColumnSettings(userFieldsRowKey, userFieldsGroupByColumn)
          ),
          fieldGroup: [],
        };

        for (let userFieldsInColumn of userFieldsGroupByColumn.values()) {
          let ColFields: FieldsGroupModel = {
            fieldGroup: [],
            className: 'col',
          };
          userFieldsInColumn?.forEach((childField, index) => {
            /**This section is used to identify the first element in a tab */
            if (index === 0) {
              childField.FirstTabElement = true;
            }
            /**End */
            this.userFields.set(childField.FieldID, childField);

            if (this.getGroupFieldType(childField.Type) === 'group') {
              currField = this.getGroupFields(childField, childField.Prompt);
              targetTab.templateOptions = { tabTitle: label };
              this.addFieldTo(ColFields.fieldGroup, currField);
            } else if (this.getGroupFieldType(childField.Type) === 'grid') {
              currField = this.getGridFields(childField);
              this.addFieldTo(ColFields.fieldGroup, currField);
            } else {
              switch (childField.Type) {
                case BaseFieldTypes.CheckBox:
                  currField = this.buildCheckBoxInput(childField, false, false);
                  break;
                case BaseFieldTypes.SelectSingleFromList:
                case BaseFieldTypes.SelectSingleFromLookup:
                case BaseFieldTypes.SelectMultipleFromLookup:
                  currField = this.buildSelectInput(childField, false);
                  break;
                case BaseFieldTypes.YesNo:
                case BaseFieldTypes.YesNoBlank:
                case BaseFieldTypes.YesNoNABlank:
                case BaseFieldTypes.YesNoUnknown:
                case BaseFieldTypes.YesNoUnknownBlank:
                case BaseFieldTypes.RadioGroup:
                  currField = this.buildRadioGroupInput(childField, false);
                  break;
                case BaseFieldTypes.CombinedDateTime:
                  currField = this.buildDateTimeField(childField, false, false);
                  break;
                case BaseFieldTypes.Literal:
                  currField = this.buildHTMLField(childField, false);
                  break;
                case BaseFieldTypes.Space:
                  currField = this.buildSpaceField(childField);
                  break;
                case BaseFieldTypes.DateField:
                case BaseFieldTypes.ElapsedCombinedDateTime:
                  currField = this.buildDateField(childField, false, false);
                  break;
                case BaseFieldTypes.Group:
                  //if condition above handles this case
                  break;
                case BaseFieldTypes.Tab:
                  this.addFieldTo(subTabset.fieldGroup, this.getTabFields(childField, childField.Prompt));
                  break;
                case BaseFieldTypes.Grid:
                  //if condition above handles this case
                  break;
                case BaseFieldTypes.Comments:
                case BaseFieldTypes.WordProcessing:
                  currField = this.buildCommentsInput(childField, false);
                  break;
                default:
                  currField = this.buildDefaultInput(childField, false);
                  break;
              }
              targetTab.templateOptions = { tabTitle: label };
              if (childField.Type !== BaseFieldTypes.Tab) {
                this.addFieldTo(ColFields.fieldGroup, currField);
              } else if (subTabset.fieldGroup && subTabset.fieldGroup.length === 1) {
                this.addFieldTo(ColFields.fieldGroup, subTabset);
              }
            }
          });
          ColFields.fieldGroup = this.wrapConsecutiveGridFields(ColFields.fieldGroup);
          this.addFieldTo(RowFields.fieldGroup, ColFields);
        }
        this.addFieldTo(targetTab.fieldGroup, RowFields);
      }
    } else {
      //a bug in formly? Tab without any controls messes up validation for all controls in that form.
      currField = {
        className: '',
        data: {},
        type: 'cm-formly-html',
        defaultValue: `<div style='height: 1px;'>&nbsp;</div>`,
        wrappers: '',
        templateOptions: {},
      };

      this.addFieldTo(targetTab.fieldGroup, currField);
    }
    this.preserveValuesOnHide(targetTab as unknown as FormlyFieldConfig);
    return targetTab;
  }

  /**
   * Opts a field and all its descendants out of formly's resetFieldOnHide (default true in v6).
   * Without this, hiding a tab via an Invisible rule wipes the model values of its child fields,
   * so they are blank when the tab is shown again. Clearing on hide is handled explicitly by
   * RulesService for InvisibleAndDelete, so formly must not reset values on its own.
   * @param field formly field config
   */
  private preserveValuesOnHide(field: FormlyFieldConfig): void {
    if (!field) {
      return;
    }
    field.resetOnHide = false;
    field.fieldGroup?.forEach((child) => this.preserveValuesOnHide(child));
    // Grid rows are built from the fieldArray template (or factory)
    const fieldArray = field.fieldArray;
    if (typeof fieldArray === 'function') {
      field.fieldArray = (rowField: FormlyFieldConfig) => {
        const rowConfig = fieldArray(rowField);
        this.preserveValuesOnHide(rowConfig);
        return rowConfig;
      };
    } else if (fieldArray) {
      this.preserveValuesOnHide(fieldArray);
    }
  }
  /** Recursively find all the group/grid fields maixmum column value
   * @param userfields -Array of Userfields
   */
  private maximumOfColumnInGroupOrGrid(userfields: ExtendedUserFormField[]): number {
    let maxNoColumn: number = 1;
    for (let userfield of userfields) {
      if (userfield?.Fields && maxNoColumn < this.maximumOfColumnInGroupOrGrid(userfield?.Fields)) {
        maxNoColumn = this.maximumOfColumnInGroupOrGrid(userfield?.Fields);
      }
      if (userfield?.Type === BaseFieldTypes.Group && maxNoColumn < userfield?.Columns) {
        maxNoColumn = userfield?.Columns;
      }
    }
    return maxNoColumn;
  }
  /**
   * getGroupFields - Gets fields and places them in a flexbox layout, following the User Fields Definition Columns and Rows parama
   * @param string srcTabField
   * @returns object tabfield
   */
  private getGroupFields(srcGroupField: RuleField, label: string) {
    this.setModelFieldProperties(srcGroupField);

    let targetGroup: GroupFieldData;
    let currField;

    const subTabset: FieldsGroupModel = {
      className: 'col-12 my-2',
      type: 'cm-formly-tab',
      fieldGroup: [],
    };

    targetGroup = {
      className: 'col-12',
      fieldGroupClassName: `group-container`,
      data: {
        fieldID: srcGroupField.FieldID,
        inGrid: false,
        isInquiry: this.isInquiry,
        rulesDisplayData: srcGroupField.rulesDisplayData,
      },
      expressionProperties: {
        'templateOptions.disabled': this.isFormlyFieldDisabled,
        'templateOptions.required': this.isFormlyFieldRequired,
        className: (model, formState, field) => {
          return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
        },
      },
      fieldGroup: [],
    };

    // populate the fieldGroup array of the group
    if (srcGroupField?.Fields) {
      let userFieldsGroupByRow = this.groupByRowUserFields(srcGroupField?.Fields);

      const [firstRowValue] = userFieldsGroupByRow.values();

      for (let [userFieldsRowKey, userFieldsGroupByColumn] of userFieldsGroupByRow) {
        let RowFields: FieldsGroupModel = {
          fieldGroupClassName: this.getFieldGroupClass(
            firstRowValue.size,
            this.hasRowColumnSettings(userFieldsRowKey, userFieldsGroupByColumn)
          ),
          fieldGroup: [],
        };

        for (let userFieldsInColumn of userFieldsGroupByColumn.values()) {
          let ColFields: FieldsGroupModel = {
            fieldGroup: [],
            className: 'col',
          };
          userFieldsInColumn.forEach((childField) => {
            this.userFields.set(childField.FieldID, childField);

            if (this.getGroupFieldType(childField.Type) === 'grid') {
              currField = this.getGridFields(childField);
              this.addFieldTo(ColFields.fieldGroup, currField);
            } else {
              switch (childField.Type) {
                case BaseFieldTypes.CheckBox:
                  currField = this.buildCheckBoxInput(childField, false, true);
                  break;
                case BaseFieldTypes.SelectSingleFromList:
                case BaseFieldTypes.SelectSingleFromLookup:
                case BaseFieldTypes.SelectMultipleFromLookup:
                  currField = this.buildSelectInput(childField, false);
                  break;
                case BaseFieldTypes.YesNo:
                case BaseFieldTypes.YesNoBlank:
                case BaseFieldTypes.YesNoNABlank:
                case BaseFieldTypes.YesNoUnknown:
                case BaseFieldTypes.YesNoUnknownBlank:
                case BaseFieldTypes.RadioGroup:
                  currField = this.buildRadioGroupInput(childField, false);
                  break;
                case BaseFieldTypes.CombinedDateTime:
                  currField = this.buildDateTimeField(childField, false, true);
                  break;
                case BaseFieldTypes.DateField:
                  currField = this.buildDateField(childField, false, true);
                  break;
                case BaseFieldTypes.Group:
                  currField = this.getGroupFields(childField, childField.Name);
                  break;
                case BaseFieldTypes.Grid:
                  // if condition above handles this case
                  break;
                case BaseFieldTypes.Literal:
                  currField = this.buildHTMLField(childField, false);
                  break;
                case BaseFieldTypes.Space:
                  currField = this.buildSpaceField(childField);
                  break;
                case BaseFieldTypes.ElapsedCombinedDateTime:
                case BaseFieldTypes.ElapsedDays:
                case BaseFieldTypes.ElapsedTime:
                case BaseFieldTypes.Computed:
                  currField = this.buildComputedField(childField, false, true);
                  break;
                case BaseFieldTypes.Tab:
                  this.addFieldTo(subTabset.fieldGroup, this.getTabFields(childField, childField.Prompt));
                  break;
                default:
                  currField = this.buildDefaultInput(childField, false);
                  break;
              }
              targetGroup.templateOptions = { groupTitle: label };
              if (childField.Type !== BaseFieldTypes.Tab) {
                this.addFieldTo(ColFields.fieldGroup, currField);
              } else if (subTabset.fieldGroup && subTabset.fieldGroup.length === 1) {
                this.addFieldTo(ColFields.fieldGroup, subTabset);
              }
            }
          });
          ColFields.fieldGroup = this.wrapConsecutiveGridFields(ColFields.fieldGroup);
          this.addFieldTo(RowFields.fieldGroup, ColFields);
        }
        this.addFieldTo(targetGroup.fieldGroup, RowFields);
      }
    }
    return targetGroup;
  }

  private setModelFieldProperties(field: RuleField): void {
    this.theModel.isVisible.set(field.FieldID, true);
    this.theModel.isDisabled.set(field.FieldID, false);
    this.theModel.isRequired.set(field.FieldID, false);
    this.theModel.isReadOnly.set(field.FieldID, field.ReadOnly ? true : false);
    this.theModel.isMandatory.set(field.FieldID, field.Mandatory ? true : false);
    this.theModel.fieldType.set(field.FieldID, field.Type);
  }

  /**
   * getGroupFieldType
   */
  private getGroupFieldType(fieldType: BaseFieldTypes): GroupFieldType {
    let groupfieldType: GroupFieldType;

    switch (fieldType) {
      case BaseFieldTypes.Grid:
        groupfieldType = 'grid';
        break;
      case BaseFieldTypes.Group:
        groupfieldType = 'group';
        break;
      case BaseFieldTypes.Tab:
        groupfieldType = 'tab';
        break;
      case BaseFieldTypes.RadioGroup:
        groupfieldType = 'radio-group';
        break;

      default:
        groupfieldType = '';
    }
    return groupfieldType;
  }

  /**
   * getGridFields - get a grid field w/its components
   * @param string srcTabField
   * @returns object tabfield
   */
  private getGridFields(srcGridField: RuleField) {
    this.setModelFieldProperties(srcGridField);
    let currField;
    let col;
    const cols = [];
    const fgroup = [];
    let targetGrid = {
      key: srcGridField.FieldID,
      type: 'cm-formly-datatable',
      className: 'w-100 display-grid ps-2',
      data: {
        fieldID: srcGridField.FieldID,
        inGrid: true,
        isInquiry: this.isInquiry,
        isDisabled: this.theModel.isDisabled.get(srcGridField.FieldID),
        model: this.theModel,
        gridFields: srcGridField?.Fields?.map((a) => a.FieldID),
        rulesDisplayData: srcGridField.rulesDisplayData,
        onChange: this.ruleControlFields.get(srcGridField.FieldID) ? this.onChange : null,
        field: srcGridField,
      },
      expressionProperties: {
        'templateOptions.disabled': this.isFormlyFieldDisabled,
        className: (model, formState, field) => {
          return this.isFormlyFieldHidden(model, formState, field) ? 'hidden-field' : '';
        },
      },
      templateOptions: {
        columns: [],
        label: srcGridField.Name,
        disabled: this.isInquiry || this.theModel.isDisabled.get(srcGridField.FieldID),
      },
      fieldArray: { fieldGroup: [] },
    };
    // populate the column options and the fieldGroup arrays of the grid
    if (srcGridField?.Fields?.length) {
      srcGridField?.Fields?.forEach((childField) => {
        this.userFields.set(childField.FieldID, childField);

        if (this.getGroupFieldType(childField.Type) !== 'tab') {
          // if its not a tab
          if (this.getGroupFieldType(childField.Type) !== 'radio-group') {
            // if its not a radio group
            currField = this.buildGridFields(childField);
            if (currField) {
              currField.templateOptions.disabled = this.theModel.isDisabled.get(childField.FieldID);
              currField.disabled = this.theModel.isDisabled.get(childField.FieldID);
              currField.data.fieldID = childField.FieldID;
              currField.data.inGrid = true;
              currField.data.isInquiry = this.isInquiry;
              currField.data.isDisabled = this.theModel.isDisabled.get(childField.FieldID);
              currField.data.isSecureComments = this.theModel.isSecureComments.get(childField.FieldID);
              currField.data.getModel = (): UserFieldsModel => {
                return this.rulesService.context.theModel;
              };
              currField.data.parentFieldID = srcGridField.FieldID;
              currField.expressionProperties = {
                'templateOptions.disabled': this.isInquiry || this.isFormlyGridFieldDisabled,
                'templateOptions.required': this.isFormlyGridFieldRequired,
              };

              col = {
                name: childField.Prompt || '',
                prop: childField.FieldID,
                cellTemplate: currField,
                canAutoResize: false,
                draggable: false,
                resizeable: false,
                sortable: false,
                width: this.fieldWithException(childField) ? '' : childField?.FieldWidth,
              };
              cols.push(col);
              fgroup.push(currField);
            }
          }
          targetGrid.templateOptions.columns = cols;
          targetGrid.fieldArray.fieldGroup = fgroup;
        }
      });
    }
    const arrayTemplate = this.getGridTemplate(targetGrid);
    this.loadGridData(targetGrid, arrayTemplate);
    return targetGrid;
  }

  /**
   * Gets grid template
   * @param gridObject is the grid object
   * @returns array of field IDs in grid
   */
  private getGridTemplate(gridObject): string[] {
    const arrayObject = gridObject.fieldArray.fieldGroup;
    let arrayTemplate: string[];
    arrayObject.forEach((field) => {
      arrayTemplate = { [field.key]: null, ...arrayTemplate };
    });
    return arrayTemplate;
  }

  /** Load Grid Data
   * Goes trough Data object in formRowData and checks if there is a value, then assigns it to field in model.
   * @param gridObject is the grid object
   * @param arrayTemplate is an array of field IDs in grid
   */
  private loadGridData(gridObject, arrayTemplate: string[]) {
    const gridKey: string = gridObject.key;
    if (!this.theModel[gridKey]) {
      this.theModel[gridKey] = [];
    }
    const arrayObject = gridObject.fieldArray.fieldGroup;
    if (this.formRawData.Data) {
      arrayObject.forEach((field) => {
        const thisFieldData = this.formRawData.Data.filter((data) => data.FieldID === field.key);
        thisFieldData.forEach((fieldData) => {
          if (fieldData) {
            if (!this.theModel[gridKey][fieldData.RowID]) {
              this.theModel[gridKey][fieldData.RowID] = {};
            }
            const fieldType = this.theModel.fieldType.get(field.key);
            this.theModel[gridKey][fieldData.RowID] = {
              [fieldData.FieldID]: this.getData(fieldData, fieldData.RowID, fieldType, true),
              ...this.theModel[gridKey][fieldData.RowID],
            };
          }
        });
      });

      if (
        (!this.isInquiry && this.theModel[gridKey]?.length === 0) ||
        (this.theModel[gridKey]?.length > 0 && this.objectHasAnyValue(gridKey))
      ) {
        this.theModel[gridKey].push(arrayTemplate);
      }
      this.patchFormData(gridKey);
    } else {
      if (
        (!this.isInquiry && this.theModel[gridKey]?.length === 0) ||
        (this.theModel[gridKey]?.length > 0 && this.objectHasAnyValue(gridKey))
      ) {
        this.theModel[gridKey].push(arrayTemplate);
        this.patchFormData(gridKey);
      }
    }
  }

  /**
   * Checks if last object in the array has any value
   * @param gridKey gridKey to find the model
   */
  public objectHasAnyValue(gridKey: string): boolean {
    let hasValue = false;
    if (
      gridKey &&
      this.theModel &&
      this.theModel[gridKey] &&
      this.theModel[gridKey]?.length > 0 &&
      this.theModel[gridKey][this.theModel[gridKey]?.length - 1]
    ) {
      const data = JSON.parse(
        JSON.stringify(this.theModel[gridKey][this.theModel[gridKey]?.length - 1]).replace('"#"', 'null')
      );
      Object.keys(data).forEach((key) => {
        if (data[key]) {
          hasValue = true;
        }
      });
    }
    return hasValue;
  }

  /**
   * Patchs form data
   * @param gridKey grid key ID
   */
  private patchFormData(gridKey: string): void {
    this.theModel[gridKey] = [...this.theModel[gridKey]];
    const gridData = this.theModel[gridKey];
    this.theForm.controls[gridKey] = this.fb.array([]);
    const Id = this.theForm.get(gridKey) as UntypedFormArray;
    if (gridData && Id) {
      for (let data of gridData) {
        Id.push(this.fb.group({ ...data }));
      }
    }

    this.theForm.markAsPristine();
  }

  /** Build each field */
  private buildGridFields(field: ExtendedUserFormField) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let fieldData: any = {};
    // this.addField(field)
    switch (field.Type) {
      case BaseFieldTypes.Group:
        this.buildGridFieldGroup(field);
        break;
      case BaseFieldTypes.Tab:
      case BaseFieldTypes.Grid:
        break;
      case BaseFieldTypes.YesNo:
      case BaseFieldTypes.YesNoBlank:
      case BaseFieldTypes.YesNoNABlank:
      case BaseFieldTypes.YesNoUnknown:
      case BaseFieldTypes.YesNoUnknownBlank:
      case BaseFieldTypes.RadioGroup:
        fieldData = this.buildRadioGroupInput(field, true);
        break;
      case BaseFieldTypes.SelectSingleFromList:
      case BaseFieldTypes.SelectSingleFromLookup:
      case BaseFieldTypes.SelectMultipleFromLookup:
        fieldData = this.buildSelectInput(field, true);
        break;
      case BaseFieldTypes.Comments:
      case BaseFieldTypes.WordProcessing:
        fieldData = this.buildCommentsInput(field, true);
        break;
      case BaseFieldTypes.CheckBox:
        fieldData = this.buildCheckBoxInput(field, true, false);
        break;
      case BaseFieldTypes.Literal:
        fieldData = this.buildHTMLField(field, true);
        break;
      case BaseFieldTypes.Space:
        fieldData = this.buildSpaceField(field);
        break;
      case BaseFieldTypes.CombinedDateTime:
        fieldData = this.buildDateTimeField(field, true, false);
        break;
      case BaseFieldTypes.DateField:
      case BaseFieldTypes.ElapsedCombinedDateTime:
        fieldData = this.buildDateField(field, true, false);
        break;
      default:
        fieldData = this.buildDefaultInput(field, true);
        break;
    }
    // Execute load rules here

    let tempData = fieldData;
    if (fieldData && !fieldData.key && fieldData.fieldGroup && fieldData.fieldGroup[0]) {
      tempData = fieldData.fieldGroup[0];
    }

    if (tempData?.templateOptions?.label) {
      tempData.templateOptions.label = null;
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return tempData;
  }
  /** Function to check if the FormlyGrid's member field is disabled or not */
  private isFormlyGridFieldDisabled: formlyFunction = (_model, _formState, field: FormlyFieldConfig): boolean => {
    return (
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((field as any)?.data?.isComputed as boolean) ||
      this.isInquiry ||
      this.rulesService?.getGridFieldsState(
        field?.templateOptions?.gridId,
        field?.templateOptions?.rowIndex,
        field.key as string
      )?.disabled
    );
  };
  /** Function to check if the FormlyGrid's member field is mandatory or required */
  private isFormlyGridFieldRequired: formlyFunction = (_model, _formState, field): boolean => {
    let isEmptyObject = true;
    if (_model == null || _model === undefined) {
      isEmptyObject = true;
    } else {
      Object.keys(_model).forEach((key) => {
        if (_model[key] != null && _model[key] !== '' && _model[key] !== undefined) {
          isEmptyObject = isEmptyObject && false;
        }
      });
    }
    return !isEmptyObject
      ? this.rulesService?.getGridFieldsState(field.templateOptions.gridId, 0, field.key as string)?.mandatory
      : false;
  };

  /**Function to check if the formly field is hidden */
  private isFormlyFieldHidden: formlyFunction = (_model, _formState, field: FormlyFieldConfig): boolean => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fieldID = (field as any)?.data?.fieldID as string;
    return (
      (fieldID ?? field?.key) &&
      this.theModel?.isVisible &&
      !this.theModel.isVisible.get((fieldID ?? field?.key) as string)
    );
  };

  /**Function to check if the formly field is disabled */
  private isFormlyFieldDisabled: formlyFunction = (_model, _formState, field: FormlyFieldConfig): boolean => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fieldID = (field as any)?.data?.fieldID as string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fieldName = (field as any)?.data?.fieldName as string;
    // Enable 'Event Date' for EMR Linking
    if (this.rdeService.originalSource === 'EMR' && fieldName === 'Event Date') {
      return false;
    } else {
      return (
        (fieldID ?? field?.key) &&
        (this.theModel?.isDisabled?.get(fieldID ?? (field.key as string)) ||
          this.theModel?.isReadOnly?.get(fieldID ?? (field.key as string)) ||
          this.isInquiry)
      );
    }
  };

  /**Function to check formly field is required */
  private isFormlyFieldRequired: formlyFunction = (_model, _formState, field: FormlyFieldConfig): boolean => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fieldID = (field as any)?.data?.fieldID as string;
    return (
      (fieldID ?? field?.key) &&
      (this.theModel?.isRequired?.get(fieldID ?? (field.key as string)) ||
        this.theModel?.isMandatory?.get(fieldID ?? (field.key as string)))
    );
  };
}
