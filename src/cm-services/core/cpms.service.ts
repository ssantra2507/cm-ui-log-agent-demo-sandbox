import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CPMSMapper, CPMSService } from 'projects/cm-midas-api';

/**
 * Wrapper for the CPMS Dictionary Mapping (Comparative Database Dictionary, function code CDBM)
 * endpoints. The whole mapping table is a facility-wide singleton loaded/saved by SessionID only —
 * there is no patient/encounter/episode context and no record OID.
 *
 * The generated `CPMSService` client (`projects/cm-midas-api`) is never hand-edited — regenerate it
 * with `cd projects/cm-midas-api && ./build.bat`.
 */
@Injectable({ providedIn: 'root' })
export class CpmsService {
  private readonly api = inject(CPMSService);

  /** Loads the whole facility mapping graph plus lock state (LockID / LockMessage). */
  getMapping(): Observable<CPMSMapper> {
    return this.api.getCPMSMapping();
  }

  /**
   * Persists the WHOLE graph back. Every group, standard term and untouched MappedTerms collection
   * must be echoed unchanged (never rebuilt from view state) — see the legacy round-trip contract.
   * Returns the setter's Integer result so the caller can detect a save failure; legacy discards it.
   */
  setMapping(graph: CPMSMapper): Observable<number> {
    return this.api.setCPMSMapping(graph);
  }
}
