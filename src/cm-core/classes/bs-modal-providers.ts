import { Provider } from '@angular/core';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';

/**
 * The providers that ngx-bootstrap <= 21's `ModalModule.forRoot()` returned.
 *
 * ngx-bootstrap 22 removed `forRoot()` and made `BsModalService` `providedIn: 'root'`, which would leave one
 * app-wide instance. Listing these in an NgModule's `providers` (wherever `ModalModule.forRoot()` used to be)
 * keeps the pre-22 behaviour: every lazy-loaded module that imports `CmCoreModule` gets its own
 * `BsModalService`, so `getModalsCount()`, `hide()` without an id, and `onShow`/`onHidden` subscriptions stay
 * scoped to that module (see `OpenComponent.closeModalsOnLogout`).
 */
export const BS_MODAL_PROVIDERS: Provider[] = [BsModalService, ComponentLoaderFactory, PositioningService];
