const fmt = new Intl.DateTimeFormat('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Lagos' });

/** "Tue 12 Jan, 10:00" in Lagos time. */
export const formatInterviewTime = (iso: string): string => fmt.format(new Date(iso));

/** Date + time typed by a school in Lagos → ISO with the +01:00 offset (Nigeria has no daylight saving). */
export const lagosToIso = (date: string, time: string): string => `${date}T${time}:00+01:00`;
