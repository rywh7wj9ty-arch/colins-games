#!/usr/bin/env python3
"""TSLA live quote + USD/GBP for the tracker (public market data only). Writes data/tsla.json.
Keeps the legacy keys (price, prevClose, marketTime, marketState, pre/postMarket*, usdgbp, ranges, fxHist) used by
older builds and the pension tracker, and adds a session-aware 'quote' block and an 'fx' block (build 12)."""
import json,urllib.request,time,sys,os,datetime as dt
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import nyse
UA={'User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'}
def get(u,data=None,h=None):
  ua=UA if 'cnbc' in u else {'User-Agent':'Mozilla/5.0'}  # Yahoo rate-limits browser-like UAs; CNBC blocks bare ones
  return json.load(urllib.request.urlopen(urllib.request.Request(u,data=data,headers={**ua,**(h or {})}),timeout=30))
outp=sys.argv[1] if len(sys.argv)>1 else 'tesla-tracker/data/tsla.json'
old={}
try: old=json.load(open(outp))
except Exception: pass
now=time.time();out={'updated':int(now),'ranges':{}}
state,tday=nyse.session()
H=nyse.hours(tday)
for rng,iv in [('1d','5m'),('5d','30m'),('1mo','1d'),('6mo','1d'),('1y','1d'),('5y','1wk')]:
  try:
    r=get(f'https://query2.finance.yahoo.com/v8/finance/chart/TSLA?range={rng}&interval={iv}&includePrePost={"true" if rng=="1d" else "false"}')['chart']['result'][0]
  except Exception as e:
    print('range',rng,e,file=sys.stderr);out['ranges'][rng]=old.get('ranges',{}).get(rng,[]);continue
  q=r['indicators']['quote'][0]['close']
  pts=[[t,round(c,2)] for t,c in zip(r.get('timestamp',[]),q) if c is not None]
  out['ranges'][rng]=pts
  if rng=='1d':
    m=r['meta'];out['price']=m['regularMarketPrice'];out['prevClose']=m.get('chartPreviousClose') or m.get('previousClose');out['marketTime']=m['regularMarketTime']
    # legacy marketState (kept for older builds) now comes from the NYSE calendar, not Yahoo's trading-period guess
    out['marketState']=state
    try:
      tp=m['currentTradingPeriod'];reg=tp['regular']
      pre=[p for p in pts if p[0]<reg['start']];post=[p for p in pts if p[0]>=reg['end']]
      if state=='PRE' and pre:
        out['preMarketPrice']=pre[-1][1];out['preMarketTime']=pre[-1][0];out['preMarketChangePct']=round((pre[-1][1]/out['price']-1)*100,2)
      if post:
        out['postMarketPrice']=post[-1][1];out['postMarketTime']=post[-1][0];out['postMarketChangePct']=round((post[-1][1]/out['price']-1)*100,2)
    except Exception as e: print('ext',e,file=sys.stderr)
  time.sleep(1)
# ---- session-aware quote: CNBC (real-time, has extended hours) then Yahoo ----
quote=None
def n(s): return float(str(s).replace(',','').replace('%','').replace('+',''))
try:
  c=get('https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=TSLA&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1')['FormattedQuoteResult']['FormattedQuote'][0]
  lt=c.get('last_time','');ldate=lt[:10]
  try: ltime=int(dt.datetime.strptime(lt[:19]+lt[-5:],'%Y-%m-%dT%H:%M:%S%z').timestamp())
  except Exception: ltime=None
  quote={'source':'CNBC (real-time)','regLast':n(c['last']),'regDate':ldate,'regTime':ltime,'prevClose':n(c['previous_day_closing']),
    'open':n(c['open']) if c.get('open') else None,'high':n(c['high']) if c.get('high') else None,'low':n(c['low']) if c.get('low') else None,'volume':int(n(c['volume'])) if c.get('volume') else None}
  x=c.get('ExtendedMktQuote')
  if x and x.get('last'):
    xt=x.get('last_time','')
    try: xts=int(dt.datetime.strptime(xt[:19]+xt[-5:],'%Y-%m-%dT%H:%M:%S%z').timestamp())
    except Exception: xts=None
    quote['ext']={'type':'PRE' if 'PRE' in x.get('type','') else 'POST','price':n(x['last']),'date':xt[:10],'time':xts}
  ev=c.get('EventData') or {}
  if ev.get('next_earnings_date'): quote['nextEarnings']=ev['next_earnings_date']
except Exception as e: print('cnbc',e,file=sys.stderr)
if not quote and 'price' in out:
  quote={'source':'Yahoo Finance','regLast':out['price'],'regDate':dt.datetime.fromtimestamp(out['marketTime'],nyse.NY).date().isoformat(),'regTime':out['marketTime'],'prevClose':out['prevClose']}
  k='preMarket' if state=='PRE' else 'postMarket'
  if out.get(k+'Price'): quote['ext']={'type':'PRE' if state=='PRE' else 'POST','price':out[k+'Price'],'date':dt.datetime.fromtimestamp(out[k+'Time'],nyse.NY).date().isoformat(),'time':out[k+'Time']}
if quote:
  quote['session']=state;quote['tradingDate']=tday.isoformat();quote['fetched']=int(now)
  if H: quote['hours']={'pre':int(H[0].timestamp()),'open':int(H[1].timestamp()),'close':int(H[2].timestamp()),'postEnd':int(H[3].timestamp()),'early':tday.isoformat() in nyse.EARLY}
  out['quote']=quote
# ---- FX: Yahoo GBP=X (with its own timestamp) ----
try:
  fx=get('https://query2.finance.yahoo.com/v8/finance/chart/GBP=X?range=1y&interval=1d')['chart']['result'][0]
  out['usdgbp']=fx['meta']['regularMarketPrice']
  out['fx']={'rate':out['usdgbp'],'time':fx['meta'].get('regularMarketTime'),'source':'Yahoo Finance GBP=X'}
  out['fxHist']=[[t,round(c,5)] for t,c in zip(fx['timestamp'],fx['indicators']['quote'][0]['close']) if c]
except Exception as e:
  print('fx',e,file=sys.stderr)
  for k in ('usdgbp','fx','fxHist'):
    if k in old: out[k]=old[k]
if 'price' not in out and quote:  # Yahoo down: fill legacy keys from CNBC so older builds still work
  out['price']=quote['regLast'];out['prevClose']=quote['prevClose'];out['marketTime']=quote.get('regTime') or int(now);out['marketState']=state
  for k in ('ranges',):
    for r,v in old.get('ranges',{}).items(): out['ranges'].setdefault(r,v)
if 'price' not in out:
  print('no price; keeping old file',file=sys.stderr);sys.exit(0)
json.dump(out,open(outp,'w'),separators=(',',':'))
print(state,tday,out['price'],quote and quote.get('source'),quote and quote.get('ext'),out.get('usdgbp'))
