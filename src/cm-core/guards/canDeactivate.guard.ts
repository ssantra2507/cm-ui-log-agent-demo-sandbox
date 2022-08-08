import { Injectable } from '@angular/core';
import { CanDeactivate } from '@angular/router';
import { Observable } from 'rxjs';

/** Export interface for CanComponentDeactivate. Provides harness for execution method when guard fires */
export interface CanComponentDeactivate {
  /** canDeactivate - Abstract method in interface. Must be implemented by implementing component for proper canDeactivate functionality */
  canDeactivate: () => Observable<boolean> | boolean;
}

/** injectable for CanDeactivate Service */
@Injectable({
  providedIn: 'root',
})

/** CanDeactivateGuard ensures logic is run before a user is able to leave a certain page. This may be confirmation or simply storing data in session. */
export class CanDeactivateGuard implements CanDeactivate<CanComponentDeactivate> {
  /** canDeactivate runs when a user attempts to leave a page. If the component is configured
   *  to run the guard and its canDeactivate method returns true, allow navigation to continue.
   * @param component - The component to run the assessment and method on.
   * @return - Boolean indicating whether or not navigation can continue
   */
  canDeactivate(component: CanComponentDeactivate): Observable<boolean> | boolean {
    return component.canDeactivate ? component.canDeactivate() : true;
  }
}
