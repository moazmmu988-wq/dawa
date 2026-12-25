import json,re,sys,os,urllib.request
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from ing_map import ING as _MANUAL
try:
    from ing_map_wd import WD as _WD
except Exception:
    _WD={}
ING=dict(_WD); ING.update(_MANUAL)
SRC_URL=os.environ.get('DRUG_SOURCE','https://raw.githubusercontent.com/karem505/egyptian-drug-database/main/data/egyptian-drugs.json')
raw=json.load(open('drugs_raw.json',encoding='utf-8')) if os.path.exists('drugs_raw.json') else json.load(urllib.request.urlopen(SRC_URL,timeout=120))
ALIAS={"VIT C":"VITAMIN C","VIT E":"VITAMIN E","B6":"VITAMIN B6","B2":"VITAMIN B2","C":"VITAMIN C",
"PHENYLEPHERINE":"PHENYLEPHRINE","METFORMIN HYDROCHLORIDE":"METFORMIN","AMLODIPINE BESYLATE":"AMLODIPINE",
"CETIRIZINE HYDROCHLORIDE":"CETIRIZINE","LEVOTHYROXINE SODIUM":"LEVOTHYROXINE","TRAMADOL HYDROCHLORIDE":"TRAMADOL",
"TAMSULOSIN HYDROCHLORIDE":"TAMSULOSIN","BETAMETHASONE VALERATE":"BETAMETHASONE","AZITHROMYCIN DIHYDRATE":"AZITHROMYCIN",
"ACETAMINOPHEN":"PARACETAMOL","ASPIRIN":"ACETYLSALICYLIC ACID","DEXTROSE":"GLUCOSE"}
FORM_RULES=[
 (r'(F\.?C\.?\s*TABS?|TABS?|TABLETS?|CAPLETS?|DISPERSIBLE\s*TAB)', 'أقراص'),
 (r'(CAPS?|CAPSULES?|SOFT\s?GEL)', 'كبسولات'),
 (r'(SUSP|SUSPENSION)', 'معلق'),
 (r'(SYRUP|SYR\b)', 'شراب'),
 (r'(SUPP|SUPPOS)', 'لبوس'),
 (r'(DROPS?|DROP\b)', 'نقط'),
 (r'(AMP|AMPOULE|VIAL|INJ|INJECTION)', 'حقن'),
 (r'(CREAM|CRM)', 'كريم'),
 (r'(OINT|OINTMENT)', 'مرهم'),
 (r'(GEL\b)', 'جل'),
 (r'(SACHET|GRANULES|POWDER|S\.?POWD)', 'أكياس/مسحوق'),
 (r'(SPRAY)', 'سبراي'),
 (r'(LOTION|EMULSION)', 'لوشن'),
 (r'(SHAMPOO|SOAP|WASH|CLEANSER)', 'غسول/شامبو'),
 (r'(PASTE)', 'معجون'),
 (r'(SOLUTION|SOLN)', 'محلول'),
]
ROUTE_FORM={'ORAL.SOLID':'أقراص','ORAL.LIQUID':'شراب','INJECTION':'حقن','TOPICAL':'كريم','EFF':'فوار','SPRAY':'سبراي',
'EYE':'نقط','RECTAL':'لبوس','VAGINAL':'لبوس مهبلي','MOUTH':'غسول فم','SOAP':'غسول/شامبو','UNKNOWN':'—'}
COSMETIC=re.compile(r'SKIN CARE|HAIR CARE|MASSAGE|SUN BLOCK|ORAL CARE|WHITENING|SOAP|CLEANSER|MOISTUR|MAKEUP|PERFUME|SHAVING|TATTOO|DIAPER|BABY CARE|VAGINAL CARE|FOOT CARE|NAIL|LIP CARE|WEIGHT LOSS|SEXUAL TONIC')
def form_of(name,route):
    n=' '+name.upper()+' '
    f=None
    for pat,val in FORM_RULES:
        if re.search(r'\b'+pat,n): f=val;break
    if not f: f=ROUTE_FORM.get(route,'—')
    if re.search(r'\b(XR|ER|SR|CR|MR|EXT\.?\s?REL\.?|EXTENDED RELEASE|PROLONGED|RETARD)\b',n) and f in ('أقراص','كبسولات'):
        f+=' ممتدة المفعول'
    return f
