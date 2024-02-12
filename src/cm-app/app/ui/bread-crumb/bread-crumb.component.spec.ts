import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BreadCrumbComponent } from './bread-crumb.component';
import { Router } from '@angular/router';

xdescribe('BreadCrumbComponent', () => {
  let component: BreadCrumbComponent;
  let fixture: ComponentFixture<BreadCrumbComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [BreadCrumbComponent],
    }).compileComponents();
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(BreadCrumbComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('formdefinition navigation test', () => {
    const spy = spyOn(router, 'navigate');
    const mockNavigationData = {
      isTrusted: false,
      bubbles: true,
      cancelBubble: false,
      cancelable: true,
      composed: true,
      currentTarget: null,
      defaultPrevented: false,
      detail: '/formdefinition/entry/ESD/0/0/16/0',
      eventPhase: 0,
      returnValue: true,
      srcElement: 'sympl-breadcrumb.hydrated',
      target: 'sympl-breadcrumb.hydrated',
      timeStamp: 230121.20000000112,
      type: 'selectedLink',
    };
    component['onSelect'](mockNavigationData);
    expect(spy.calls.first().args[0]).toContain('/formdefinition/entry/ESD/0/0/16/0');
  });
});
