"""Offline deployment checklist. Only prints labels, never config values."""
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit
from dotenv import load_dotenv

def inspect(env):
    def get(key):return env.get(key,'').strip()
    origin=urlsplit(get('APP_ORIGIN'))
    cloud=all(get(x) for x in ('SUPABASE_URL','SUPABASE_SERVICE_KEY','SUPABASE_PUBLISHABLE_KEY'))
    return {
        'Production mode':get('LOCAL_DEMO')=='0',
        'Supabase settings':cloud and get('SUPABASE_URL').startswith('https://') and get('SUPABASE_PUBLISHABLE_KEY').startswith('sb_publishable_') and get('SUPABASE_PUBLISHABLE_KEY')!=get('SUPABASE_SERVICE_KEY'),
        'Public app origin':origin.scheme=='https' and bool(origin.hostname) and origin.hostname not in ('localhost','127.0.0.1','::1') and not origin.username and not origin.password and origin.path in ('','/') and not origin.query and not origin.fragment,
        'Admin allowlist':bool(get('ADMIN_USER_IDS').strip(',')) and 'demo' not in get('ADMIN_USER_IDS').split(','),
        'Brevo settings paired':bool(get('BREVO_API_KEY'))==bool(get('ALERT_FROM')) and (not get('ALERT_FROM') or ('@' in get('ALERT_FROM') and ' ' not in get('ALERT_FROM'))),
        'Mail settings paired':bool(get('ALERT_GMAIL'))==bool(get('ALERT_APP_PASSWORD')),
        'AI daily limit':(get('DAILY_AI_LIMIT') or '150').isdigit() and int(get('DAILY_AI_LIMIT') or '150')>0,
    }

if __name__=='__main__':
    load_dotenv(Path(__file__).resolve().parent/'.env')
    try:checks=inspect(os.environ)
    except ValueError:sys.exit('Invalid setting. Check URL and numeric fields.')
    for k,v in checks.items():print('[OK]' if v else '[CHECK]',k)
    print('Configuration only. Test real login, email and provider access separately.')
    sys.exit(0 if all(checks.values()) else 1)
