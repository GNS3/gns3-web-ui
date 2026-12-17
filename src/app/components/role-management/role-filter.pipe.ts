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
import { Pipe, PipeTransform } from '@angular/core';
import { Role } from '@models/api/role';
import { MatTableDataSource } from '@angular/material/table';

@Pipe({
  standalone: true,
  name: 'roleFilter',
})
export class RoleFilterPipe implements PipeTransform {
  transform(roles: MatTableDataSource<Role>, searchText: string): MatTableDataSource<Role> {
    // match the role name only; the default predicate also searches timestamps and IDs
    roles.filterPredicate = (role, filter) => role.name.toLowerCase().includes(filter);
    roles.filter = (searchText || '').trim().toLowerCase();
    return roles;
  }
}
