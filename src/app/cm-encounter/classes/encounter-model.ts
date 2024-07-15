import { Encounter } from 'src/app/cm-model/encounter';
import {
  DictTerm,
  EncounterAccommodationHistory,
  EncounterAPC,
  EncounterComplaints,
  EncounterConsultants,
  EncounterProviders,
  EncounterCostCenters,
  EncounterDiagnoses,
  EncounterDiagnosticOrders,
  EncounterEncounterIDNumbers,
  EncounterLocationHistory,
  EncounterProcedures,
  EncounterTypeHistory,
  FileDictTerm,
  UserFormForm,
} from 'projects/cm-midas-api';

/** the encounter model is used to define the data structure for the Encounter form */
export class EncounterModel {
  /** constructor method defines the name properties for dictionaries */
  constructor() {}
  /** AccommodationHistory */
  AccommodationHistory = new Array<EncounterAccommodationHistory>();
  /** APC */
  APC = new Array<EncounterAPC>();
  /** Complaints */
  Complaints = new Array<EncounterComplaints>();
  /** Consultants */
  Consultants = new Array<EncounterConsultants>();
  /** Cost Centers */
  CostCenters = new Array<EncounterCostCenters>();
  /** Diagnoses */
  Diagnoses = new Array<EncounterDiagnoses>();
  /** Diagnosis Principal - MIDIC(44 */
  DiagnosisPrincipal: DictTerm[];
  /** DiagnosticOrders */
  DiagnosticOrders = new Array<EncounterDiagnosticOrders>();
  /** DRG */
  DRG: DictTerm[];
  /** Encounter ID Numbers */
  EncounterIDNumbers = new Array<EncounterEncounterIDNumbers>();
  /** LocationHistory */
  LocationHistory = new Array<EncounterLocationHistory>();
  /** Procedures */
  Procedures = new Array<EncounterProcedures>();
  /** Providers */
  Providers = new Array<EncounterProviders>();
  /** TypeHistory */
  TypeHistory = new Array<EncounterTypeHistory>();
  /** Files */
  Files = new Array<FileDictTerm>();
  ExtScreen: UserFormForm;
  /** Set Encounter will populate the Encounter Object from an object in the database */
  setEncounter(en: Encounter) {
    this.AccommodationHistory = en.AccommodationHistory ?? [];
    this.APC = en.APC ?? [];
    this.Complaints = en.Complaints ?? [];
    this.Consultants = en.Consultants ?? [];
    this.CostCenters = en.CostCenters ?? [];
    this.Diagnoses = en.Diagnoses ?? [];
    this.DiagnosticOrders = en.DiagnosticOrders ?? [];
    this.EncounterIDNumbers = en.EncounterIDNumbers ?? [];
    this.LocationHistory = en.LocationHistory ?? [];
    this.Procedures = en.Procedures ?? [];
    this.Providers = en.Providers ?? [];
    this.TypeHistory = en.TypeHistory ?? [];
    this.Files = en.Files ?? [];
    this.ExtScreen = en.ExtScreen;
  }
}
