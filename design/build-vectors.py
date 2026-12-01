from pathlib import Path
import json

root=Path(__file__).resolve().parents[1]
img=root/'img'
glyphs={
 'F':(8,'M0 12V0H8V2.2H2.2V4.8H6.8V7H2.2V12Z'),
 'L':(8,'M0 0H2.2V9.8H8V12H0Z'),
 'I':(3,'M.4 0H2.6V12H.4Z'),
 'P':(8,'M0 12V0H6.4L8 1.6V5.6L6.4 7.2H2.2V12ZM2.2 2.2V5H5.8V2.2Z'),
 'S':(8,'M8 0V2.2H2.2V4.8H6.4L8 6.4V10.4L6.4 12H0V9.8H5.8V7H1.6L0 5.4V1.6L1.6 0Z'),
 'D':(8,'M0 0H5.7L8 2.3V9.7L5.7 12H0ZM2.2 2.2V9.8H4.8L5.8 8.8V3.2L4.8 2.2Z'),
 'E':(8,'M0 0H8V2.2H2.2V4.8H6.8V7H2.2V9.8H8V12H0Z'),
 'R':(8,'M0 12V0H6.4L8 1.6V5.6L6.4 7.2H5.1L8.6 12H5.8L2.4 7.2H2.2V12ZM2.2 2.2V5H5.8V2.2Z'),
 'U':(8,'M0 0H2.2V8.8L3.2 9.8H4.8L5.8 8.8V0H8V10.4L6.4 12H1.6L0 10.4Z'),
 'H':(8,'M0 0H2.2V4.8H5.8V0H8V12H5.8V7H2.2V12H0Z')
}
def word(text,x,y,fill):
    parts=[]
    for char in text:
        width,d=glyphs[char]
        parts.append(f'<path transform="translate({x:g} {y:g})" d="{d}" fill="{fill}" fill-rule="evenodd"/>')
        x+=width+1.65
    return ''.join(parts),x-1.65

defs='''<defs><linearGradient id="ice" x2="0" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#b7e9ed"/></linearGradient><linearGradient id="pink" x2="0" y2="1"><stop stop-color="#ff9bd7"/><stop offset="1" stop-color="#ef369b"/></linearGradient></defs>'''
a,aw=word('FLIPSIDE',0,0,'url(#ice)')
b,bw=word('RUSH',aw+5.5,0,'url(#pink)')
wide=f'''<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="170" viewBox="-3 -2 116 17"><title>Flipside Rush</title>{defs}<g transform="skewX(-8)" stroke="#0a1429" stroke-width=".2" paint-order="stroke">{a}{b}</g><path d="M{aw+4:g} 14H{bw-1:g}" stroke="#65e4ed" stroke-width=".65"/></svg>'''
(img/'wordmark.svg').write_text(wide,encoding='utf-8')
a,_=word('FLIPSIDE',1,0,'url(#ice)')
b,_=word('RUSH',0,0,'url(#pink)')
stack=f'''<svg xmlns="http://www.w3.org/2000/svg" width="760" height="360" viewBox="-3 -3 76 36"><title>Flipside Rush</title>{defs}<g transform="skewX(-8)" stroke="#0a1429" stroke-width=".24" paint-order="stroke">{a}<g transform="translate(14 17) scale(1.25)">{b}</g></g><path d="M1 26H6M61 26H67" stroke="#5ee3ec" stroke-width=".9"/></svg>'''
(img/'wordmark-stacked.svg').write_text(stack,encoding='utf-8')
icon='''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><title>Flipside Rush — gravity flip cube</title>
<defs>
<radialGradient id="bg" cx="48%" cy="43%" r="72%"><stop stop-color="#1b2349"/><stop offset="1" stop-color="#060b19"/></radialGradient>
<linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff91ce"/><stop offset=".46" stop-color="#f44ba9"/><stop offset="1" stop-color="#d72b8c"/></linearGradient>
<linearGradient id="side" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#b62b82"/><stop offset="1" stop-color="#691f66"/></linearGradient>
<filter id="glow" x="-40%" y="-150%" width="180%" height="400%"><feGaussianBlur stdDeviation="4.5"/></filter>
</defs>
<rect width="512" height="512" fill="url(#bg)"/>
<g stroke="#38d7ed" stroke-width="16" stroke-linecap="round" opacity=".46" filter="url(#glow)"><path d="M58 100H454M58 412H454"/></g>
<g stroke="#60f3f5" stroke-width="14" stroke-linecap="round"><path d="M58 100H454M58 412H454"/></g>
<g stroke="#d6ffff" stroke-width="3" stroke-linecap="round" opacity=".65"><path d="M66 97H446M66 409H446"/></g>
<g transform="rotate(-13 256 250)">
<rect x="173" y="251" width="164" height="125" rx="24" fill="#e73d9c" opacity=".08"/>
<rect x="169" y="218" width="174" height="132" rx="26" fill="#f456b0" opacity=".15"/>
<path d="M164 206Q164 176 194 176H318Q348 176 348 206V300Q348 330 318 340H194Q164 340 164 310Z" fill="url(#side)"/>
<rect x="164" y="155" width="184" height="184" rx="30" fill="url(#face)" stroke="#ffe0ef" stroke-width="7"/>
<path d="M179 205V189Q179 170 198 170H309" fill="none" stroke="#fff4f3" stroke-width="4" stroke-linecap="round" opacity=".7"/>
<path d="M337 216V301Q337 326 313 326H214" fill="none" stroke="#a61e6d" stroke-width="5" stroke-linecap="round" opacity=".48"/>
<path d="M256 292V204M224 237L256 201L288 237" fill="none" stroke="#172039" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>
</g></svg>'''
(img/'icon.svg').write_text(icon,encoding='utf-8')
(root/'design'/'wordmark-glyphs.json').write_text(json.dumps(glyphs,indent=2),encoding='utf-8')
print('Wrote editable icon and wordmark SVGs')
