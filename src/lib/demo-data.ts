// Seeded "Demo workspace" data (spec §7, Phase 1). Dates are generated relative
// to today so the demo always looks current. Nothing here touches Google.
import type { FinanceData } from "./finances";
import type { DaySummary, Family, InboxItem, MailItem, Meeting, NavCounts, PlanTask, ReviewStats, Todo, WaitingItem } from "./types";
import { addDays, atTime, isoDate, startOfDay } from "./time";

type Slot = [title: string, start: string, end: string];

// Today matches the reference screenshot.
const TODAY: Slot[] = [
  ["Team check-in", "08:30", "09:00"],
  ["Project review", "12:00", "13:00"],
  ["Partner introduction", "13:30", "14:00"],
  ["Planning session", "16:30", "17:30"],
];

// A repeating pattern for the following days (index = days from today).
// Weekends are ordinary days: this is a personal calendar.
const PATTERN: Slot[][] = [
  TODAY,
  [["Team check-in", "08:30", "09:00"], ["Budget walkthrough", "14:00", "15:00"]],
  [["Team check-in", "08:30", "09:00"], ["Design critique", "10:30", "11:30"], ["1:1 with Sam", "15:00", "15:30"], ["Haircut", "15:15", "16:00"]],
  [["Client call", "11:00", "11:45"]],
  [["Team check-in", "08:30", "09:00"], ["Quarterly planning", "13:00", "15:00"]],
  [["Book club", "19:00", "20:30"]], // away day, so this is flagged
  [["Brunch with Jo", "11:00", "12:30"]],
  [["Football", "10:00", "11:30"], ["Family dinner", "18:30", "20:30"]],
];

const CALENDAR_OF: Record<string, string> = {
  Dentist: "Personal",
  Haircut: "Personal",
  "Brunch with Jo": "Personal",
  "Book club": "Personal",
  Football: "Family",
  "Family dinner": "Family",
};

const AWAY_OFFSET = 5; // days from today shown as "Away"

/** True for the demo's "Away" day. */
export function demoIsAway(day: Date, now = new Date()): boolean {
  return Math.round((+startOfDay(day) - +startOfDay(now)) / 86_400_000) === AWAY_OFFSET;
}

// One-off events that only happen in the first week (the rest repeats).
const ONE_OFF = new Set(["Haircut", "Book club"]);

function slotsFor(offset: number): Slot[] {
  const slots = PATTERN[offset % PATTERN.length] ?? [];
  return offset < PATTERN.length ? slots : slots.filter(([title]) => !ONE_OFF.has(title));
}

export function demoMeetings(now = new Date(), days = 15): Meeting[] {
  const base = startOfDay(now);
  const out: Meeting[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(base, i);
    slotsFor(i).forEach(([title, s, e], n) => {
      out.push({
        id: `demo-${isoDate(day)}-${n}`,
        title,
        calendar: CALENDAR_OF[title] ?? "Work",
        start: atTime(day, s).toISOString(),
        end: atTime(day, e).toISOString(),
      });
    });
  }
  return [...out, ...demoFamilyAndTravel(base, days)];
}

/** Made-up family for the demo. Your real names go in Settings and stay on your device. */
export const DEMO_FAMILY: Family = { kids: ["Ava", "Ben", "Cleo"], withYou: "Kids with me", withOther: "Kids with Jordan", otherName: "Jordan" };

