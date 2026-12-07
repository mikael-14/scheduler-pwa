import axiosInstance from '../config/axios';

/** The addresses of a person's calendar feed (see the API's CalendarController). */
export interface CalendarFeedLinks {
  /** the feed itself: for "add by URL" / copy */
  https: string;
  /** subscribe in Apple Calendar (and most calendar apps) */
  webcal: string;
  /** Google Calendar's "add by URL" screen, already filled in */
  google: string;
}

export const calendarApi = {
  /** The feed's addresses, or null while it is off. */
  async getFeed(): Promise<CalendarFeedLinks | null> {
    const { data } = await axiosInstance.get('/calendar/feed');
    return data.feed ?? null;
  },

  /** Turns the feed on, or gives it a new address (calendars on the old one stop updating). */
  async renewFeed(): Promise<CalendarFeedLinks> {
    const { data } = await axiosInstance.post('/calendar/feed');
    return data.feed;
  },

  async disableFeed(): Promise<void> {
    await axiosInstance.delete('/calendar/feed');
  },

  /** A short-lived signed address of one schedule's .ics file. */
  async eventFileUrl(scheduleId: number | string): Promise<string> {
    const { data } = await axiosInstance.get(`/calendar/events/${scheduleId}/link`);
    return data.ics_url;
  },
};
