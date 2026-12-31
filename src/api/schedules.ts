import axiosInstance from '../config/axios';
import { isNetworkError } from '../utils/apiError';
import { readOfflineSchedule, readOfflineSchedules, syncOfflineData } from '../utils/offlineSync';

export type ScheduleStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed' | 'not_shown';

export interface ScheduleParticipant {
  id?: number;
  user_id: number;
  name?: string | null;
  avatar_url?: string | null;
  /** deactivated or rejected account: still shown on the schedules it is on, marked */
  inactive?: boolean;
  status?: ScheduleStatus;
  /** the schedule's owner (or an admin), once it started: this person did not come */
  can_mark_not_shown?: boolean;
}

/** A schedule as the API returns it (see ScheduleTransformer). */
export interface Schedule {
  id: number;
  start: string;
  end: string | null;
  all_day: boolean;
  description: string | null;
  /** who last wrote the description, and when (null: none, or nobody known) */
  description_by?: { id: number; name: string; inactive?: boolean } | null;
  description_at?: string | null;
  /** staff only */
  internal_note?: string | null;
  status: ScheduleStatus;
  user_id: number;
  schedule_type_id: number;
  schedule_type: { id: number; name: string; color: string | null; all_day: boolean; range: boolean;
    /** its schedules on one day share a day board (see day_board) */
    shared_day_messages?: boolean } | null;
  /** its type shares a day board: where it is (the day's shared messages, pins and reports) */
  day_board?: { type_id: number; date: string } | null;
  user: { id: number; name: string; avatar_url?: string | null; inactive?: boolean } | null;
  schedule_users: ScheduleParticipant[];
  /** who cancelled their attendance (or was taken off): shown as cancelled, never counted */
  cancelled_users?: { id: number; user_id: number; name?: string | null; avatar_url?: string | null; inactive?: boolean; cancelled_at?: string | null;
    /** taken off when it went back to pending: back on once it is approved again */
    back_when_approved?: boolean }[];
  /** what the signed-in user may do with it */
  can: {
    /** cancel: its creator, before it starts (there is no delete outside the admin panel) */
    update: boolean; cancel: boolean; approve: boolean;
    /** once it started (update is false), staff: only the internal note (the description is fixed) */
    update_note?: boolean;
    /** admins, once it started: its owner did not come */
    not_shown?: boolean;
    /** join / leave someone else's schedule */
    join?: boolean; leave?: boolean;
    /** its owner puts their cancelled schedule back on (pending again), before it starts */
    reopen?: boolean;
    /** the statuses its badge offers (StatusSheet), the current one first: admins and the type's
     *  managers, and its owner back to pending once cancelled (empty or missing = no choice) */
    statuses?: ScheduleStatus[];
  };
  /** approvers, pending primary schedules: why it cannot be approved yet (null = it can) */
  approval_problem?: string | null;
  /** pending primary schedule waiting for someone who may go alone (an Experiente) to join */
  needs_independent?: boolean;
  /**
   * who may cancel it: the participant who takes it over when its owner cancels (the first to
   * join); null = cancelling cancels it for everyone
   */
  hand_over_to?: { user_id: number; name: string } | null;
  /** booked on a slot (shift): its comment and how many people it has / takes (null = no limit) */
  slot?: { id: number; comment: string | null; capacity: number | null; people: number } | null;
  /** the calendar list only: how many messages it has (deleted ones and decision events not counted) */
  messages_count?: number;
  /** the list only, on a shared day board: that day's board messages and the pins on top of it */
  day_messages_count?: number;
  day_pins_count?: number;
  /** set when it comes from the copy saved on the device (no connection) */
  offline?: boolean;
}

/**
 * A message of a schedule's thread (see ScheduleMessageTransformer). A deleted one keeps its
 * place without its text. Its author may edit / delete it until `editable_until`; staff may
 * delete any, any time (`can.delete_until` null).
 */
