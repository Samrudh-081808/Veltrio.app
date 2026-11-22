from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, Color
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from reportlab.lib.utils import simpleSplit
from PIL import Image

ROOT = Path(r'D:\HabitLark')
OUT = Path(r'C:\Users\Samrudh\Documents\Codex\2026-11-22\referenced-chatgpt-conversation-this-is-an-2\outputs')
OUT.mkdir(parents=True, exist_ok=True)
PDF = OUT / 'Veltrio_Project_Report.pdf'
W, H = A4

INK = HexColor('#111113')
PANEL = HexColor('#1B1B1E')
PANEL2 = HexColor('#222226')
BORDER = HexColor('#34343A')
TEXT = HexColor('#F4F3F5')
SOFT = HexColor('#D2D1D6')
MUTED = HexColor('#929198')
QUIET = HexColor('#65656D')
LIME = HexColor('#B7F33A')
MINT = HexColor('#36D6AA')
CORAL = HexColor('#FF795F')
BLUE = HexColor('#47B6F2')
VIOLET = HexColor('#A47CF3')
YELLOW = HexColor('#FFD044')
WARM = HexColor('#E5DDC7')

pdfmetrics.registerFont(TTFont('Segoe', r'C:\Windows\Fonts\segoeui.ttf'))
pdfmetrics.registerFont(TTFont('Segoe-Bold', r'C:\Windows\Fonts\segoeuib.ttf'))
pdfmetrics.registerFont(TTFont('Segoe-Semibold', r'C:\Windows\Fonts\seguisb.ttf'))
pdfmetrics.registerFont(TTFont('Consolas', r'C:\Windows\Fonts\consola.ttf'))

c = canvas.Canvas(str(PDF), pagesize=A4, pageCompression=1)
c.setTitle('Veltrio | Project Report')
c.setAuthor('Veltrio project repository review')
c.setSubject('Product overview, interface, architecture, and deployment notes')

def bg(page, title=None, eyebrow=None):
    c.setFillColor(INK); c.rect(0, 0, W, H, fill=1, stroke=0)
    c.saveState(); c.setFillAlpha(.10); c.setFillColor(MINT); c.circle(W-35, H-60, 160, fill=1, stroke=0)
    c.setFillAlpha(.055); c.setFillColor(VIOLET); c.circle(30, 70, 150, fill=1, stroke=0); c.restoreState()
    if page > 1:
        brand(38, H-43, 18)
        c.setFillColor(MUTED); c.setFont('Consolas', 7.3); c.drawRightString(W-38, H-35, f'VELTRIO  /  PROJECT REPORT  /  {page:02d}')
        c.setStrokeColor(BORDER); c.setLineWidth(.6); c.line(38, H-57, W-38, H-57)
        if eyebrow:
            c.setFillColor(LIME); c.setFont('Consolas', 7.2); c.drawString(38, H-83, eyebrow.upper())
        if title:
            c.setFillColor(TEXT); c.setFont('Segoe-Bold', 22); c.drawString(38, H-111, title)
    c.setStrokeColor(BORDER); c.setLineWidth(.6); c.line(38, 31, W-38, 31)
    c.setFillColor(QUIET); c.setFont('Consolas', 6.7); c.drawString(38, 19, 'SMALL STEPS. STRONGER DAYS.')
    c.drawRightString(W-38, 19, f'{page}  /  5')

def brand(x, y, size=36):
    c.saveState(); c.setLineCap(1); c.setLineJoin(1)
    def path(points, color, width):
        p = c.beginPath(); p.moveTo(x+points[0][0]*size/100, y+points[0][1]*size/100)
        for px,py in points[1:]: p.lineTo(x+px*size/100, y+py*size/100)
        c.setStrokeColor(color); c.setLineWidth(width*size/100); c.drawPath(p, stroke=1, fill=0)
    path([(15,24),(47,78),(53,78),(69,55)], HexColor('#8295A4'), 12)
    path([(29,24),(47,51),(57,51),(69,24)], HexColor('#BEC99B'), 12)
    path([(57,53),(83,11)], MINT, 13)
    c.restoreState()

def card(x,y,w,h,fill=PANEL,stroke=BORDER,r=13):
    c.setFillColor(fill); c.setStrokeColor(stroke); c.setLineWidth(.75); c.roundRect(x,y,w,h,r,fill=1,stroke=1)

def text(x,y,s,size=9,color=SOFT,font='Segoe',leading=None,maxw=None):
    leading = leading or size*1.45
    lines = simpleSplit(s,font,size,maxw) if maxw else [s]
    c.setFillColor(color); c.setFont(font,size)
    for line in lines:
        c.drawString(x,y,line); y-=leading
    return y