function demoFamilyAndTravel(base: Date, days: number): Meeting[] {
  const out: Meeting[] = [];
  const allDay = (id: string, title: string, from: number, to: number, calendar = "Family") =>
    out.push({ id, title, calendar, allDay: true, start: addDays(base, from).toISOString(), end: addDays(base, to).toISOString() });
  const timed = (id: string, title: string, day: number, s: string, e: string, extra: Partial<Meeting> = {}) =>
    out.push({ id, title, calendar: "Family", start: atTime(addDays(base, day), s).toISOString(), end: atTime(addDays(base, day), e).toISOString(), ...extra });
  // Alternating custody: 3 days with you, 4 with Jordan, repeating.
  for (let d = 0; d < days; d += 7) {
    allDay(`kids-me-${d}`, "Kids with me", d, Math.min(d + 3, days));
    if (d + 3 < days) allDay(`kids-j-${d}`, "Kids with Jordan", d + 3, Math.min(d + 7, days));
  }
  timed("kid-1", "Ava Dentist", 0, "15:30", "16:15", { location: "Westside Dental" });
  timed("kid-2", "Ben basketball practice", 1, "17:30", "18:30");
  timed("kid-3", "Ben orthodontist", 2, "08:00", "08:30");
  timed("kid-4", "Cleo swim meet", 4, "10:00", "12:00");
  timed("kid-5", "Ava piano recital", 6, "14:00", "15:00");
  // A trip: out, hotel, back.
  if (days > 13) {
    timed("trip-1", "Flight to Seattle · DEN → SEA", 9, "07:45", "10:05", { calendar: "Personal", location: "Denver International Airport" });
    out.push({ id: "trip-2", title: "Stay at Hotel Seattle Downtown", calendar: "Personal", location: "Seattle, WA", start: atTime(addDays(base, 9), "15:00").toISOString(), end: atTime(addDays(base, 12), "11:00").toISOString() });
    timed("trip-3", "Flight to Denver · SEA → DEN", 12, "17:10", "20:30", { calendar: "Personal", location: "Seattle–Tacoma International Airport" });
  }
  return out;
}

export function demoComingUp(now = new Date()): DaySummary[] {
  const base = startOfDay(now);
  const meetings = demoMeetings(now, 9);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(base, i + 1);
    const date = isoDate(day);
    const away = i + 1 === AWAY_OFFSET;
    return {
      date,
      meetingCount: meetings.filter((m) => isoDate(new Date(m.start)) === date).length,
      flags: away ? ["away"] : [],
      note: away ? "Away" : undefined,
    };
  });
}

export const demoPlan: PlanTask[] = [
  { id: "t1", title: "Review project proposal", estimateMin: 45, reason: "Due tomorrow", done: false },
  { id: "t2", title: "Prepare notes for tomorrow", estimateMin: 30, reason: "Budget walkthrough is tomorrow at 14:00", done: false },
  { id: "t3", title: "Follow up on open questions", estimateMin: 20, reason: "From this morning's project review", done: false },
  { id: "t4", title: "Draft project update", estimateMin: 40, reason: "You promised it to Alex by Friday", done: false },
];

export const demoReview: ReviewStats = { newMatters: 2, resolved: 1, awaitingReply: 1 };

export const demoNavCounts: NavCounts = { inbox: 8, calendar: 2, waiting: 3 };

// ---- Inbox, To-dos, Waiting (Phase 2 demo) ------------------------------------

const day = (offset: number, now = new Date()) => isoDate(addDays(startOfDay(now), offset));
const wd = (offset: number, now = new Date()) => addDays(startOfDay(now), offset).toLocaleDateString(undefined, { weekday: "long" });
const at = (offset: number, hhmm: string, now = new Date()) => atTime(addDays(startOfDay(now), offset), hhmm).toISOString();