export interface ScheduleMessage {
  id: number;
  /** "schedule": this schedule's own thread; "day": its day board's (shared with that day's schedules) */
  scope?: 'schedule' | 'day';
  /** a schedule's message */
  schedule_id?: number;
  /** a day board's message */
  schedule_type_id?: number;
  date?: string;
  /** null: the account was deleted */
  user: { id: number; name: string; avatar_url?: string | null; inactive?: boolean } | null;
  /** null when deleted */
  body: string | null;
  /** the decision it was posted with: a status (approved, rejected, cancelled, not_shown,
   *  pending), left or reopened; on a day board, "report" (how the day went); null (or missing,
   *  older API) for a plain message */
  kind?: string | null;
  /** a day board's pin: the last day it is on top ("YYYY-MM-DD"); null when not pinned */
  pinned_until?: string | null;
  /** a pin: the signed-in user tapped "Got it", and who did */
  seen?: boolean;
  seen_by?: { id: number; name: string }[];
  deleted: boolean;
  /** A decision posted without a message (`body` null, `kind` set): shown as a one-line event. */
  event?: boolean;
  edited: boolean;
  created_at: string;
  edited_at: string | null;
  editable_until: string | null;
  /** pin: pin, unpin or pin for more days (a day board's, its author or staff) */
  can: { edit: boolean; delete: boolean; delete_until?: string | null; pin?: boolean };
}

/** A calendar range of schedules; `offline` when read from the device, `complete` when it covers the whole range. */
export interface ScheduleList {
  data: Schedule[];
  offline: boolean;
  complete: boolean;
}

/** What is sent to create or change a schedule. Times are "YYYY-MM-DD HH:mm" in server time. */
export interface ScheduleInput {
  schedule_type_id: number;
  start: string;
  end?: string | null;
  all_day?: boolean;
  description?: string | null;
  internal_note?: string | null;
  status?: ScheduleStatus;
  user_id?: number | null;
  schedule_users?: { user_id: number }[];
  /** types with slots, on an update: move it to this slot (the server sets the slot's times) */
  schedule_type_slot_id?: number | null;
}

export interface ScheduleTypeOption {
  id: number;
  name: string;
  color: string | null;
  description: string | null;
  /** needs an end time */
  range: boolean;
  /** may be all day */
  all_day: boolean;
  /** date window of the type */
  start: string | null;
  end: string | null;
  /** its end has passed: no new schedules (only people who may book the past record some afterwards) */
  ended: boolean;
  /** daily hours, "HH:mm" */
  min_time: string | null;
  max_time: string | null;
  /** people pick one of its slots (shifts) instead of giving hours (missing from an older API) */
  uses_slots?: boolean;
  /** the user manages it (or every type): the form's book_for_others / hand_over / past_dates /
   *  internal_note only hold on these (missing from an older API: every type) */
  managed?: boolean;
}

/** A slot (shift) of a type that uses slots (GET /schedules/slots). */
/** A day of the primary calendar on the home strip (PrimaryWeekHandler): counts only. */
export interface PrimaryWeekDay {
  /** "YYYY-MM-DD" */
  date: string;
  /** people approved / only requested that day */
  approved: number;
  pending: number;
  /** schedules cancelled or rejected that day */
  cancelled: number;
  /** someone approved, only requests, only cancelled / rejected schedules, or nothing at all */
  state: 'approved' | 'pending' | 'cancelled' | 'empty';
}

/** Today and the next 6 days of the primary type (none: `type` null, no days). */
export interface PrimaryWeek {
  type: { id: number; name: string; color: string | null } | null;
  days: PrimaryWeekDay[];
  /** false: this person only sees approved schedules there (e.g. an Externo): no requests, no 'pending' day */
  shows_pending?: boolean;
}

export interface ScheduleSlot {
  id: number;
  start: string;
  end: string;
  comment: string | null;
  /** null = no limit */
  capacity: number | null;
  /** people booked on it, on all its schedules (owners included) */
  people: number;
  full: boolean;
  /** the signed-in user's schedule on it (null = not on it): each person books their own */
  schedule_id: number | null;
  /** the signed-in user is on it */
  mine: boolean;
  /** why it can't be taken (null = it can) */
  problem: string | null;
}