def bullet(x,y,head,body,color=LIME,width=230):
    c.setFillColor(color); c.circle(x+3,y+3,2.5,fill=1,stroke=0)
    c.setFillColor(TEXT); c.setFont('Segoe-Semibold',9); c.drawString(x+13,y,head)
    y-=15
    return text(x+13,y,body,8.1,SOFT,'Segoe',11,width-13)-5

def image_fit(path,x,y,w,h):
    im=Image.open(path).convert('RGB')
    iw,ih=im.size; scale=min(w/iw,h/ih); dw,dh=iw*scale,ih*scale
    c.saveState(); c.setFillColor(PANEL); c.roundRect(x,y,w,h,10,fill=1,stroke=0); c.restoreState()
    c.drawImage(ImageReader(im), x+(w-dw)/2, y+(h-dh)/2, width=dw, height=dh, mask='auto')
    c.setStrokeColor(BORDER); c.setLineWidth(.8); c.roundRect(x,y,w,h,10,fill=0,stroke=1)

def chip(x,y,label,color):
    width=pdfmetrics.stringWidth(label,'Segoe-Semibold',7.5)+24
    c.setFillColor(Color(color.red,color.green,color.blue,alpha=.13)); c.setStrokeColor(Color(color.red,color.green,color.blue,alpha=.38))
    c.roundRect(x,y,width,20,10,fill=1,stroke=1)
    c.setFillColor(color); c.setFont('Segoe-Semibold',7.5); c.drawCentredString(x+width/2,y+6.5,label)
    return width

def section_label(x,y,label,color=LIME):
    c.setFillColor(color); c.setFont('Consolas',7); c.drawString(x,y,label.upper())

# Page 1: cover
bg(1)
brand(40,H-144,52)
c.setFillColor(TEXT); c.setFont('Segoe-Bold',30); c.drawString(103,H-111,'Veltrio')
c.setFillColor(MUTED); c.setFont('Consolas',8); c.drawString(105,H-128,'DAILY HABITS, DESIGNED TO LAST')
c.setFillColor(LIME); c.setFont('Consolas',8); c.drawString(40,H-194,'PROJECT REPORT  /  REPOSITORY OVERVIEW')
c.setFillColor(TEXT); c.setFont('Segoe-Bold',31); c.drawString(40,H-240,'Small steps.')
c.setFillColor(TEXT); c.setFont('Segoe-Bold',31); c.drawString(40,H-277,'Stronger days.')
text(42,H-310,'A visual and technical overview of Veltrio: a thoughtful habit tracker built around daily check-ins, flexible routines, and useful reflection.',11,SOFT,'Segoe',17,470)

hero=ROOT/'src/product-showcase/today.png'
image_fit(hero,40,311,W-80,240)
c.setFillColor(MUTED); c.setFont('Consolas',6.8); c.drawString(46,300,'TODAY VIEW  /  PRODUCT SHOWCASE SCREENSHOT  /  SAMPLE DATA')

card(40,185,250,94)
section_label(56,258,'THE PRODUCT')
text(56,238,'A calm workspace for building repeatable habits.',11,TEXT,'Segoe-Semibold',15,215)
text(56,211,'Track the next action, see consistency over time, and adjust routines without losing their history.',8.4,SOFT,'Segoe',12,218)
card(304,185,251,94)
section_label(320,258,'THE BUILD')
text(320,238,'Browser-first. Lightweight. Personal.',11,TEXT,'Segoe-Semibold',15,215)
text(320,211,'TypeScript and Vite power a custom interface, with optional Supabase-backed accounts and storage.',8.4,SOFT,'Segoe',12,218)

section_label(42,150,'THE EXPERIENCE')
x=42
for label,col in [('TODAY',MINT),('HABITS',YELLOW),('YEAR',LIME),('INSIGHTS',BLUE),('MILESTONES',VIOLET)]:
    ww=chip(x,111,label,col); x+=ww+8
text(42,77,'Prepared from the project source and bundled showcase assets  /  22 November 2026',7.3,MUTED,'Consolas',10,500)
c.showPage()