export function demoInbox(now = new Date()): InboxItem[] {
  return [
    {
      id: "m1", from: "Delta Air Lines", subject: "Your trip confirmation: DEN → SEA", receivedAt: at(-1, "18:12", now), kind: "event",
      needed: `Flight on ${wd(6, now)} at 07:45. Add it to your calendar?`, reason: "Flight booking with a date and time",
      suggestedEvent: { title: "Flight DL 1123 DEN → SEA", start: at(6, "07:45", now), end: at(6, "10:05", now), location: "Denver International Airport" },
    },
    {
      id: "m2", from: "Westside Dental", subject: "Appointment request: please confirm", receivedAt: at(0, "08:03", now), kind: "event",
      needed: `Confirm your cleaning on ${wd(2, now)} at 15:15`, reason: "Asks you to confirm an appointment",
      deadline: day(1, now),
      suggestedEvent: { title: "Dentist", start: at(2, "15:15", now), end: at(2, "16:00", now), location: "Westside Dental" },
      draft: `Hi, thanks for the reminder. ${wd(2, now)} at 3:15 pm works for me, see you then.\n\nTim`,
    },
    {
      id: "m3", from: "Jo Martinez", subject: "Brunch next weekend?", receivedAt: at(0, "09:41", now), kind: "reply",
      needed: "Jo asks if Saturday or Sunday works better", reason: "A direct question from a friend",
      draft: "Hey Jo! Saturday works great for me. 11 at the usual place?\n\nTim",
    },
    {
      id: "m4", from: "City of Denver", subject: "Vehicle registration renewal due", receivedAt: at(-2, "10:00", now), kind: "action",
      needed: "Renew your car registration online", reason: "Has a payment deadline", deadline: day(9, now),
    },
    {
      id: "m5", from: "Mom", subject: "Christmas plans", receivedAt: at(-1, "20:30", now), kind: "reply",
      needed: "Mom asks what time you'll arrive on the 24th", reason: "A direct question with a date in it",
      draft: "Hi Mom, I'm planning to get there around 4 on the 24th. I'll bring dessert.\n\nLove, Tim",
    },
    {
      id: "m6", from: "Marriott Bonvoy", subject: "Reservation confirmed: Seattle Downtown", receivedAt: at(-1, "18:40", now), kind: "event",
      needed: `2 nights from ${wd(6, now)}. Add the stay to your calendar?`, reason: "Hotel booking with check-in and check-out dates",
      suggestedEvent: { title: "Hotel: Marriott Seattle Downtown", start: at(6, "15:00", now), end: at(8, "11:00", now), location: "Seattle" },
    },
    {
      id: "m7", from: "Xcel Energy", subject: "Your bill is ready", receivedAt: at(-3, "07:15", now), kind: "action",
      needed: "Pay $84.20 by the due date", reason: "A bill with a due date", deadline: day(12, now),
    },
    {
      id: "m8", from: "Sam Lee", subject: "Fantasy league: are you in?", receivedAt: at(-4, "12:00", now), kind: "reply",
      needed: "Sam wants a yes or no for next season", reason: "Asks for your decision", deadline: day(3, now),
      draft: "Count me in, Sam! Send over the details when you have them.\n\nTim",
    },
  ];
}

export const TODO_GROUPS = ["Home", "Home / Garage", "Home / Yard", "Money", "Family", "Health", "Errands"] as const;

export function demoTodos(now = new Date()): Todo[] {
  const synced = new Date(now).toISOString();
  return [
    { id: "d1", title: "Book furnace service", group: "Home", due: day(5, now), done: false, syncedAt: synced },
    { id: "d11", title: "Hang bike hooks", group: "Home / Garage", due: day(5, now), done: false, syncedAt: synced },
    { id: "d12", title: "Donate old paint cans", group: "Home / Garage", done: false, syncedAt: synced },
    { id: "d13", title: "Book sprinkler blow-out", group: "Home / Yard", due: day(7, now), done: false, syncedAt: synced },
    { id: "d2", title: "Replace smoke alarm batteries", group: "Home", done: false, syncedAt: synced },
    { id: "d3", title: "Pay Xcel bill", group: "Money", due: day(12, now), done: false, source: "From email: Your bill is ready", syncedAt: synced },
    { id: "d4", title: "Review December budget", group: "Money", due: day(10, now), done: false, syncedAt: synced },
    { id: "d5", title: "Buy Mom's Christmas present", group: "Family", due: day(3, now), done: false, syncedAt: synced },
    { id: "d6", title: "Call Grandpa", group: "Family", due: day(1, now), done: false, syncedAt: synced },
    { id: "d7", title: "Refill prescription", group: "Health", due: day(2, now), done: false, syncedAt: synced },
    { id: "d8", title: "Return hiking boots", group: "Errands", due: day(4, now), done: false, syncedAt: synced },
    { id: "d9", title: "Renew passport", group: "Errands", due: day(60, now), done: false, syncedAt: synced },
    { id: "d10", title: "Schedule annual physical", group: "Health", done: true, syncedAt: synced },
  ];
}

export function demoWaiting(now = new Date()): WaitingItem[] {
  return [
    { id: "w1", who: "Amazon", what: "Refund for the returned headphones", since: day(-12, now), expectedBy: day(-2, now), status: "waiting" },
    { id: "w2", who: "Rocky Mountain Roofing", what: "Quote for the gutter repair", since: day(-9, now), expectedBy: day(-1, now), status: "waiting" },
    { id: "w3", who: "Alex", what: "Photos from the hiking trip", since: day(-6, now), expectedBy: day(-3, now), status: "waiting" },
    { id: "w4", who: "HR at work", what: "Updated benefits enrollment form", since: day(-2, now), expectedBy: day(5, now), status: "waiting" },
  ];
}