/** The choices of the schedule form (GET /schedules/form-options). */
export interface ScheduleFormOptions {
  types: ScheduleTypeOption[];
  people: { id: number; name: string; avatar_url?: string | null; inactive?: boolean }[];
  statuses: { value: ScheduleStatus; label: string }[];
  /** all_day: may book whole-day schedules (no hours), on types that allow them.
   *  book_for_others, hand_over, past_dates and internal_note: only on the types marked `managed` */
  can: { book_for_others: boolean; hand_over?: boolean; past_dates: boolean; internal_note: boolean; all_day: boolean };
  timezone: string;
}

/** A person as the pending list shows them (photo as a full URL; null = initials). */
export interface SchedulePerson {
  id: number;
  name: string;
  avatar_url?: string | null;
  /** deactivated or rejected account */
  inactive?: boolean;
}

/** A person's name for plain-text places (lists, messages, calendar titles): "Name (Inactive)". */
export const personName = (name: string | null | undefined, inactive: boolean | undefined, inactiveLabel: string): string =>
  name ? (inactive ? `${name} (${inactiveLabel})` : name) : ''

export interface PendingSchedule {
  id: number;
  start: string;
  end: string | null;
  all_day: boolean;
  description: string | null;
  status: string;
  user: SchedulePerson | null;
  schedule_type: { id: number; name: string; color: string | null } | null;
  /** the slot (shift) it is booked on (null = none; missing from an older API) */
  slot_id?: number | null;
  /** names only (kept for older app versions) */
  participants: string[];
  /** the same people with their photos (missing from an older API) */
  participant_people?: SchedulePerson[];
  /** How many messages it has (deleted ones not counted). */
  messages_count?: number;
  /** primary type: why it cannot be approved yet (null = it can) */
  approval_problem?: string | null;
  /** the approver's own schedule, not started yet: they may cancel it from the list */
  can_cancel?: boolean;
}

/** A slot (shift) of a day on the approvals screen, with how it is filled. */
export interface ApprovalSlot {
  id: number;
  start: string;
  end: string;
  comment: string | null;
  /** null = no limit */
  capacity: number | null;
  /** everyone booked on it, on all its schedules */
  people: number;
  /** approved when someone on it is, pending when only waiting, null = nobody yet */
  status: 'pending' | 'approved' | null;
  /** only when it has a single schedule */
  schedule_id: number | null;
  schedule_type: { id: number; name: string; color: string | null } | null;
}

export interface ApprovalsDay {
  /** "YYYY-MM-DD", shelter time */
  date: string;
  /** what is already approved on the day (approved and completed) */
  approved: { schedules: number; people: number };
  /** the same, for each type shown (zeros included), in the types' order */
  approved_by_type?: { type_id: number; schedules: number; people: number }[];
  pending: PendingSchedule[];
  slots: ApprovalSlot[];
}

export interface ApprovalsOverview {
  /** the types the approver manages: what the screen filters on */
  types: { id: number; name: string; color: string | null; uses_slots: boolean }[];
  /** everything pending, whatever the filter (the menu's badge) */
  pending_total: number;
  /** pending schedules that already started */
  past: PendingSchedule[];
  /** today and the next 13 days, then any later day with something pending */
  days: ApprovalsDay[];
}

export interface ScheduleFilters {
  start?: string;
  end?: string;
  /** only schedules I own or take part in */
  mine?: boolean;
  /** schedule type ids */
  types?: number[];
  statuses?: ScheduleStatus[];
  /** user ids: schedules they own or take part in */
  people?: number[];
}

