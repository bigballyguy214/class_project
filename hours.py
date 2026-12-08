"""Opening hours: which day counts as tonight, and whether a venue is open tonight.
Hours come from Google as text per weekday, e.g. "4 PM–2 AM", "5–11 PM", "Closed", "Open 24 hours",
or two ranges such as "11:30 AM–2 PM, 5–10 PM"."""
import re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

NEW_YORK = ZoneInfo("America/New_York")
DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
NIGHT_ENDS_AT = 5  # until 5 AM, "tonight" still means the evening that started the day before
OPEN_TONIGHT_UNTIL = 21 * 60  # a venue counts as open tonight if it closes at 9 PM or later
CLOSING = re.compile(r"(\d{1,2})(?::(\d\d))?\s*([AP]M)$")


def tonight_day(now=None):
    """The weekday whose hours apply tonight, in New York time."""
    now = now or datetime.now(NEW_YORK)
    if now.hour < NIGHT_ENDS_AT:
        now -= timedelta(days=1)
    return DAYS[now.weekday()]


def closing_minutes(text):
    """Minutes after midnight at which the last range closes, counting past midnight as 24h+.
    "4 PM–2 AM" -> 26 * 60. None when the text cannot be read."""
    match = CLOSING.search(text.split("–")[-1].strip())
    if not match:
        return None
    hour, minute, half = int(match.group(1)) % 12, int(match.group(2) or 0), match.group(3)
    if half == "PM":
        hour += 12
    elif hour < 9:  # 12 AM to 8 AM is the end of the night, not the morning
        hour += 24
    return hour * 60 + minute


def tonight(venue, day):
    """(open_tonight, label). open_tonight is True, False, or None when we have no hours for the venue."""
    text = (venue["hours"] or {}).get(day)
    if not text:
        return None, ""
    if text == "Closed":
        return False, "Closed tonight"
    if text == "Open 24 hours":
        return True, "Open 24 hours"
    closes = closing_minutes(text)
    if closes is None:
        return None, ""
    label = text.split("–")[-1].strip()
    if closes < OPEN_TONIGHT_UNTIL:
        return False, f"Closes at {label}"
    return True, f"Open until {label}"
