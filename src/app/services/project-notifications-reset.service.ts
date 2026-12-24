import { Injectable, inject } from '@angular/core';
import { PRIMARY_OUTLET, NavigationEnd, Router, UrlSegmentGroup, UrlTree } from '@angular/router';
import { NotificationCenterService } from '@services/notification-center.service';

/**
 * Clears the notification history when a different project is opened.
 *
 * The notification panel keeps a persistent history (localStorage) that
 * would otherwise carry notifications from the previously opened project
 * over to the next one (issue #2140). Whenever a navigation lands on a
 * project map route (`controller/:controller_id/project/:project_id`)
 * for a project other than the last one entered, the history is cleared
 * so the panel starts fresh for that project.
 *
 * Only successful navigations are considered: a cancelled or failed
 * navigation (for example blocked by the console guard) must leave both
 * the history and the last-entered project untouched. Navigating between
 * the project map and its sub-routes (node console, node files) stays
 * within the same project context and does not reset either. The clear
 * runs on NavigationEnd, before any HTTP request started by the project
 * page can report into the panel, so notifications of the new project
 * are kept.
 */
@Injectable({
  providedIn: 'root',
})
export class ProjectNotificationsResetService {
  private readonly router = inject(Router);
  private readonly notificationCenter = inject(NotificationCenterService);

  /** Project id of the last project map successfully entered. */
  private lastOpenedProjectId: string | undefined;

  constructor() {
    this.router.events.subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const projectId = this.extractMapProjectId(event.urlAfterRedirects);
      if (projectId === undefined) return;
      if (projectId !== this.lastOpenedProjectId) {
        this.notificationCenter.clear();
      }
      this.lastOpenedProjectId = projectId;
    });
  }

  /**
   * Returns the project id when `url` is a project map route (the path
   * ends right after the project id), or undefined for every other route,
   * including the project sub-routes (node console, node files).
   */
  private extractMapProjectId(url: string): string | undefined {
    const segments = this.getUrlSegments(this.router.parseUrl(url));
    const projectIndex = segments.lastIndexOf('project');
    // `project/<id>` must be the tail of the path: the project map route
    // itself, not its node console/files sub-routes.
    if (projectIndex === -1 || projectIndex + 2 !== segments.length) return undefined;
    return segments[projectIndex + 1];
  }

  private getUrlSegments(tree: UrlTree): string[] {
    const segments: string[] = [];
    let group: UrlSegmentGroup | undefined = tree.root.children[PRIMARY_OUTLET];
    while (group) {
      segments.push(...group.segments.map((segment) => segment.path));
      group = group.children[PRIMARY_OUTLET];
    }
    return segments;
  }
}
