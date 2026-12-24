"""Extrai manobras e videoaulas do XML do PDF (pdftohtml -xml) e gera app/assets/dados.js."""
import sys,re,html,json,unicodedata
xml=open(sys.argv[1],encoding='utf8').read()
rows=[]
for pg in xml.split('<page ')[1:]:
    for t,l,f,s in re.findall(r'<text top="(-?\d+)" left="(-?\d+)"[^>]*font="(\d+)">(.*?)</text>',pg,re.S):
        b='<b>' in s
        txt=html.unescape(re.sub(r'<[^>]+>','',s))
        if re.match(r'Espaço Skate — PDF completo|\d+ / 41$',txt.strip()): continue
        rows.append((int(t),b,txt))
def join(xs): return re.sub(r'\s+',' ',''.join(xs)).strip()
def slug(s):
    s=unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+','-',s).strip('-')
NIV={'FUNDAMENTOS':'Fundamentos','INICIANTE':'Iniciante','INTERMEDIÁRIO':'Intermediário','AVANÇADO':'Avançado'}
CAT={'FUNDAMENTOS':'Fundamentos','FLAT':'Flat','BORDA / CORRIMÃO':'Borda / corrimão','BOWL / TRANSIÇÃO':'Bowl / transição'}
i0=next(i for i,r in enumerate(rows) if r[2].strip()=='Manobras, passo a passo' )
i0=max(i for i,r in enumerate(rows) if r[2].strip()=='Manobras, passo a passo')
i1=max(i for i,r in enumerate(rows) if r[2].strip()=='3 · VIDEOAULAS')
M=rows[i0:i1]
heads=[i for i,r in enumerate(M) if re.fullmatch('('+'|'.join(CAT)+') · ('+'|'.join(NIV)+')',r[2].strip())]
VID=[]
V=rows[i1:]
V=V[:max(i for i,r in enumerate(V) if r[2].strip()=='4 · MEU ROLÊ')]
vh=[i for i,r in enumerate(V) if re.match(r'(PT · PORTUGUÊS|EN · INGLÊS) · ',r[2])]
for n,i in enumerate(vh):
    end=vh[n+1] if n+1<len(vh) else len(V)
    p=V[i][2].strip().split(' · ')
    L=[r[2].strip() for r in V[i+1:end]]
    stop=next(k for k,x in enumerate(L) if re.match('Assistir n|Abrir a playlist',x))
    v={'id':'','titulo':L[0],'autor':L[1],'idioma':p[0],'manobra':p[2].capitalize(),'nivel':NIV[p[3]],'fonte':{'YOUTUBE':'YouTube','INSTAGRAM':'Instagram','SIKANA':'Sikana'}[p[4]],'desc':join([x+' ' for x in L[2:stop] if '↗' not in x and not re.match('Assistir n|Abrir a playlist',x)]),'url':next(x for x in L if x.startswith('http'))}
    v['id']=slug(v['titulo']); VID.append(v)
TR=[]
for n,h in enumerate(heads):
    end=heads[n+1]-1 if n+1<len(heads) else len(M)
    c,nv=re.fullmatch('(.*) · (.*)',M[h][2].strip()).groups()
    t={'id':slug(M[h-1][2]),'nome':M[h-1][2].strip(),'categoria':CAT[c],'nivel':NIV[nv],'antes':'','passos':[],'erros':[],'dica':'','videos':[]}
    st='antes'; buf=[]; prev=False
    for top,b,s in M[h+1:end]:
        x=s.strip()
        if x=='Passo a passo': st='passos'; continue
        if x=='Erros comuns': st='erros'; prev=False; continue
        if x.startswith('Videoaulas'): st='videos'; continue
        if re.search(r'· \d+ manobras$',x): st='fim'; continue
        if b and x.startswith('Dica:'): st='dica'
        if st=='antes': t['antes']+=s+' '
        elif st=='passos':
            m=re.match(r'\s*(\d+)\.\s*(.*)',s)
            if m and int(m[1])==len(t['passos'])+1: t['passos'].append(m[2]+' ')
            else: t['passos'][-1]+=s+' '
        elif st=='erros':
            if b and not prev: t['erros'].append(['',''])
            t['erros'][-1][0 if b else 1]+=s+' '; prev=b
        elif st=='dica': t['dica']+=s+' '
        elif st=='videos':
            for v in VID:
                if v['url']==x or x.startswith(v['titulo']+' — '):
                    if v['id'] not in t['videos']: t['videos'].append(v['id'])
    cl=lambda s:re.sub(r'\s+',' ',s).strip()
    t['antes']=cl(t['antes']).replace('Antes de tentar: ',''); t['dica']=cl(t['dica']).replace('Dica: ','')
    t['passos']=[cl(p) for p in t['passos']]; t['erros']=[[cl(a),cl(b)] for a,b in t['erros']]
    TR.append(t)
by={t['id']:t for t in TR}
# Textos cortados no rodapé do PDF (págs. 33): a dica cita a videoaula "abaixo", que ficou fora da página.
if not by['hardflip']['videos']: by['hardflip']['videos']=['o-segredo-do-hardflip-que-o-luan-oliveira-me-ensinou']
open(sys.argv[2],'w',encoding='utf8').write('// Gerado por tools/extrair.py a partir do PDF. Não editar à mão.\nwindow.MANOBRAS='+json.dumps(TR,ensure_ascii=False,indent=1)+';\nwindow.VIDEOS='+json.dumps(VID,ensure_ascii=False,indent=1)+';\n')
print(len(TR),len(VID))
for t in TR: print(t['id'],t['nivel'],len(t['passos']),len(t['erros']),bool(t['dica']),t['videos'])
