// This file is required by karma.conf.js and loads recursively all the .spec and framework files

import 'zone.js/dist/zone-testing';
import { getTestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';

/** require defines the requirement of the test */
declare const require: any;

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
// Then we find all the tests.
/** context defines the context of the test */
// const context = require.context('src', true, /\.spec\.ts$/);
const context = require.context('src', true, /save-option-tab.component\.spec\.ts$/);
// And load the modules.
context.keys().map(context);