/** A calendar range (FullCalendar's exclusive end) as inclusive "YYYY-MM-DD" days. */
function rangeDays(filters: ScheduleFilters): { from: string; to: string } {
  const from = (filters.start ?? '0000-01-01').slice(0, 10);
  if (!filters.end) return { from, to: '9999-12-31' };
  const end = new Date(`${filters.end.slice(0, 10)}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() - 1);
  return { from, to: end.toISOString().slice(0, 10) };
}

/** A decision's body: the optional message, and whether it also goes in the schedule's messages. */
function decisionBody(message: string | undefined, postMessage: boolean): Record<string, unknown> {
  return message ? { message, post_message: postMessage } : {};
}

export const schedulesApi = {
  /**
   * Schedules of a calendar range. Without a connection, the copy saved on the device (this
   * week and next, see utils/offlineSync) is used, and `complete` says whether it covers the
   * whole range.
   */
  async fetchSchedules(panel = 'admin', filters: ScheduleFilters = {}): Promise<ScheduleList> {
    const params: Record<string, string> = { per_page: '500' };

    // Spatie QueryBuilder expects `filter[key_name]` format
    if (filters.start) params['filter[start_from]'] = filters.start;
    if (filters.end) params['filter[start_to]'] = filters.end;
    if (filters.mine) params['filter[mine]'] = '1';
    if (filters.types?.length) params['filter[schedule_type_id]'] = filters.types.join(',');
    if (filters.statuses?.length) params['filter[status]'] = filters.statuses.join(',');
    if (filters.people?.length) params['filter[person]'] = filters.people.join(',');

    try {
      const response = await axiosInstance.get(`/${panel}/schedules`, { params });
      return { data: response.data.data || response.data, offline: false, complete: true };
    } catch (err) {
      if (!isNetworkError(err)) throw err;

      const { from, to } = rangeDays(filters);
      const saved = await readOfflineSchedules(from, to, filters);
      if (!saved.window) throw err; // nothing was ever saved on this device
      return { data: saved.schedules, offline: true, complete: saved.complete };
    }
  },

  /** One schedule; without a connection, the saved copy if it is in the offline window. */
  async fetchSchedule(id: number | string, panel = 'admin'): Promise<Schedule> {
    try {
      const response = await axiosInstance.get(`/${panel}/schedules/${id}`);
      return response.data.data;
    } catch (err) {
      const saved = isNetworkError(err) ? await readOfflineSchedule(id) : undefined;
      if (!saved) throw err;
      return { ...saved, offline: true };
    }
  },

  async formOptions(panel = 'admin'): Promise<ScheduleFormOptions> {
    const response = await axiosInstance.get(`/${panel}/schedules/form-options`);
    return response.data.data;
  },

  /** The slots of a type that have not ended, earliest first. */
  /** The home strip: is each of the next 7 days of the primary calendar filled? */
  async primaryWeek(panel = 'admin'): Promise<PrimaryWeek> {
    const response = await axiosInstance.get(`/${panel}/schedules/primary-week`);
    return response.data.data;
  },

  async fetchSlots(typeId: number, panel = 'admin'): Promise<ScheduleSlot[]> {
    const response = await axiosInstance.get(`/${panel}/schedules/slots`, { params: { schedule_type_id: typeId } });
    return response.data.data ?? [];
  },

  /** Book a slot: a schedule of the user's own on its times, pending like any other. */
  async takeSlot(slotId: number, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.post(`/${panel}/schedules/slots/${slotId}`);
    syncOfflineData();
    return response.data.data;
  },

  async createSchedule(input: ScheduleInput, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.post(`/${panel}/schedules`, input);
    syncOfflineData(); // the saved weeks follow every change
    return response.data.data || response.data;
  },

  async updateSchedule(id: number | string, input: Partial<ScheduleInput>, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.patch(`/${panel}/schedules/${id}`, input);
    syncOfflineData();
    return response.data.data || response.data;
  },

  /**
   * Changes only its status (the status sheet: one of `can.statuses`), with an optional message:
   * by staff added to its internal note and, unless `postMessage` is false, posted in its
   * messages. Cancelled this way is cancelled for everyone; its owner back to pending reopens it.
   */
  async changeStatus(id: number | string, status: ScheduleStatus, message?: string, postMessage = true, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.patch(`/${panel}/schedules/${id}`, { status, ...decisionBody(message, postMessage) });
    syncOfflineData();
    return response.data.data || response.data;
  },

  /**
   * Its creator cancels it (pending or approved) before it starts; schedules are never deleted here.
   * With people on it, the owner only cancels their own place: the first participant to join takes
   * it over (`hand_over_to`). For someone else (an admin), `everyone` false hands it over the same
   * way (the cancel button); true (the default, as a status change from the edit form) cancels it
   * for everyone. `message` (optional, why) is posted in its messages by the canceller.
   */
  async cancelSchedule(id: number | string, panel = 'admin', everyone = true, message?: string): Promise<Schedule> {
    const response = await axiosInstance.patch(`/${panel}/schedules/${id}`, { status: 'cancelled', everyone, ...(message ? { message } : {}) });
    syncOfflineData();
    return response.data.data || response.data;
  },

  /**
   * The approver's work list: schedules waiting for a decision, soonest first. Participants are
   * decided with their schedule (they share its status).
   */
  /** The approvals screen, day by day; `types` narrows it to some types (empty = all they manage). */
  async fetchApprovals(types: number[] = []): Promise<ApprovalsOverview> {
    const response = await axiosInstance.get('/admin/schedules/approvals', { params: { types } });
    return response.data.data;
  },

  async fetchPending(panel = 'admin'): Promise<PendingSchedule[]> {
    const response = await axiosInstance.get(`/${panel}/schedules/pending`);
    return response.data.data ?? [];
  },

  /** Join someone else's schedule, with its status (an approved one stays approved). */
  async join(id: number | string, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.post(`/${panel}/schedules/${id}/participation`);
    syncOfflineData();
    return response.data.data;
  },

  /** My cancelled schedule back on: pending again; an optional message goes in its messages. */
  async reopen(id: number | string, message?: string, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.post(`/${panel}/schedules/${id}/reopen`,
      message?.trim() ? { message } : {});
    syncOfflineData();
    return response.data.data;
  },

  /** Cancel my attendance; an optional message (why) is posted in the schedule's messages. */
  async leave(id: number | string, message?: string, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.delete(`/${panel}/schedules/${id}/participation`,
      message?.trim() ? { data: { message } } : undefined);
    syncOfflineData();
    return response.data.data;
  },

  /**
   * The optional message is appended to the schedule's internal note (visible to staff only) and,
   * with `postMessage` (the default), posted in its messages for the people on it.
   */
  async approve(id: number | string, message?: string, postMessage = true, panel = 'admin') {
    await axiosInstance.post(`/${panel}/schedules/${id}/approve`, decisionBody(message, postMessage));
    syncOfflineData();
  },

  async reject(id: number | string, message?: string, postMessage = true, panel = 'admin') {
    await axiosInstance.post(`/${panel}/schedules/${id}/reject`, decisionBody(message, postMessage));
    syncOfflineData();
  },

  /** Admins, once it started: its owner did not come. The optional message as for approve. */
  async markNotShown(id: number | string, message?: string, postMessage = true, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.post(`/${panel}/schedules/${id}/not-shown`, decisionBody(message, postMessage));
    syncOfflineData();
    return response.data.data;
  },

  /** The schedule's message thread, oldest first. */
  async fetchMessages(id: number | string, panel = 'admin'): Promise<ScheduleMessage[]> {
    const response = await axiosInstance.get(`/${panel}/schedules/${id}/messages`);
    return response.data.data ?? [];
  },

  /** Anyone who can see the schedule; its owner and the people on it are told. */
  async postMessage(id: number | string, body: string, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.post(`/${panel}/schedules/${id}/messages`, { body });
    return response.data.data;
  },

  /** Its author, within the edit window. */
  async updateMessage(id: number | string, messageId: number, body: string, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.patch(`/${panel}/schedules/${id}/messages/${messageId}`, { body });
    return response.data.data;
  },

  /** Its author within the edit window, or staff; returns it as deleted. */
  async deleteMessage(id: number | string, messageId: number, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.delete(`/${panel}/schedules/${id}/messages/${messageId}`);
    return response.data.data;
  },

  /** The schedule's owner, once it started: one of its participants did not come. */
  async markParticipantNotShown(id: number | string, userId: number, panel = 'admin'): Promise<Schedule> {
    const response = await axiosInstance.post(`/${panel}/schedules/${id}/participants/${userId}/not-shown`);
    syncOfflineData();
    return response.data.data;
  },
};
