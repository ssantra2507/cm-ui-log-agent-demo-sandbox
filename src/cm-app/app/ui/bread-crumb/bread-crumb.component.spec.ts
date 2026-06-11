import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { BreadCrumbComponent } from './bread-crumb.component';

describe('BreadCrumbComponent', () => {
  let component: BreadCrumbComponent;
  let fixture: ComponentFixture<BreadCrumbComponent>;

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
  };

  beforeEach(async () => {
    mockRouter.navigate.calls.reset();

    await TestBed.configureTestingModule({
      declarations: [BreadCrumbComponent],
      providers: [{ provide: Router, useValue: mockRouter }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(BreadCrumbComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have breadCrumbData as undefined by default', () => {
      expect(component.breadCrumbData).toBeUndefined();
    });
  });

  describe('@Input breadCrumbData', () => {
    it('should accept breadCrumbData input', () => {
      const mockData = [{ label: 'Home', url: '/home' }] as any;
      component.breadCrumbData = mockData;
      expect(component.breadCrumbData).toEqual(mockData);
    });
  });

  describe('onSelect', () => {
    it('should navigate when event.detail is not empty string', () => {
      component.onSelect({ detail: '/formdefinition/entry/ESD/0/0/16/0' });
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/formdefinition/entry/ESD/0/0/16/0']);
    });

    it('should not navigate when event.detail is empty string', () => {
      component.onSelect({ detail: '' });
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should navigate with undefined detail when event has no detail property', () => {
      component.onSelect({});
      expect(mockRouter.navigate).toHaveBeenCalledWith([undefined]);
    });

    it('should navigate with a simple route path', () => {
      component.onSelect({ detail: '/home' });
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });
  });
});
