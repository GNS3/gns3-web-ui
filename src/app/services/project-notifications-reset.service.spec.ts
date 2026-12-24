import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationCenterService } from './notification-center.service';
import { ProjectNotificationsResetService } from './project-notifications-reset.service';

@Component({ template: '' })
class StubPageComponent {}

@Component({ template: '' })
class StubDirectLinkComponent {}

// Mirrors the AppRoutingModule order: the direct-link route must be listed
// before the controller_id-based routes or it is never matched.
let allowLeavingProject = true;

const testRoutes: Routes = [
  {
    path: 'controller/:controller_ip/:controller_port/project/:project_id',
    component: StubDirectLinkComponent,
  },
  {
    path: 'controller/:controller_id/project/:project_id',
    component: StubPageComponent,
    canDeactivate: [() => allowLeavingProject],
  },
  {
    path: 'controller/:controller_id/project/:project_id/nodes/:node_id/files',
    component: StubPageComponent,
  },
  {
    path: 'controller/:controller_id/projects',
    component: StubPageComponent,
  },
  {
    path: 'legacy/:controller_id/:project_id',
    redirectTo: 'controller/:controller_id/project/:project_id',
  },
];

describe('ProjectNotificationsResetService', () => {
  let router: Router;
  let notificationCenter: NotificationCenterService;

  const openProject = async (projectId: string): Promise<void> => {
    await router.navigateByUrl(`/controller/1/project/${projectId}`);
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    allowLeavingProject = true;

    TestBed.configureTestingModule({
      providers: [provideRouter(testRoutes)],
    });

    router = TestBed.inject(Router);
    notificationCenter = TestBed.inject(NotificationCenterService);
    // Constructs the service under test: it subscribes to router events
    // in its constructor and needs to be alive before the first navigation.
    TestBed.inject(ProjectNotificationsResetService);
  });

  it('clears the history when a different project is opened', async () => {
    await openProject('aaaa');
    notificationCenter.add('success', 'From project A');
    expect(notificationCenter.notifications()).toHaveLength(1);

    await openProject('bbbb');

    expect(notificationCenter.notifications()).toHaveLength(0);
  });

  it('clears the history when entering the first project', async () => {
    await router.navigateByUrl('/controller/1/projects');
    notificationCenter.add('error', 'From the projects list');
    expect(notificationCenter.notifications()).toHaveLength(1);

    await openProject('aaaa');

    expect(notificationCenter.notifications()).toHaveLength(0);
  });

  it('keeps the history while navigating inside the same project', async () => {
    await openProject('aaaa');
    notificationCenter.add('info', 'From project A');

    await router.navigateByUrl('/controller/1/project/aaaa/nodes/n1/files');
    expect(notificationCenter.notifications()).toHaveLength(1);

    await openProject('aaaa');
    expect(notificationCenter.notifications()).toHaveLength(1);
  });

  it('keeps the history when the same project is re-entered after the projects list', async () => {
    await openProject('aaaa');
    notificationCenter.add('info', 'From project A');

    await router.navigateByUrl('/controller/1/projects');
    expect(notificationCenter.notifications()).toHaveLength(1);

    await openProject('aaaa');
    expect(notificationCenter.notifications()).toHaveLength(1);
  });

  it('clears the history when landing on the direct-link project route', async () => {
    await router.navigateByUrl('/controller/1/projects');
    notificationCenter.add('error', 'Before the direct link');
    expect(notificationCenter.notifications()).toHaveLength(1);

    await router.navigateByUrl('/controller/10.1.2.3/3080/project/cccc');

    expect(notificationCenter.notifications()).toHaveLength(0);
  });

  it('recognizes the project route behind a redirect', async () => {
    await router.navigateByUrl('/controller/1/projects');
    notificationCenter.add('error', 'Before the redirect');
    expect(notificationCenter.notifications()).toHaveLength(1);

    await router.navigateByUrl('/legacy/1/dddd');

    expect(router.url).toBe('/controller/1/project/dddd');
    expect(notificationCenter.notifications()).toHaveLength(0);
  });

  it('keeps the history when a navigation is cancelled and clears on the next project switch', async () => {
    await openProject('aaaa');
    notificationCenter.add('error', 'From project A');

    allowLeavingProject = false;
    const navigated = await router.navigateByUrl('/controller/1/projects');
    expect(navigated).toBe(false);
    expect(notificationCenter.notifications()).toHaveLength(1);

    allowLeavingProject = true;
    await openProject('bbbb');
    expect(notificationCenter.notifications()).toHaveLength(0);
  });
});
