import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { describe, it, expect, vi } from 'vitest';
import { NotificationService } from '@services/notification.service';
import { PermissionService } from '@services/permission.service';
import { ProjectService } from '@services/project.service';
import { ToasterService } from '@services/toaster.service';
import { DiscardedProjectsComponent } from './discarded-projects.component';

describe('DiscardedProjectsComponent', () => {
  it('bulk delete only includes the projects the superadmin created', () => {
    const projects = [
      { project_id: '1', name: 'mine', created_by: 'admin' },
      { project_id: '2', name: 'theirs', created_by: 'bob' },
    ];
    const dialog = { open: vi.fn().mockReturnValue({ afterClosed: () => of(false) }) };
    TestBed.configureTestingModule({
      imports: [DiscardedProjectsComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { data: { controller: { id: 1 } } } } },
        { provide: Router, useValue: {} },
        { provide: ProjectService, useValue: { list: () => of([...projects]) } },
        { provide: NotificationService, useValue: { projectNotificationEmitter: new Subject() } },
        { provide: ToasterService, useValue: {} },
        {
          provide: PermissionService,
          useValue: { isSuperadmin: signal(true), username: signal('admin'), privileges: signal(new Set<string>()) },
        },
        { provide: MatDialog, useValue: dialog },
      ],
    });
    const fixture = TestBed.createComponent(DiscardedProjectsComponent);
    fixture.detectChanges();

    fixture.componentInstance.deleteOwnedEntries();

    expect(dialog.open.mock.calls[0][1].data.details).toEqual(['mine']);
  });
});
