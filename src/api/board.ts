import axiosInstance from '../config/axios';
import type { ScheduleMessage } from './schedules';

/**
 * The day board of a type that shares one (the shelter): the schedules of one day are one
 * shift, so their people share the day's chat. A message may be pinned (on top of its day, and of
 * the following ones until `pinned_until`; sent to whoever is confirmed for them) or a day report
 * (`kind` "report": how the day went, for everyone). See the API's DayBoard.
 */

/** Where a board is: its type and day ("YYYY-MM-DD"). */
export interface BoardRef {
  type_id: number;
  date: string;
}

export interface DayBoard {
  type: { id: number; name: string; color: string | null };
  date: string;
  /** today on the server: a pin stays at least until today */
  today: string;
  /** longest a message stays pinned, in days, its own day counted */
  pin_max_days: number;
  /** who is on that day (pending or approved schedules): who reads it, besides the shared agenda */
  people: { id: number; name: string }[];
  /** the pins on top of that day, also from earlier days pinned until this one */
  pins: ScheduleMessage[];
  /** that day's messages (scope "day"), its own pins and reports among them */
  messages: ScheduleMessage[];
  /** the reports of the day before */
  previous_reports: ScheduleMessage[];
  can: { report: boolean };
}

/** Someone the @ picker offers; `token` goes in the text. */
export interface Mentionable {
  id: number;
  name: string;
  token: string;
  avatar_url: string | null;
  /** on the schedule / that day */
  here: boolean;
}

/** Where a message is being written, for the @ picker. */
export type MentionContext = { scheduleId: number } | { typeId: number; date: string };

/** The agenda: the types that share a board, and the days that have pins. */
export interface BoardDays {
  types: { id: number; name: string; color: string | null }[];
  pins: { type_id: number; date: string; count: number }[];
  today?: string;
}

const base = (typeId: number, panel: string) => `/${panel}/schedules/board/${typeId}`;

export const boardApi = {
  async fetch(typeId: number, date: string, panel = 'admin'): Promise<DayBoard> {
    const response = await axiosInstance.get(`${base(typeId, panel)}/${date}`);
    return response.data.data;
  },

  /**
   * Everyone on that day's schedules is told (not the author). `pinned`: on top of that day and
   * sent to whoever is confirmed for it. `report`: how the day went, for everyone.
   */
  async postMessage(typeId: number, date: string, body: string, options: { pinned?: boolean; report?: boolean } = {}, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.post(`${base(typeId, panel)}/${date}/messages`, { body, ...options });
    return response.data.data;
  },

  async updateMessage(typeId: number, date: string, messageId: number, body: string, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.patch(`${base(typeId, panel)}/${date}/messages/${messageId}`, { body });
    return response.data.data;
  },

  async deleteMessage(typeId: number, date: string, messageId: number, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.delete(`${base(typeId, panel)}/${date}/messages/${messageId}`);
    return response.data.data;
  },

  /** On top until that day ("YYYY-MM-DD"), or unpinned (null). `date` is the message's day. */
  async pin(typeId: number, date: string, messageId: number, until: string | null, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.post(`${base(typeId, panel)}/${date}/messages/${messageId}/pin`, { pinned_until: until });
    return response.data.data;
  },

  /** "Got it", from a board (`boardDate`) the pin is on top of. */
  async seen(typeId: number, boardDate: string, messageId: number, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.post(`${base(typeId, panel)}/${boardDate}/messages/${messageId}/seen`);
    return response.data.data;
  },

  async mentionable(context: MentionContext, search: string, panel = 'admin'): Promise<Mentionable[]> {
    const params = 'scheduleId' in context
      ? { schedule_id: context.scheduleId, q: search }
      : { type_id: context.typeId, date: context.date, q: search };
    const response = await axiosInstance.get(`/${panel}/schedules/mentionable`, { params });
    return response.data.data ?? [];
  },

  async days(from: string, to: string, panel = 'admin'): Promise<BoardDays> {
    const response = await axiosInstance.get(`/${panel}/schedules/board-days`, { params: { from, to } });
    return response.data.data ?? { types: [], pins: [] };
  },
};