# Page 2: Today and habit tracking
bg(2,'A daily view built for action','01  /  THE PRODUCT')
text(38,H-137,'Veltrio puts the day’s routines first. Each card reflects the habit’s schedule and progress, while a compact side rail summarizes completion and streaks.',9.1,SOFT,'Segoe',13,510)
image_fit(ROOT/'src/product-showcase/today.png',38,345,519,325)
c.setFillColor(MUTED); c.setFont('Consolas',6.8); c.drawString(43,336,'TODAY  /  CHECK, COUNT, AND TIME-BASED HABITS')
card(38,196,251,118); card(306,196,251,118)
section_label(54,294,'01  /  CHECK IN',MINT)
y=bullet(54,273,'Fast completion controls','Mark a habit done with a single tap and get a clear completion response.',MINT,218)
bullet(54,y,'At-a-glance progress','Daily completion, perfect-day runs, and all-time totals stay visible alongside the habit cards.',MINT,218)
section_label(322,294,'02  /  FLEXIBLE TARGETS',CORAL)
y=bullet(322,273,'Three habit types','Yes/no check-ins, numeric counts, and minutes-based targets share the same card system.',CORAL,218)
bullet(322,y,'Schedules that fit','Choose weekdays, time of day, and targets; pause or archive a routine when plans change.',CORAL,218)
section_label(40,163,'INTERACTION PRINCIPLE')
text(40,145,'Make the next small action obvious, then let the history tell the longer story.',10,TEXT,'Segoe-Semibold',14,500)
c.showPage()

# Page 3: progress views
bg(3,'Progress, seen from more than one angle','02  /  REFLECTION')
text(38,H-137,'The review screens turn saved check-ins into patterns: a year-wide activity map and period-aware completion insights.',9.1,SOFT,'Segoe',13,510)
image_fit(ROOT/'src/product-showcase/year.png',38,430,250,156)
image_fit(ROOT/'src/product-showcase/insights.png',305,430,252,156)
section_label(42,414,'YEAR  /  CONSISTENCY MAP',LIME)
text(42,396,'A calendar heat map shows daily completion intensity. Filter by habit, move between years, and review perfect days, streaks, and check-ins.',8.2,SOFT,'Segoe',12,235)
section_label(309,414,'INSIGHTS  /  PERIOD VIEW',MINT)
text(309,396,'Compare yearly, monthly, weekly, daily, and all-time performance. Break patterns down by weekday, time of day, and individual habit.',8.2,SOFT,'Segoe',12,235)
card(38,204,519,112)
section_label(55,294,'METRICS ARE DERIVED FROM THE LOG')
text(55,273,'Completion is calculated against habits that were scheduled for each date, with pause periods, archive windows, target changes, and creation dates taken into account.',9,TEXT,'Segoe-Semibold',14,470)
text(55,230,'That keeps missed days in the denominator and lets historical views reflect the schedule that was active at the time.',8.3,SOFT,'Segoe',12,470)
card(38,92,519,92,fill=HexColor('#1D211C'),stroke=HexColor('#485238'))
section_label(55,161,'A USEFUL FEEDBACK LOOP',LIME)
text(55,140,'Plan a routine  >  check in  >  notice a pattern  >  refine the routine',10,TEXT,'Segoe-Semibold',14,480)
text(55,113,'The app emphasizes consistency and personal context over a one-size-fits-all score.',8.3,SOFT,'Segoe',12,470)
c.showPage()

# Page 4: configuration and customization
bg(4,'Routines that can change with you','03  /  CUSTOMIZATION')
text(38,H-137,'The editor combines a live preview with controls for the habit’s identity, target, schedule, timing, and color.',9.1,SOFT,'Segoe',13,510)
image_fit(ROOT/'src/product-showcase/new-habit.png',38,424,250,156)
image_fit(ROOT/'src/product-showcase/habits.png',305,424,252,156)
section_label(42,408,'QUICK CREATION',YELLOW)
section_label(309,408,'HABIT LIBRARY',VIOLET)
text(42,390,'Start from a blank routine or choose an idea, then pick an icon, accent, target type, and days.',8.2,SOFT,'Segoe',12,235)
text(309,390,'Search and sort routines, inspect schedules and completion rates, then edit or manage the selected habit.',8.2,SOFT,'Segoe',12,235)
card(38,194,519,147)
section_label(55,318,'WHAT A HABIT CAN HOLD')
items=[('Identity','Name, icon, accent color'),('Schedule','Selected weekdays and time of day'),('Target','Check, count, or minutes with unit'),('History','Creation date, past target/schedule changes'),('Lifecycle','Pause windows and archive periods')]
for i,(head,body) in enumerate(items):
    col=i%2; row=i//2; xx=55+col*246; yy=291-row*34
    c.setFillColor([MINT,YELLOW,CORAL,BLUE,VIOLET][i]); c.circle(xx+4,yy+3,3,fill=1,stroke=0)
    c.setFillColor(TEXT); c.setFont('Segoe-Semibold',8.4); c.drawString(xx+14,yy,head)
    c.setFillColor(MUTED); c.setFont('Segoe',7.5); c.drawString(xx+14,yy-12,body)
