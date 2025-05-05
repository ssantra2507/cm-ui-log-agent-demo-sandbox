import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/** injectable declaration for loader service */
@Injectable({
  providedIn: 'root',
})

/** Export class for the loader service. This is used to intercept HTTP calls and display a spinner when loading */
export class LoaderService {
  /** isLoading - a behaviorsubject to track whether or not the application is loading */
  public isLoading = new BehaviorSubject(false);

  /** Empty constructor for loader service. */
  constructor() {}
}
