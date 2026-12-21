"""NYSE/Nasdaq trading calendar (source: nyse.com/markets/hours-calendars, checked 28 Nov 2026)."""
import datetime as dt
from zoneinfo import ZoneInfo
NY=ZoneInfo('America/New_York');UK=ZoneInfo('Europe/London')
HOLIDAYS={
 '2026-01-01':"New Year's Day",'2026-01-19':'Martin Luther King Jr. Day','2026-02-16':"Washington's Birthday",'2026-04-03':'Good Friday','2026-05-25':'Memorial Day','2026-06-19':'Juneteenth','2026-07-03':'Independence Day (observed)','2026-09-07':'Labor Day','2026-11-26':'Thanksgiving','2026-12-25':'Christmas',
 '2027-01-01':"New Year's Day",'2027-01-18':'Martin Luther King Jr. Day','2027-02-15':"Washington's Birthday",'2027-03-26':'Good Friday','2027-05-31':'Memorial Day','2027-06-18':'Juneteenth (observed)','2027-07-05':'Independence Day (observed)','2027-09-06':'Labor Day','2027-11-25':'Thanksgiving','2027-12-24':'Christmas (observed)',
 '2028-01-17':'Martin Luther King Jr. Day','2028-02-21':"Washington's Birthday",'2028-04-14':'Good Friday','2028-05-29':'Memorial Day','2028-06-19':'Juneteenth','2028-07-04':'Independence Day','2028-09-04':'Labor Day','2028-11-23':'Thanksgiving','2028-12-25':'Christmas'}
EARLY={'2026-11-27','2026-12-24','2027-11-26','2028-07-03','2028-11-24'}
def is_trading(d): return d.weekday()<5 and d.isoformat() not in HOLIDAYS
def hours(d):
  """(pre_start, reg_open, reg_close, post_end) as aware NY datetimes, or None."""
  if not is_trading(d): return None
  e=d.isoformat() in EARLY
  t=lambda h,m=0:dt.datetime(d.year,d.month,d.day,h,m,tzinfo=NY)
  return t(4),t(9,30),t(13 if e else 16),t(17 if e else 20)
def prev_trading(d):
  d-=dt.timedelta(days=1)
  while not is_trading(d): d-=dt.timedelta(days=1)
  return d
def session(now=None):
  """Return (state, trading_date) where state in PRE/REGULAR/POST/CLOSED and trading_date is the session the latest prices belong to."""
  now=(now or dt.datetime.now(dt.timezone.utc)).astimezone(NY);d=now.date();h=hours(d)
  if h:
    if now<h[0]: return 'CLOSED',prev_trading(d)
    if now<h[1]: return 'PRE',d
    if now<h[2]: return 'REGULAR',d
    if now<h[3]: return 'POST',d
    return 'CLOSED',d
  return 'CLOSED',prev_trading(d)
