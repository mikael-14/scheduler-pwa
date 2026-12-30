import axiosInstance from '../config/axios';
import type { ScheduleMessage } from './schedules';

/**
 * The day board of a type that shares one (the shelter): the schedules of one day are one
 * shift, so their people share the day's messages and notices. See the API's DayBoard.
 */

/** Where a board is: its type and day ("YYYY-MM-DD"). */
export interface BoardRef {
  type_id: number;
  date: string;
}

/** A notice for the people going from `date` to `until_date` (the same day for a one-day notice). */
export interface DayNotice {
  id: number;
  schedule_type_id: number;
  date: string;
  until_date: string;
  user: { id: number; name: string; avatar_url?: string | null; inactive?: boolean } | null;
  body: string;
  edited: boolean;
  created_at: string;
  /** the signed-in user tapped "Got it" */
  seen: boolean;
  seen_by: { id: number; name: string }[];
  can: { edit: boolean; delete: boolean };
}

export interface DayBoard {
  type: { id: number; name: string; color: string | null };
  date: string;
  /** today on the server: a notice starts today at the earliest */
  today: string;
  notice_max_days: number;
  notices: DayNotice[];
  /** shaped like a schedule's messages, with scope "day" */
  messages: ScheduleMessage[];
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

/** The agenda: the types that share a board, and the days that have notices. */
export interface BoardDays {
  types: { id: number; name: string; color: string | null }[];
  notices: { type_id: number; date: string; count: number }[];
  today?: string;
}

const base = (typeId: number, panel: string) => `/${panel}/schedules/board/${typeId}`;

export const boardApi = {
  async fetch(typeId: number, date: string, panel = 'admin'): Promise<DayBoard> {
    const response = await axiosInstance.get(`${base(typeId, panel)}/${date}`);
    return response.data.data;
  },

  /** Everyone on that day's schedules is told (not the author). */
  async postMessage(typeId: number, date: string, body: string, panel = 'admin'): Promise<ScheduleMessage> {
    const response = await axiosInstance.post(`${base(typeId, panel)}/${date}/messages`, { body });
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

  /** `until_date` null: a one-day notice. */
  async postNotice(typeId: number, input: { date: string; until_date: string | null; body: string }, panel = 'admin'): Promise<DayNotice> {
    const response = await axiosInstance.post(`${base(typeId, panel)}/notices`, input);
    return response.data.data;
  },

  async updateNotice(typeId: number, noticeId: number, input: { date: string; until_date: string | null; body: string }, panel = 'admin'): Promise<DayNotice> {
    const response = await axiosInstance.patch(`${base(typeId, panel)}/notices/${noticeId}`, input);
    return response.data.data;
  },

  async deleteNotice(typeId: number, noticeId: number, panel = 'admin'): Promise<void> {
    await axiosInstance.delete(`${base(typeId, panel)}/notices/${noticeId}`);
  },

  /** "Got it". */
  async seenNotice(typeId: number, noticeId: number, panel = 'admin'): Promise<DayNotice> {
    const response = await axiosInstance.post(`${base(typeId, panel)}/notices/${noticeId}/seen`);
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
    return response.data.data ?? { types: [], notices: [] };
  },
};
