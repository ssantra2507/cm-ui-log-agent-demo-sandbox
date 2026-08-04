import { Component, EventEmitter, Output, ViewEncapsulation } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Obstetrics, ObstetricsChild } from 'projects/cm-midas-api';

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
  encapsulation: ViewEncapsulation.None,
})
export class GeneralComponent extends MidasTabComponent<Obstetrics> {
  /** bubbled to the parent (which owns the save-before-traverse gate + Neonatal navigation, CF-026). */
  @Output() addNewborn = new EventEmitter<void>();
  @Output() babySelected = new EventEmitter<ObstetricsChild>();

  // Dictionary bindings (CF-015 — verified against OB.resx per-column DictionaryLookup values).
  // cm-dictionarymultr takes the dictionary as a string; the enum values serialize to these strings.
  public readonly deliveryTypeDictionary = 'OBDeliveryTypes_39';
  public readonly bloodTypeDictionary = 'OBBloodTypes_54';
  public readonly providersDictionary = 'Providers_1';
  public readonly maternalRiskDictionary = 'OBMaternalRiskFactors_55';
  public readonly laborRiskDictionary = 'OBLaborRiskFactors_56';
  public readonly anesthesiaTypeDictionary = 'AnesthesiaTypes_12';
  public readonly deliveryParameterDictionary = 'OBDeliveryParameters_57';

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
