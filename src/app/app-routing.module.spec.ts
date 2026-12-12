import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { Route, Router, RoutesRecognized } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';

import { AppRoutingModule } from './app-routing.module';
import { LoginGuard } from './guards/login-guard';
import { PrivilegeGuard } from './guards/privilege-guard';

/** Depth-first lookup of a route by path in the router's normalized config. */
function findRoute(routes: Route[], path: string): Route | undefined {
  for (const route of routes) {
    if (route.path === path) return route;
    const child = route.children ? findRoute(route.children, path) : undefined;
    if (child) return child;
  }
  return undefined;
}

describe('AppRoutingModule (route guards)', () => {
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppRoutingModule],
      providers: [
        { provide: LoginGuard, useValue: { canActivate: () => false } },
        { provide: PrivilegeGuard, useValue: { canActivate: () => true } },
      ],
    });
    router = TestBed.inject(Router);
  });

  function canActivatePaths(path: string): unknown[] {
    return (findRoute(router.config, path)?.canActivate ?? []) as unknown[];
  }

  it('runs LoginGuard before PrivilegeGuard on the image manager page', () => {
    const guards = canActivatePaths('controller/:controller_id/image-manager');

    expect(guards).toContain(LoginGuard);
    expect(guards).toContain(PrivilegeGuard);
    expect(guards.indexOf(LoginGuard)).toBeLessThan(guards.indexOf(PrivilegeGuard));
  });

  it.each(['acl', 'ACL'])('recognizes the ACL page from /management/%s', async (path) => {
    const recognized = firstValueFrom(router.events.pipe(filter((event) => event instanceof RoutesRecognized)));
    await router.navigateByUrl(`/controller/1/management/${path}`);

    const { state, urlAfterRedirects } = await recognized;
    expect(urlAfterRedirects).toBe('/controller/1/management/acl');
    expect(state.root.firstChild?.firstChild?.firstChild?.routeConfig).toMatchObject({
      path: 'acl',
      canActivate: [PrivilegeGuard],
      data: { privileges: ['ACE.Audit'] },
    });
  });
});