/** What a demo "check status" finds for each item. */
export const DEMO_STATUS_FINDINGS: Record<string, { resolved: boolean; evidence: string }> = {
  w1: { resolved: true, evidence: "Amazon emailed yesterday: “Your refund of $79.99 has been issued.”" },
  w2: { resolved: false, evidence: "No reply from Rocky Mountain Roofing since your email 9 days ago." },
  w3: { resolved: false, evidence: "Alex hasn't replied in the thread yet." },
  w4: { resolved: false, evidence: "Not due yet. Nothing new from HR." },
};

export const DEMO_CALENDARS = ["Personal", "Family", "Work"] as const;

/** Every recent inbox email in the demo, flagged or not. */
export function demoRecent(now = new Date()): MailItem[] {
  const ago = (h: number) => new Date(+now - h * 3_600_000).toISOString();
  return [
    { id: "r1", from: "Westside Pediatrics", subject: "Your visit receipt", receivedAt: ago(3), attachments: 1 },
    { id: "r2", from: "City Rec Center", subject: "Registration confirmed: Spring swim", receivedAt: ago(20), attachments: 0 },
    { id: "r3", from: "Sam", subject: "Photos from Saturday", receivedAt: ago(30), attachments: 6 },
    { id: "r4", from: "Corner Pharmacy", subject: "Order ready for pickup", receivedAt: ago(52), attachments: 0 },
    ...demoInbox(now).map((m) => ({ id: m.id, from: m.from, subject: m.subject, receivedAt: m.receivedAt, attachments: 0 })),
  ].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

/** A made-up year of money. No real figures. */
export function demoFinances(now = new Date()): FinanceData {
  const net = [182400, 184900, 183100, 187600, 190200, 189000, 193700, 197500, 195800, 200300, 204600, 208900];
  const base: [string, string, number][] = [
    ["Bills", "Mortgage", 2350], ["Bills", "Home insurance", 190], ["Bills", "Car insurance", 270], ["Bills", "Utilities", 260], ["Bills", "Phone & internet", 195], ["Bills", "Streaming", 60], ["Bills", "Gym", 45],
    ["Needs", "Groceries", 820], ["Needs", "Childcare", 900], ["Needs", "Kids activities", 240], ["Needs", "Gas", 210], ["Needs", "Vet", 90], ["Needs", "Medical", 130],
    ["Wants", "Dining out", 310], ["Wants", "Vacation", 420], ["Wants", "Clothes", 140], ["Wants", "Games", 60],
  ];
  const months = net.map((n, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (net.length - 1 - i), 1);
    const wobble = (k: number) => 1 + (((i * 7 + k * 5) % 9) - 4) / 25; // steady, varied, never random
    return {
      month: isoDate(d).slice(0, 7),
      net: n,
      income: [{ name: "Paychecks", amount: 7800 }, { name: "Commission", amount: 1600 + ((i * 3) % 5) * 150 }],
      out: [
        ...base.map(([group, name, amount], k) => ({ group, name, amount: name === "Mortgage" ? amount : Math.round(amount * wobble(k)) })),
        { name: "No category", amount: 240, kind: "unsorted" as const },
        { name: "Savings", amount: 900, kind: "saved" as const },
      ],
      toSort: 6,
    };
  });
  const bank = 4310;
  const cards = -1260;
  return {
    status: "ok", asOf: now.toISOString(), net: 208900, bank, cards, investments: 208900 - bank - cards, months,
    upcoming: [
      { date: day(3, now), name: "Mortgage", amount: -1400 },
      { date: day(5, now), name: "Internet", amount: -75 },
      { date: day(9, now), name: "Phone", amount: -120 },
      { date: day(13, now), name: "Car insurance", amount: -270 },
      { date: day(14, now), name: "Paycheck", amount: 3900 },
    ],
    investmentsUpdated: isoDate(now),
  };
}
