import { Injectable } from '@angular/core';
import { CanDeactivate } from '@angular/router';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { WorklistComponent } from 'src/app/cm-worklist/containers/worklist/worklist.component';

/** worklist specific guard for unsaved changes */
@Injectable({
  providedIn: 'root',
})
export class PendingChangesGuard implements CanDeactivate<WorklistComponent> {
  /** calls after every navigation end on worklist component */
  canDeactivate(component: WorklistComponent): boolean | Observable<boolean> {
    // Just allow the user to continue if the form wasn't fully loaded
    if (!component) {
      return true;
    }

    // If no changes were made, allow the user to continue.
    if (!component.isDirty) {
      return true;
    } else {
      // isDirty flag set, execute save logic.
      // Mirrors variable setup in loadWorklist
      const reviewerOID = component?.selectedReviewer?.OID;
      const assignedToOID = component.selectedAssignedTo?.OID || reviewerOID;
      const locationOID = component?.selectedLocation?.OID;

      return component.worklistService
        .saveWorklistBatch(reviewerOID, assignedToOID, component.reviewDate, locationOID, component.getBatchPayload())
        .pipe(
          map(
            (successful) => {
              if (successful) {
                component.isDirty = false;
                component.saveToast(true);
                return true;
              }
            },
            (err) => {
              component.saveToast(false);
              console.log(err);
              return false;
            }
          )
        );
    }
  }
}