def strength_of(name):
    u=name.upper()
    per=re.search(r'(\d+(?:\.\d+)?)\s*MG\s*/\s*5\s*ML',u)
    if per: return '%g مجم/5 مل'%float(per.group(1))
    perm=re.search(r'(\d+(?:\.\d+)?)\s*MG\s*/\s*ML',u)
    if perm: return '%g مجم/مل'%float(perm.group(1))
    pc=re.search(r'(\d+(?:\.\d+)?)\s*%',u)
    if pc: return '%g%%'%float(pc.group(1))
    m=re.search(r'(\d+(?:\.\d+)?)\s*(MG|GM|G|MCG|IU)\b',u)
    if not m: return ''
    v=float(m.group(1)); unit=m.group(2)
    if unit=='MG': s='%g مجم'%v
    elif unit in ('GM','G'): s='%g مجم'%(v*1000)
    elif unit=='MCG': s=('%g مجم'%(v/1000)) if v>=1000 else ('%g ميكروجرام'%v)
    else: s='%g وحدة'%v
    rest=u[m.end():m.end()+26]
    m2=re.match(r'\s*\+\s*(\d+(?:\.\d+)?)\s*(MG|GM|G|MCG)',rest)
    if m2:
        v2=float(m2.group(1)); u2=m2.group(2)
        if u2 in ('GM','G'): v2*=1000
        elif u2=='MCG': v2/=1000
        s+=' + %g مجم'%v2
    return s
def norm_ings(sci):
    if not sci: return []
    out=[]
    for p in sci.split('+'):
        p=re.sub(r'\s*\(.*?\)\s*',' ',p)
        p=re.sub(r'\s+',' ',p).strip(' .-/')
        if not p: continue
        p=ALIAS.get(p,p)
        out.append(p)
    return sorted(set(out))
def clean_ar(ar):
    a=(ar or '').strip()
    a=re.sub(r'\s*/\s*مل\s*بود.*$','',a)
    a=re.sub(r'[\s./\-·]+$','',a)
    a=re.sub(r'^[\s./\-·]+','',a)
    a=re.sub(r'\s+',' ',a).strip()
    if not a or len(a)<2: return ''
    return a
drugs=[];seen=set()
for r in raw:
    en=(r.get('commercial_name_en') or '').strip()
    if not en or 'CANCELLED' in en.upper() or '(N/A)' in en.upper(): continue
    ings=norm_ings(r.get('scientific_name'))
    if not ings: continue
    ar=clean_ar(r.get('commercial_name_ar'))
    form=form_of(en,r.get('route') or '')
    st=strength_of(en)
    cls=(r.get('drug_class') or '').strip()
    mfr=(r.get('manufacturer') or '').split('>')[0].strip()
    p=1 if (COSMETIC.search(cls.upper()) or not cls or cls=='.') else 0
    row=[en,ar,'+'.join(ings),form,st,mfr,cls,p]
    sig=(row[0],row[2],row[3],row[4])
    if sig in seen: continue
    seen.add(sig); drugs.append(row)
drugs.sort(key=lambda r:(r[0].lower()))
ing_keys=set()
for d in drugs: ing_keys.update(d[2].split('+'))
imap={k:ING[k] for k in ing_keys if k in ING}
db={'u':'يونيو 2026','d':drugs,'i':imap}
out=json.dumps(db,ensure_ascii=False,separators=(',',':'))
open(os.environ.get('OUT','data.js'),'w',encoding='utf-8').write('window.DB='+out+';')
print('SOURCE',SRC_URL)
print('drugs',len(drugs),'size MB',round(len(out.encode())/1e6,2),'mapped ings',len(imap),'of',len(ing_keys))
import collections
groups=collections.defaultdict(int)
for d in drugs:
    if d[4]: groups[(d[2],d[3],d[4])]+=1
print('groups with alternatives',sum(1 for v in groups.values() if v>1))
for q in ['PANADOL ADVANCE 500','BRUFEN 400','AUGMENTIN 1 GM','LOSEC 20','GLUCOPHAGE 500','ZITHROMAX 500','VOLTAREN 1%','AMOXIL 500MG 12']:
    for d in drugs:
        if d[0].upper().startswith(q):
            print('\n##',d[0],'|',d[1],'|',d[2],'|',d[3],'|',d[4],'|',d[6])
            k=(d[2],d[3],d[4])
            print('   alts:',[x[0] for x in drugs if (x[2],x[3],x[4])==k][:6])
            break
