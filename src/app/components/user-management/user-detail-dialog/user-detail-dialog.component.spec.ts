import { formatDate } from '@angular/common';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserDetailDialogComponent, UserDetailDialogData } from './user-detail-dialog.component';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialog } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ReactiveFormsModule } from '@angular/forms';
import { UserService } from '@services/user.service';
import { ToasterService } from '@services/toaster.service';
import { AclService } from '@services/acl.service';
import { RoleService } from '@services/role.service';
import { ServerSettingsService } from '@services/server-settings.service';
import { User } from '@models/users/user';
import { Controller } from '@models/controller';
import { Group } from '@models/groups/group';
import { ACE } from '@models/api/ACE';
import { Endpoint } from '@models/api/endpoint';
import { Role } from '@models/api/role';
import { of, throwError } from 'rxjs';
import { ChangeDetectorRef } from '@angular/core';
import { PermissionService } from '@services/permission.service';

describe('UserDetailDialogComponent', () => {
  let component: UserDetailDialogComponent;
  let fixture: ComponentFixture<UserDetailDialogComponent>;
  let mockUserService: Partial<UserService>;
  let mockToasterService: Partial<ToasterService>;
  let mockAclService: Partial<AclService>;
  let mockRoleService: Partial<RoleService>;
  let mockServerSettingsService: any;
  let mockDialog: MatDialog;
  let mockDialogRef: MatDialogRef<UserDetailDialogComponent>;

  const mockUser: User = {
    user_id: 'user-123',
    username: 'testuser',
    email: 'test@example.com',
    full_name: 'Test User',
    is_active: true,
    is_superadmin: false,
    created_at: '2024-01-01',
    updated_at: '2024-01-02',
    last_login: '2026-12-24T13:54:11',
  };

  const mockController: Controller = {
    id: 1,
    name: 'Test Controller',
    host: 'localhost',
    port: 3080,
    protocol: 'http:',
    authToken: 'test-token',
    tokenExpired: false,
    location: 'local',
    path: '/',
    ubridge_path: '/usr/local/bin/ubridge',
    status: 'running',
    username: 'admin',
    password: 'password',
  };

  const mockGroups: Group[] = [
    { user_group_id: 'group-1', name: 'Admins', created_at: '', updated_at: '', is_builtin: false },
    { user_group_id: 'group-2', name: 'Users', created_at: '', updated_at: '', is_builtin: false },
  ];

  const mockRoles: Role[] = [
    {
      role_id: 'role-1',
      name: 'Admin',
      description: '',
      created_at: '',
      updated_at: '',
      is_builtin: false,
      privileges: [],
    },
    {
      role_id: 'role-2',
      name: 'Viewer',
      description: '',
      created_at: '',
      updated_at: '',
      is_builtin: false,
      privileges: [],
    },
  ];

  const mockEndpoints: Endpoint[] = [{ endpoint: '/api/test', name: 'Test API', endpoint_type: 'project' as any }];

  const mockAces: ACE[] = [
    {
      ace_id: 'ace-1',
      ace_type: 'user' as any,
      user_id: 'user-123',
      role_id: 'role-1',
      path: '/api/test',
      propagate: true,
      allowed: true,
      created_at: '',
      updated_at: '',
    },
  ];

  beforeEach(async () => {
    vi.clearAllMocks();

    mockUserService = {
      list: vi.fn().mockReturnValue(of([mockUser])),
      getGroupsByUserId: vi.fn().mockReturnValue(of(mockGroups)),
      update: vi.fn().mockReturnValue(of(mockUser)),
    };

    mockToasterService = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };

    mockAclService = {
      getEndpoints: vi.fn().mockReturnValue(of(mockEndpoints)),
      list: vi.fn().mockReturnValue(of(mockAces)),
    };

    mockRoleService = {
      get: vi.fn().mockReturnValue(of(mockRoles)),
    };

    mockDialogRef = {
      close: vi.fn(),
      afterClosed: vi.fn().mockReturnValue(of(null)),
    } as any;

    mockDialog = {
      open: vi.fn().mockReturnValue(mockDialogRef),
    } as any;

    mockServerSettingsService = {
      getServerSettings: vi.fn().mockReturnValue(of({ LDAP: { enabled: true } })),
    };

    const dialogData: UserDetailDialogData = {
      user: mockUser,
      controller: mockController,
    };

    await TestBed.configureTestingModule({
      imports: [
        UserDetailDialogComponent,
        MatTableModule,
        MatButtonModule,
        MatFormFieldModule,
        MatInputModule,
        MatCheckboxModule,
        ReactiveFormsModule,
      ],
      providers: [
        {
          provide: PermissionService,
          useValue: {
            has: () => true,
            hasAny: () => true,
            privileges: () => new Set<string>(['User.Audit', 'User.Modify']),
            loaded: () => true,
          },
        },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: MatDialog, useValue: mockDialog },
        { provide: UserService, useValue: mockUserService },
        { provide: ToasterService, useValue: mockToasterService },
        { provide: AclService, useValue: mockAclService },
        { provide: RoleService, useValue: mockRoleService },
        { provide: ServerSettingsService, useValue: mockServerSettingsService },
        { provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDetailDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges(); // Trigger ngOnInit
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show dates in local time', () => {
    expect(fixture.nativeElement.textContent).toContain(
      formatDate(Date.UTC(2026, 11, 24, 13, 54, 11), 'medium', 'en-US')
    );
  });

  describe('ngOnInit', () => {
    it('should call initForm, loadGroupsData, and loadAceData', () => {
      const initFormSpy = vi.spyOn(component, 'initForm');
      const loadGroupsDataSpy = vi.spyOn(component, 'loadGroupsData');
      const loadAceDataSpy = vi.spyOn(component, 'loadAceData');

      component.ngOnInit();

      expect(initFormSpy).toHaveBeenCalled();
      expect(loadGroupsDataSpy).toHaveBeenCalled();
      expect(loadAceDataSpy).toHaveBeenCalled();
    });
  });

  describe('initForm', () => {
    it('should create form with username field', () => {
      component.ngOnInit();
      expect(component.editUserForm.get('username')).toBeTruthy();
    });

    it('should create form with email field', () => {
      component.ngOnInit();
      expect(component.editUserForm.get('email')).toBeTruthy();
    });

    it('should not require an email', () => {
      component.user = { ...mockUser, email: undefined };
      component.ngOnInit();

      expect(component.editUserForm.get('email')?.hasError('required')).toBe(false);
    });

    it('should accept an existing username with a dot but check a changed one', () => {
      component.user = { ...mockUser, username: 'john.doe' };
      component.ngOnInit();
      const username = component.editUserForm.get('username');

      expect(username?.hasError('pattern')).toBe(false);
      username?.setValue('jane.doe');
      expect(username?.hasError('pattern')).toBe(true);
    });

    it('should create form with full_name field', () => {
      component.ngOnInit();
      expect(component.editUserForm.get('full_name')).toBeTruthy();
    });

    it('should create form with is_active field', () => {
      component.ngOnInit();
      expect(component.editUserForm.get('is_active')).toBeTruthy();
    });

    it('should populate form with user data', () => {
      component.ngOnInit();
      expect(component.editUserForm.get('username')?.value).toBe(mockUser.username);
      expect(component.editUserForm.get('email')?.value).toBe(mockUser.email);
      expect(component.editUserForm.get('full_name')?.value).toBe(mockUser.full_name);
      expect(component.editUserForm.get('is_active')?.value).toBe(mockUser.is_active);
    });
  });

  describe('form getter', () => {
    it('should return form controls', () => {
      component.ngOnInit();
      const form = component.form;
      expect(form.username).toBeDefined();
      expect(form.email).toBeDefined();
      expect(form.full_name).toBeDefined();
      expect(form.is_active).toBeDefined();
    });
  });

  describe('quota fields', () => {
    const prepareValidForm = () => {
      component.ngOnInit();
      component.editUserForm.get('username')?.clearAsyncValidators();
      component.editUserForm.get('email')?.clearAsyncValidators();
      component.editUserForm.get('username')?.updateValueAndValidity();
      component.editUserForm.get('email')?.updateValueAndValidity();
    };

    const lastUpdatePayload = () => (mockUserService.update as ReturnType<typeof vi.fn>).mock.calls[0][1];

    it('should seed inherit mode when the user has no quota override', () => {
      component.user = { ...mockUser, max_nodes: null, max_running_nodes: undefined };
      component.initForm();
      expect(component.editUserForm.get('max_nodes_mode')?.value).toBe('inherit');
      expect(component.editUserForm.get('max_running_nodes_mode')?.value).toBe('inherit');
      expect(component.editUserForm.get('max_nodes_value')?.value).toBeNull();
    });

    it('should seed unlimited mode when the quota is -1', () => {
      component.user = { ...mockUser, max_nodes: -1 };
      component.initForm();
      expect(component.editUserForm.get('max_nodes_mode')?.value).toBe('unlimited');
      expect(component.editUserForm.get('max_nodes_value')?.value).toBeNull();
    });

    it('should seed custom mode with the stored limit', () => {
      component.user = { ...mockUser, max_nodes: 50 };
      component.initForm();
      expect(component.editUserForm.get('max_nodes_mode')?.value).toBe('custom');
      expect(component.editUserForm.get('max_nodes_value')?.value).toBe(50);
    });

    it('should not leak the helper controls into getUpdatedValues', () => {
      prepareValidForm();
      component.editUserForm.get('max_nodes_mode')?.setValue('unlimited');
      component.editUserForm.get('max_nodes_mode')?.markAsDirty();

      const result = component.getUpdatedValues();
      expect(Object.keys(result)).not.toContain('max_nodes_mode');
      expect(Object.keys(result)).not.toContain('max_nodes_value');
    });

    it('should omit untouched quotas from the update payload', async () => {
      component.user = { ...mockUser, max_nodes: 50 };
      prepareValidForm();

      component.onSaveChanges();
      await vi.runAllTimersAsync();

      expect(lastUpdatePayload()).not.toHaveProperty('max_nodes');
      expect(lastUpdatePayload()).not.toHaveProperty('max_running_nodes');
    });

    it('should serialize inherit as null and unlimited as -1', async () => {
      component.user = { ...mockUser, max_nodes: 50 };
      prepareValidForm();
      component.editUserForm.get('max_nodes_mode')?.setValue('inherit');
      component.editUserForm.get('max_nodes_mode')?.markAsDirty();
      component.editUserForm.get('max_running_nodes_mode')?.setValue('unlimited');
      component.editUserForm.get('max_running_nodes_mode')?.markAsDirty();

      component.onSaveChanges();
      await vi.runAllTimersAsync();

      expect(lastUpdatePayload().max_nodes).toBeNull();
      expect(lastUpdatePayload().max_running_nodes).toBe(-1);
    });

    it('should serialize custom mode as the typed limit', async () => {
      prepareValidForm();
      component.editUserForm.get('max_nodes_mode')?.setValue('custom');
      component.editUserForm.get('max_nodes_value')?.setValue(25);
      component.editUserForm.get('max_nodes_value')?.markAsDirty();

      component.onSaveChanges();
      await vi.runAllTimersAsync();

      expect(lastUpdatePayload().max_nodes).toBe(25);
    });

    it('should require a limit only while custom mode is selected', () => {
      component.user = { ...mockUser, max_nodes: 50 };
      prepareValidForm();

      component.editUserForm.get('max_nodes_value')?.setValue(null);
      expect(component.editUserForm.get('max_nodes_value')?.invalid).toBe(true);

      component.editUserForm.get('max_nodes_mode')?.setValue('unlimited');
      expect(component.editUserForm.get('max_nodes_value')?.valid).toBe(true);
    });
  });

  describe('loadGroupsData', () => {
    it('should load groups from service', () => {
      component.ngOnInit();
      expect(mockUserService.getGroupsByUserId).toHaveBeenCalledWith(mockController, mockUser.user_id);
    });

    it('should set groups and groupsLoaded on success', () => {
      component.ngOnInit();
      expect(component.groups).toEqual(mockGroups);
      expect(component.groupsLoaded).toBe(true);
    });

    describe('error case', () => {
      beforeEach(() => {
        vi.clearAllMocks();
      });

      it('should show error toaster when getGroupsByUserId fails with error.error.message', async () => {
        (mockUserService.getGroupsByUserId as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Groups failed' } })),
        );

        component.loadGroupsData();
        await vi.runAllTimersAsync();

        expect(mockToasterService.error).toHaveBeenCalledWith('Groups failed');
      });

      it('should use fallback message when error has no message', async () => {
        (mockUserService.getGroupsByUserId as ReturnType<typeof vi.fn>).mockReturnValue(throwError(() => ({})));

        component.loadGroupsData();
        await vi.runAllTimersAsync();

        expect(mockToasterService.error).toHaveBeenCalledWith('Failed to load groups');
      });

      it('should set groupsLoaded to true on error', async () => {
        (mockUserService.getGroupsByUserId as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Failed' } })),
        );

        component.loadGroupsData();
        await vi.runAllTimersAsync();
        expect(component.groupsLoaded).toBe(true);
      });

      it('should call markForCheck when getGroupsByUserId fails', async () => {
        (mockUserService.getGroupsByUserId as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Failed' } })),
        );

        const cdrSpy = vi.spyOn(component['cd'], 'markForCheck');
        component.loadGroupsData();
        await vi.runAllTimersAsync();

        expect(cdrSpy).toHaveBeenCalled();
      });
    });
  });

  describe('loadAceData', () => {
    it('should load roles and endpoints', () => {
      component.ngOnInit();
      expect(mockRoleService.get).toHaveBeenCalledWith(mockController);
      expect(mockAclService.getEndpoints).toHaveBeenCalledWith(mockController);
    });

    it('should filter ACEs for current user', () => {
      component.ngOnInit();
      expect(component.aces).toHaveLength(1);
      expect(component.aces[0].user_id).toBe(mockUser.user_id);
    });

    it('should set acesLoaded to true on success', () => {
      component.ngOnInit();
      expect(component.acesLoaded).toBe(true);
    });

    it('should map ACEs with endpoint_name and role_name', () => {
      component.ngOnInit();
      expect(component.aceDatasource.data[0].endpoint_name).toBe('Test API');
      expect(component.aceDatasource.data[0].role_name).toBe('Admin');
    });

    describe('error case', () => {
      beforeEach(() => {
        vi.clearAllMocks();
      });

      it('should show error toaster when forkJoin fails with error.error.message', async () => {
        (mockRoleService.get as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Load failed' } })),
        );

        component.loadAceData();
        await vi.runAllTimersAsync();

        expect(mockToasterService.error).toHaveBeenCalledWith('Load failed');
      });

      it('should use fallback message when error has no message', async () => {
        (mockRoleService.get as ReturnType<typeof vi.fn>).mockReturnValue(throwError(() => ({})));

        component.loadAceData();
        await vi.runAllTimersAsync();

        expect(mockToasterService.error).toHaveBeenCalledWith('Failed to load access control entries');
      });

      it('should set acesLoaded to true on error', async () => {
        (mockRoleService.get as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Failed' } })),
        );

        component.loadAceData();
        await vi.runAllTimersAsync();
        expect(component.acesLoaded).toBe(true);
      });

      it('should call markForCheck when load fails', async () => {
        (mockRoleService.get as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Failed' } })),
        );

        const cdrSpy = vi.spyOn(component['cd'], 'markForCheck');
        component.loadAceData();
        await vi.runAllTimersAsync();

        expect(cdrSpy).toHaveBeenCalled();
      });
    });
  });

  describe('getUpdatedValues', () => {
    it('should return empty object when no values changed', () => {
      component.ngOnInit();
      const result = component.getUpdatedValues();
      expect(result).toEqual({});
    });

    it('should return only dirty values that differ from original', () => {
      component.ngOnInit();
      component.editUserForm.get('full_name')?.setValue('New Name');
      component.editUserForm.get('full_name')?.markAsDirty();

      const result = component.getUpdatedValues();
      expect(result).toEqual({ full_name: 'New Name' });
    });
  });

  describe('onSaveChanges', () => {
    beforeEach(() => {
      // Initialize form manually without ngOnInit to avoid async operations
      component.initForm();
      // Populate form with required user data to make it valid
      component.editUserForm.patchValue({
        username: mockUser.username,
        email: mockUser.email,
        full_name: mockUser.full_name,
        is_active: mockUser.is_active,
      });
      fixture.detectChanges();
      // Clear async validators to avoid timing issues in tests
      component.editUserForm.get('username')?.clearAsyncValidators();
      component.editUserForm.get('email')?.clearAsyncValidators();
      component.editUserForm.updateValueAndValidity();
      component.editUserForm.get('username')?.updateValueAndValidity();
      component.editUserForm.get('email')?.updateValueAndValidity();
    });

    it('should not call update if form is invalid', () => {
      component.editUserForm.get('username')?.setValue(''); // Invalid: required
      component.editUserForm.get('username')?.markAsDirty();
      component.onSaveChanges();
      expect(mockUserService.update).not.toHaveBeenCalled();
    });

    it('should show success toast and close dialog on successful update', async () => {
      component.editUserForm.get('full_name')?.setValue('Updated Name');
      component.editUserForm.get('full_name')?.markAsDirty();

      component.onSaveChanges();
      await vi.runAllTimersAsync();

      expect(mockToasterService.success).toHaveBeenCalledWith(`User ${mockUser.username} updated`);
      expect(mockDialogRef.close).toHaveBeenCalledWith(mockUser);
    });

    describe('error handling', () => {
      beforeEach(() => {
        vi.clearAllMocks();
      });

      it('should show error toaster when update fails with error.error.message', async () => {
        (mockUserService.update as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Update failed' } })),
        );
        component.editUserForm.get('full_name')?.setValue('Updated Name');
        component.editUserForm.get('full_name')?.markAsDirty();

        component.onSaveChanges();
        await vi.runAllTimersAsync();

        expect(mockToasterService.error).toHaveBeenCalledWith('Update failed');
      });

      it('should use fallback message when error has no message', async () => {
        (mockUserService.update as ReturnType<typeof vi.fn>).mockReturnValue(throwError(() => ({})));
        component.editUserForm.get('full_name')?.setValue('Updated Name');
        component.editUserForm.get('full_name')?.markAsDirty();

        component.onSaveChanges();
        await vi.runAllTimersAsync();

        expect(mockToasterService.error).toHaveBeenCalledWith('Failed to update user');
      });

      it('should call markForCheck when update fails', async () => {
        (mockUserService.update as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Update failed' } })),
        );
        component.editUserForm.get('full_name')?.setValue('Updated Name');
        component.editUserForm.get('full_name')?.markAsDirty();

        const cdrSpy = vi.spyOn(component['cd'], 'markForCheck');
        component.onSaveChanges();
        await vi.runAllTimersAsync();

        expect(cdrSpy).toHaveBeenCalled();
      });

      it('should not close dialog when update fails', async () => {
        (mockUserService.update as ReturnType<typeof vi.fn>).mockReturnValue(
          throwError(() => ({ error: { message: 'Update failed' } })),
        );
        component.editUserForm.get('full_name')?.setValue('Updated Name');
        component.editUserForm.get('full_name')?.markAsDirty();

        component.onSaveChanges();
        await vi.runAllTimersAsync();

        expect(mockDialogRef.close).not.toHaveBeenCalled();
      });
    });

    // Note: Testing onSaveChanges with valid form requires complex async validator mocking
    // Form validity is tested separately - see form validation tests
  });

  describe('onChangePassword', () => {
    it('should open change password dialog when auth_source is local', () => {
      const dialogSpy = vi.spyOn(component['dialog'], 'open').mockReturnValue({} as any);
      component.user = { ...mockUser, auth_source: 'local' };
      component.onChangePassword();
      expect(dialogSpy).toHaveBeenCalled();
    });

    it('should not open change password dialog when auth_source is ldap and ldap is enabled', () => {
      const dialogSpy = vi.spyOn(component['dialog'], 'open').mockReturnValue({} as any);
      component.user = { ...mockUser, auth_source: 'ldap' };
      component.ldapEnabled.set(true);
      component.onChangePassword();
      expect(dialogSpy).not.toHaveBeenCalled();
      expect(mockToasterService.info).toHaveBeenCalledWith(
        "Password is managed by your organization's directory (LDAP/Active Directory)",
      );
    });

    it('should open change password dialog when auth_source is ldap but ldap is disabled', () => {
      const dialogSpy = vi.spyOn(component['dialog'], 'open').mockReturnValue({} as any);
      component.user = { ...mockUser, auth_source: 'ldap' };
      component.ldapEnabled.set(false);
      component.onChangePassword();
      expect(dialogSpy).toHaveBeenCalled();
    });
  });

  describe('onCancel', () => {
    it('should close dialog without data', () => {
      component.initForm();
      fixture.detectChanges();
      component.onCancel();
      expect(mockDialogRef.close).toHaveBeenCalledWith();
    });
  });

  describe('UserDetailDialogData interface', () => {
    it('should accept valid user and controller data', () => {
      const data: UserDetailDialogData = {
        user: mockUser,
        controller: mockController,
      };
      expect(data.user).toEqual(mockUser);
      expect(data.controller).toEqual(mockController);
    });
  });
});
