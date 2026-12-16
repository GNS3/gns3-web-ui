import { MatTableDataSource } from '@angular/material/table';
import { describe, expect, it } from 'vitest';

import { Role } from '@models/api/role';
import { RoleFilterPipe } from './role-filter.pipe';

describe('RoleFilterPipe', () => {
  it('matches the role name only, not the timestamps', () => {
    const role = { name: 'Operator', created_at: '2024-05-01T10:00:00', role_id: 'r-1' } as Role;
    const dataSource = new MatTableDataSource<Role>([role]);
    const pipe = new RoleFilterPipe();

    expect(pipe.transform(dataSource, '2024').filteredData).toEqual([]);
    expect(pipe.transform(dataSource, 'operat').filteredData.length).toBe(1);
  });
});
