import { Component, EventEmitter, Output, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Obstetrics, ObstetricsChild } from 'projects/cm-midas-api';
import { constantRDE } from 'src/cm-core/classes/constant';
import { GeneralTestIds } from './general.testids';

/**
 * Obstetrics General tab (legacy tpGeneral) — the delivery event, four clinical dictionary collections
 * and the read-only newborn roll-up. Extends MidasTabComponent so it shares the parent FormGroup, the
 * hasError/validationError helpers and onUIControlValueChange. It injects UIControlComponentService and
 * passes it to super(...) so the four cm-dictionarymultr controls' (changed) fires (the Outcomes pattern).
 *
 * The design regroups the fields into five named sections (D-12): Labor & Delivery Details, Obstetric
 * History, Care Providers, Labor & Delivery Risk Factors, Newborn Information.
 */
@Component({
  standalone: false,
  selector: 'cm-obstetrics-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class GeneralComponent extends MidasTabComponent<Obstetrics> {
  readonly testIds: Readonly<Record<string, string>> = GeneralTestIds;


  /** bubbled to the parent (which owns the save-before-traverse gate + Neonatal navigation, CF-026). */
  @Output() addNewborn = new EventEmitter<void>();
  @Output() babySelected = new EventEmitter<ObstetricsChild>();

  /** "Asterisks indicate required fields." — sourced from the shared constant (avoidable-denied pattern). */
  public asterisksMessage = constantRDE?.asterisksMessage;

  // Dictionary bindings (CF-015 — verified against OB.resx per-column DictionaryLookup values).
  // cm-dictionary / cm-dictionarymultr resolve the binding via DictionaryEnum[<value>], so the
  // string passed MUST be the enum *key* name (e.g. 'OBDeliveryTypes'), not the '_NN'-suffixed enum
  // value. TypeScript string enums have no reverse mapping — passing the value yields undefined and
  // the DictNum is dropped from the lookup payload (500). Matches the working Outcomes pattern.
  public readonly deliveryTypeDictionary = 'OBDeliveryTypes';
  public readonly bloodTypeDictionary = 'OBBloodTypes';
  public readonly providersDictionary = 'Providers';
  public readonly maternalRiskDictionary = 'OBMaternalRiskFactors';
  public readonly laborRiskDictionary = 'OBLaborRiskFactors';
  public readonly anesthesiaTypeDictionary = 'AnesthesiaTypes';
  public readonly deliveryParameterDictionary = 'OBDeliveryParameters';

  // templateItem objects — the FIRST key MUST equal the child class member name or the save payload is
  // shaped wrong (dictionarymultr derives dictKeyValue = Object.keys(templateItem)[0]). <Key>Name is the display.
  public readonly maternalRiskTemplate = { MaternalRiskFactor: [''], MaternalRiskFactorName: '' };
  public readonly laborRiskTemplate = { LaborRiskFactor: [''], LaborRiskFactorName: '' };
  public readonly anesthesiaTypeTemplate = { Type: [''], TypeName: '' };
  public readonly deliveryParameterTemplate = { Parameter: [''], ParameterName: '' };

  constructor(
    protected override modalService: BsModalService,
    protected override uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, uiControlComponentService);
  }

  public onAddNewborn(): void {
    this.addNewborn.emit();
  }

  public onBabySelected(child: ObstetricsChild): void {
    this.babySelected.emit(child);
  }
}