card(38,86,519,78,fill=PANEL2)
section_label(55,143,'A NOTE ON THE SCREENSHOTS',WARM)
text(55,124,'These are bundled product-showcase captures with illustrative sample data. They demonstrate the interface and should not be read as a live account or measured product outcomes.',8.1,SOFT,'Segoe',11,475)
c.showPage()

# Page 5: architecture and operations
bg(5,'How the project fits together','04  /  ARCHITECTURE & DELIVERY')
text(38,H-137,'A small, multi-entry Vite project keeps the product app and its marketing page separate while sharing brand assets.',9.1,SOFT,'Segoe',13,510)

# architecture diagram
card(38,557,519,125)
section_label(54,664,'RUNTIME FLOW')
boxes=[(54,592,103,48,'index.html','Sign-in + app shell',MINT),(180,592,103,48,'src/main.ts','Session + routing',LIME),(306,592,103,48,'src/app/app.ts','Views + interactions',BLUE),(432,592,106,48,'Habit modules','Rules + UI',VIOLET)]
for x,y,w,h,title,sub,col in boxes:
    card(x,y,w,h,fill=PANEL2,stroke=BORDER,r=8); c.setFillColor(col); c.setFont('Consolas',7.1); c.drawString(x+9,y+29,title)
    c.setFillColor(SOFT); c.setFont('Segoe',6.7); c.drawString(x+9,y+14,sub)
for x in [157,283,409]:
    c.setStrokeColor(MUTED); c.setLineWidth(1); c.line(x+3,616,x+17,616); c.line(x+13,620,x+17,616); c.line(x+13,612,x+17,616)
text(55,575,'The custom view modules render HTML from TypeScript; styles are centralized in the app theme and global stylesheet.',7.6,MUTED,'Segoe',10,475)

card(38,372,252,158)
section_label(54,510,'REPOSITORY MAP',MINT)
map_lines=[('index.html','app entry shell'),('product.html','marketing page'),('src/app/','state, views, theme'),('src/components/','shell and shared UI'),('src/features/habits/','types, calculations, persistence'),('src/product-showcase/','product screenshots + tech icons'),('public/icons/','brand and interface icons'),('supabase/','schema, auth, access policies')]
yy=489
for left,right in map_lines:
    c.setFillColor(TEXT); c.setFont('Consolas',6.8); c.drawString(54,yy,left)
    c.setFillColor(MUTED); c.setFont('Segoe',6.8); c.drawString(167,yy,right); yy-=16

card(305,372,252,158)
section_label(321,510,'DATA & ACCOUNT FLOW',LIME)
text(321,489,'Local mode',8.5,TEXT,'Segoe-Semibold')
text(321,474,'Without an account, app state is saved in browser storage.',7.7,SOFT,'Segoe',10,218)
text(321,445,'Supabase mode',8.5,TEXT,'Segoe-Semibold')
text(321,430,'Username + secret word verify a profile; the secret is stored as a salted bcrypt hash. Account data and avatar files use Supabase with row-level policies.',7.7,SOFT,'Segoe',10,218)

card(38,184,519,164,fill=HexColor('#211F1A'),stroke=HexColor('#66563A'))
section_label(54,328,'DEPLOYMENT & SECURITY NOTES',YELLOW)
bullet(54,306,'Required setup','Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Vercel; enable Supabase anonymous sign-ins and apply the SQL scripts in the correct order.',YELLOW,485)
bullet(54,265,'Current account-data follow-up','The latest shared deployment screenshot showed profile creation followed by a data-load error. The repository includes fix-session-data-access.sql; apply it in Supabase before retesting account creation and sign-in.',CORAL,485)
bullet(54,217,'Recovery and credential limits','There is no email recovery. Anyone with the username and secret phrase can access the space; six-character phrases are allowed, so users should choose a stronger private phrase.',WARM,485)

section_label(40,151,'BUILD & STATUS')
text(40,132,'Build command: npm run build  /  Vite production output: dist/  /  Automated test suite: not present in the repository.',8.3,SOFT,'Segoe',12,510)
text(40,101,'Project is a browser app plus a separate product page. Supabase access depends on project configuration and applied policies; this report does not claim a live backend verification.',7.4,MUTED,'Segoe',11,510)
c.showPage()

c.save()
print(PDF)
