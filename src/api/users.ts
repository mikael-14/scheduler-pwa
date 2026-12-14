import axiosInstance from '../config/axios';

/**
 * pending: waiting for a decision · approved · rejected: refused while waiting ·
 * inactive: approved once, switched off since
 */
export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'inactive';

/** A role a person has at most one of (Voluntário Experiente, Voluntário Novo, Externo). */
export interface VolunteerType {
  id: number;
  name: string;
}

/** Someone's account, as the Users screen lists it (see UserApprovalController). */
export interface UserAccount {
  id: number;
  name: string;
  email: string;
  /** false: the address may not belong to whoever registered it */
  email_verified: boolean;
  avatar_url: string | null;
  status: AccountStatus;
  /** one at most, except for accounts from before the types were exclusive */
  volunteer_types: VolunteerType[];
  created_at: string;
}

/** The person's page. */
export interface UserAccountDetail extends UserAccount {
  approved_at: string | null;
  /** linked sign-in providers, e.g. ['google'] */
  providers: string[];
  /** their other roles, only for who may see the roles; never changed here */
  other_roles: string[];
  can: { approve: boolean; reject: boolean; change_type: boolean };
  /** the volunteer types the signed-in user may give */
  type_options: VolunteerType[];
}

export interface UserPage {
  data: UserAccount[];
  total: number;
  /** null on the last page */
  next_page: number | null;
  /** everyone waiting for a decision, whatever the filters */
  pending: number;
  volunteer_types: VolunteerType[];
}

export interface UserListOptions {
  search?: string;
  status?: AccountStatus | '';
  /** a volunteer type's id, or "none" */
  role?: string;
  page?: number;
  perPage?: number;
}

export const usersApi = {
  /** Who is waiting first, then everyone by name. */
  async list(options: UserListOptions = {}): Promise<UserPage> {
    const response = await axiosInstance.get('/users', {
      params: {
        search: options.search || undefined,
        status: options.status || undefined,
        role: options.role || undefined,
        page: options.page,
        per_page: options.perPage,
      },
    });
    return response.data;
  },

  async get(id: number | string): Promise<UserAccountDetail> {
    const response = await axiosInstance.get(`/users/${id}`);
    return response.data.data;
  },

  /** Approves with one volunteer type. 409 when somebody already decided. */
  async approve(id: number, roleId: number): Promise<UserAccountDetail> {
    const response = await axiosInstance.post(`/users/${id}/approve`, { role_id: roleId });
    return response.data.data;
  },

  /** Deactivates the account; the person is not told. 409 when somebody already decided. */
  async reject(id: number): Promise<UserAccountDetail> {
    const response = await axiosInstance.post(`/users/${id}/reject`);
    return response.data.data;
  },

  /** Replaces the volunteer type of someone approved; their other roles stay. */
  async changeType(id: number, roleId: number): Promise<UserAccountDetail> {
    const response = await axiosInstance.put(`/users/${id}/volunteer-type`, { role_id: roleId });
    return response.data.data;
  },
};
