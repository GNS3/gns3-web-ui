/*
 * Software Name : GNS3 Web UI
 * Version: 3
 * SPDX-FileCopyrightText: Copyright (c) 2022 Orange Business Services
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * This software is distributed under the GPL-3.0 or any later version,
 * the text of which is available at https://www.gnu.org/licenses/gpl-3.0.txt
 * or see the "LICENSE" file for more details.
 *
 * Author: Sylvain MATHIEU, Elise LEBEAU
 */
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RoleService } from '@services/role.service';
import { Controller } from '@models/controller';
import { Role } from '@models/api/role';
import { ToasterService } from '@services/toaster.service';
import { Privilege } from '@models/api/Privilege';
import { PrivilegeService } from '@services/privilege.service';
import { BehaviorSubject, Observable, forkJoin } from 'rxjs';
import { IPrivilegesChange } from '@components/role-management/role-detail/privilege/IPrivilegesChange';
import { map } from 'rxjs/operators';
import { PrivilegeComponent } from '@components/role-management/role-detail/privilege/privilege.component';
import { PermissionService } from '@services/permission.service';
import { HasPrivilegeDirective } from '@directives/has-privilege.directive';

export interface RoleDetailDialogData {
  role: Role;
  controller: Controller;
}

@Component({
  selector: 'app-role-detail-dialog',
  templateUrl: './role-detail-dialog.component.html',
  styleUrl: './role-detail-dialog.component.scss',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatTooltipModule,
    PrivilegeComponent,
    HasPrivilegeDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleDetailDialogComponent implements OnInit {
  private roleService = inject(RoleService);
  private toastService = inject(ToasterService);
  private dialogRef = inject(MatDialogRef<RoleDetailDialogComponent>);
  private data = inject<RoleDetailDialogData>(MAT_DIALOG_DATA);
  private privilegeService = inject(PrivilegeService);
  private permissionService = inject(PermissionService);
  private fb = inject(FormBuilder);
  private cd = inject(ChangeDetectorRef);

  /** Role writes (PUT /access/roles/{id} and its privileges) = Role.Modify. */
  get canEditRole(): boolean {
    return this.permissionService.has('Role.Modify');
  }

  controller: Controller;
  $role: BehaviorSubject<Role> = new BehaviorSubject<Role>({
    role_id: '',
    description: '',
    updated_at: '',
    is_builtin: false,
    privileges: [],
    name: '',
    created_at: '',
  });
  editRoleForm: FormGroup;
  $ownedPrivilegesId: Observable<Privilege[]> = this.$role.pipe(map((role: Role) => role.privileges));

  privileges: Observable<Privilege[]>;
  private roleId: string;

  constructor() {
    this.$role.subscribe((role) => {
      this.editRoleForm = this.fb.group({
        rolename: [role.name],
        description: [role.description],
      });
    });
  }

  ngOnInit(): void {
    this.controller = this.data.controller;
    this.roleId = this.data.role.role_id;
    this.privileges = this.privilegeService.get(this.controller);
    this.roleService.getById(this.controller, this.roleId).subscribe({
      next: (role: Role) => this.$role.next(role),
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to load role';
        this.toastService.error(message);
        this.cd.markForCheck();
      },
    });
  }

  onClose(): void {
    this.dialogRef.close();
  }

  onUpdate(): void {
    const role = this.$role.value;
    role.name = this.editRoleForm.get('rolename')?.value;
    role.description = this.editRoleForm.get('description')?.value;
    this.roleService.update(this.controller, role).subscribe({
      next: () => {
        this.toastService.success(`Role ${role.name} was updated`);
        this.dialogRef.close(true);
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to update role';
        this.toastService.error(message);
        this.cd.markForCheck();
      },
    });
  }

  onPrivilegesUpdate(privileges: IPrivilegesChange): void {
    const tasks = [];
    for (const privilege of privileges.add) {
      tasks.push(this.roleService.setPrivileges(this.controller, this.roleId, privilege));
    }
    for (const privilege of privileges.delete) {
      tasks.push(this.roleService.removePrivileges(this.controller, this.roleId, privilege));
    }
    forkJoin(tasks).subscribe({
      next: () => {
        this.roleService.getById(this.controller, this.roleId).subscribe({
          next: (role: Role) => this.$role.next(role),
          error: (err) => {
            const message = err.error?.message || err.message || 'Failed to load role after privilege update';
            this.toastService.error(message);
            this.cd.markForCheck();
          },
        });
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to update privileges';
        this.toastService.error(message);
        this.cd.markForCheck();
      },
    });
  }
}
