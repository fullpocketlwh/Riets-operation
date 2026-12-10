from urllib.parse import urljoin
from bs4 import BeautifulSoup
from .transport import safe_url

def inspect_html(body,url):
    soup=BeautifulSoup(body,'html.parser')
    forms=[]
    for form in soup.find_all('form'):
        forms.append({'action':safe_url(urljoin(url,form.get('action',''))),
            'method':form.get('method','get').upper(),
            'fields':[x.get('name') for x in form.find_all(['input','select','textarea']) if x.get('name')],
            'status':'UNVERIFIED'})
    links=[]
    for a in soup.find_all('a',href=True):
        href=a['href'].strip()
        if not href or href.lower().startswith(('javascript:','#','mailto:')):continue
        links.append({'url':safe_url(urljoin(url,href)),'text':a.get_text(' ',strip=True)[:160],'status':'UNVERIFIED'})
    return {'title':soup.title.get_text(' ',strip=True) if soup.title else None,'forms':forms,
        'links':links[:200], 'scripts':[safe_url(urljoin(url,s['src'])) for s in soup.find_all('script',src=True)],
        'note':'Observed HTML attributes only; list/download endpoints and API contracts are not verified.'}
