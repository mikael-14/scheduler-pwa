import axiosInstance from '../config/axios';

/** A schedule type as the management screens use it (see ScheduleTypeTransformer). */
export interface ScheduleType {
  id: number;
  name: string;
  color: string | null;
  description: string | null;
  /** active: offered when booking */
  status: boolean;
  /** set in the database only: shown, never edited here */
  primary: boolean;
  /** needs an end time */
  range: boolean;
  /** may be booked for the whole day (no hours) */
  all_day: boolean;
  /** its schedules on one day share a day board (messages, pins and reports) */
  shared_day_messages?: boolean;
  /** date window, ISO */
  start: string | null;
  end: string | null;
  /** its end date or, with slots, its last slot has passed: hidden from the list unless asked for */
  ended: boolean;
  /** daily hours, "HH:mm" */
  min_time: string | null;
  max_time: string | null;
  /** active schedules of the type (a type with any can't be deleted) */
  schedules_count: number;
  /** shifts: schedules of the type are booked on one of its slots */
  uses_slots: boolean;
  /** only with a single type (get, create, update), not with the list */
  slots?: ScheduleTypeSlot[];
  /** who created it: always one of its managers unless an administrator removed them */
  created_by: number | null;
  /** who manages it (approves, edits and is told about its schedules), the creator first */
  managers: ScheduleTypeManager[];
  /** the signed-in user manages it (or every type) */
  managed: boolean;
  can: { update: boolean; delete: boolean; manage_managers: boolean };
}

/** A manager of a type. */
export interface ScheduleTypeManager {
  id: number;
  name: string;
  avatar_url: string | null;
  is_creator: boolean;
  /** false: on the list but without a permission to approve, so they neither decide nor are told */
  decides: boolean;
  /** the signed-in user may take them off the list (the creator: administrators only) */
  can_remove: boolean;
}

/** Someone who can be made a manager (approves schedules and creates types). */
export interface ManagerCandidate {
  id: number;
  name: string;
  avatar_url: string | null;
  /** already a manager of the type */
  manager: boolean;
}

/** A slot of a type as it is defined: a day and two times in server time ("HH:mm", "00:00" = midnight). */
export interface ScheduleTypeSlot {
  id: number;
  day: string;
  from: string;
  to: string;
  start: string;
  end: string;
  /** null = no limit */
  capacity: number | null;
  comment: string | null;
  people: number;
  /** a schedule is on it: its times are fixed and it can't be removed */
  taken: boolean;
}

/** A slot as sent: without an id it is new; a slot left out of the list is removed. */
export interface ScheduleTypeSlotInput {
  id?: number;
  day: string;
  from: string;
  to: string;
  capacity: number | null;
  comment: string | null;
}

/** What is sent to create or change a type. Dates are "YYYY-MM-DD HH:mm" in server time. */
export interface ScheduleTypeInput {
  name: string;
  color: string | null;
  description: string | null;
  status: boolean;
  range: boolean;
  all_day: boolean;
  shared_day_messages: boolean;
  start: string | null;
  end: string | null;
  min_time: string | null;
  max_time: string | null;
  uses_slots: boolean;
  /** the whole list (left out: the slots stay as they are) */
  slots?: ScheduleTypeSlotInput[];
}

const base = (panel: string) => `/${panel}/schedule-types`;

export const scheduleTypesApi = {
  /** Every type, by name (there are few: one page). */
  async list(panel = 'admin'): Promise<ScheduleType[]> {
    const response = await axiosInstance.get(base(panel), { params: { per_page: 500 } });
    return response.data.data;
  },

  async get(id: number | string, panel = 'admin'): Promise<ScheduleType> {
    const response = await axiosInstance.get(`${base(panel)}/${id}`);
    // the detail answers with the transformer itself, wrapped in "data"
    return response.data.data;
  },

  async create(input: ScheduleTypeInput, panel = 'admin'): Promise<ScheduleType> {
    const response = await axiosInstance.post(base(panel), input);
    return response.data.data;
  },

  async update(id: number, input: ScheduleTypeInput, panel = 'admin'): Promise<ScheduleType> {
    const response = await axiosInstance.put(`${base(panel)}/${id}`, input);
    return response.data.data;
  },

  /** Who can be added as a manager (for the type's managers with update_schedule_type). */
  async managerCandidates(id: number, panel = 'admin'): Promise<ManagerCandidate[]> {
    const response = await axiosInstance.get(`${base(panel)}/${id}/manager-candidates`);
    return response.data.data;
  },

  /** Adds a manager at once (not with the form's save); answers with the type. */
  async addManager(id: number, userId: number, panel = 'admin'): Promise<ScheduleType> {
    const response = await axiosInstance.post(`${base(panel)}/${id}/managers`, { user_id: userId });
    return response.data.data;
  },

  /** Removes a manager at once; the creator only by an administrator (422 otherwise). */
  async removeManager(id: number, userId: number, panel = 'admin'): Promise<ScheduleType> {
    const response = await axiosInstance.delete(`${base(panel)}/${id}/managers/${userId}`);
    return response.data.data;
  },

  /** Refused (422, code has_schedules) while the type has schedules. */
  async remove(id: number, panel = 'admin'): Promise<void> {
    await axiosInstance.delete(`${base(panel)}/${id}`);
  },
};
