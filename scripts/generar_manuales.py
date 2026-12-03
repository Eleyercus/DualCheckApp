"""Genera los manuales de DualCheck UT en Word (formato UTCAD) a partir de los .md.

Uso (desde la raíz del repositorio; requiere: pip install python-docx):
    python scripts/generar_manuales.py . docs/manuales
Después, para actualizar el índice y exportar a PDF (requiere Microsoft Word):
    powershell -File scripts/exportar_manuales_pdf.ps1 -Carpeta (Resolve-Path docs/manuales)
"""
import io, os, re, sys
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = sys.argv[1]
OUT = sys.argv[2]

DOCS = [
    dict(src='docs/MANUAL_DE_USUARIO.md', out='01_Manual_de_usuario', corto='Manual de usuario', toc=True),
    dict(src='DEPLOY.md', out='02_Manual_de_instalacion', corto='Manual de instalación', toc=True,
         titulo='MANUAL DE INSTALACIÓN DEL SERVIDOR — DUALCHECK UT',
         subtitulos=['Instalación en Windows (automática y manual)', 'Universidad Tecnológica de Cadereyta (UTCAD)'],
         meta=[('Versión del documento', '1.0'), ('Fecha', '3 de diciembre de 2026'),
               ('Dirigido a', 'Responsable técnico de la aplicación y personal de TI'),
               ('Documentos relacionados', 'Manual de operación · Guía de solución de problemas')]),
    dict(src='docs/MANUAL_DE_OPERACION.md', out='03_Manual_de_operacion', corto='Manual de operación', toc=True),
    dict(src='docs/SOLUCION_DE_PROBLEMAS.md', out='04_Guia_de_solucion_de_problemas', corto='Guía de solución de problemas', toc=True),
    dict(src='docs/FICHA_DEL_SERVIDOR.md', out='05_Ficha_del_servidor', corto='Ficha del servidor', toc=False, ficha=True),
]

FUENTE = 'Arial'
MONO = 'Consolas'
AZUL = RGBColor(0x1F, 0x38, 0x64)
GRIS = RGBColor(0x59, 0x59, 0x59)


# ---------- utilidades XML ----------
def sombrear(elem_pr, color):
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), color)
    elem_pr.append(shd)


def borde_izq(p, color='1F3864', tam='18'):
    pPr = p._p.get_or_add_pPr()
    bdr = OxmlElement('w:pBdr')
    left = OxmlElement('w:left')
    left.set(qn('w:val'), 'single'); left.set(qn('w:sz'), tam); left.set(qn('w:space'), '8'); left.set(qn('w:color'), color)
    bdr.append(left)
    pPr.append(bdr)


def campo(parrafo, instr, texto=''):
    """Inserta un campo de Word (PAGE, NUMPAGES, TOC...)."""
    def fld(t):
        r = parrafo.add_run()
        e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), t)
        r._r.append(e)
        return r
    fld('begin')
    r = parrafo.add_run()
    it = OxmlElement('w:instrText'); it.set(qn('xml:space'), 'preserve'); it.text = f' {instr} '
    r._r.append(it)
    fld('separate')
    if texto:
        parrafo.add_run(texto)
    fld('end')


def no_dividir_fila(row):
    trPr = row._tr.get_or_add_trPr()
    e = OxmlElement('w:cantSplit'); trPr.append(e)


def repetir_encabezado(row):
    trPr = row._tr.get_or_add_trPr()
    e = OxmlElement('w:tblHeader'); trPr.append(e)


# ---------- texto en línea ----------
INLINE = re.compile(r'(\*\*.+?\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|(?<![\w*])\*[^*\s][^*]*?\*(?!\w))')


def agregar_inline(p, texto, tam=None, negrita=False):
    texto = texto.replace('\\|', '|').replace('\\<', '<').replace('\\>', '>')
    pos = 0
    for m in INLINE.finditer(texto):
        if m.start() > pos:
            _run(p, texto[pos:m.start()], tam, negrita)
        tok = m.group(0)
        if tok.startswith('**'):
            agregar_inline(p, tok[2:-2], tam, True)
        elif tok.startswith('`'):
            _run(p, tok[1:-1], (tam or 12) - 1.5, negrita, mono=True)
        elif tok.startswith('['):
            mm = re.match(r'\[([^\]]+)\]\(([^)]+)\)', tok)
            etiqueta = mm.group(1)
            if etiqueta.startswith('`') and etiqueta.endswith('`'):
                _run(p, etiqueta[1:-1], (tam or 12) - 1.5, negrita, mono=True)
            else:
                agregar_inline(p, etiqueta, tam, negrita)
        else:
            r = _run(p, tok[1:-1], tam, negrita); r.italic = True
        pos = m.end()
    if pos < len(texto):
        _run(p, texto[pos:], tam, negrita)


def _run(p, t, tam, negrita, mono=False):
    r = p.add_run(t)
    if tam: r.font.size = Pt(tam)
    if negrita: r.bold = True
    if mono:
        r.font.name = MONO
        r._r.get_or_add_rPr().get_or_add_rFonts().set(qn('w:eastAsia'), MONO)
    return r


# ---------- estilos ----------
def preparar(doc):
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21.59), Cm(27.94)
    sec.top_margin = sec.bottom_margin = Cm(2.5)
    sec.left_margin = sec.right_margin = Cm(3)
    st = doc.styles
    n = st['Normal']
    n.font.name = FUENTE; n.font.size = Pt(12)
    n.element.rPr.rFonts.set(qn('w:eastAsia'), FUENTE)
    pf = n.paragraph_format
    pf.line_spacing = 1.5; pf.space_after = Pt(6); pf.space_before = Pt(0)
    pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    for nombre, tam, antes in (('Heading 1', 14, 18), ('Heading 2', 12, 12), ('Heading 3', 12, 10)):
        h = st[nombre]
        h.font.name = FUENTE; h.font.size = Pt(tam); h.font.bold = True; h.font.italic = False
        h.font.color.rgb = AZUL if nombre != 'Heading 3' else RGBColor(0, 0, 0)
        rpr = h.element.get_or_add_rPr(); rpr.get_or_add_rFonts().set(qn('w:asciiTheme'), '') if False else None
        h.element.rPr.rFonts.set(qn('w:ascii'), FUENTE); h.element.rPr.rFonts.set(qn('w:hAnsi'), FUENTE)
        for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:eastAsiaTheme', 'w:cstheme'):
            if h.element.rPr.rFonts.get(qn(a)) is not None:
                del h.element.rPr.rFonts.attrib[qn(a)]
        h.paragraph_format.space_before = Pt(antes); h.paragraph_format.space_after = Pt(6)
        h.paragraph_format.line_spacing = 1.5; h.paragraph_format.keep_with_next = True
        h.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    for i in (1, 2, 3):
        t = st[f'TOC {i}'] if f'TOC {i}' in [s.name for s in st] else st.add_style(f'TOC {i}', 1)
        t.base_style = st['Normal']
        t.paragraph_format.left_indent = Cm(0.6 * (i - 1)); t.paragraph_format.space_after = Pt(2)
        t.paragraph_format.line_spacing = 1.15; t.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        t.font.size = Pt(11); t.font.bold = (i == 1)


def encabezado_pie(doc, corto):
    sec = doc.sections[0]
    sec.different_first_page_header_footer = True
    hp = sec.header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = hp.add_run(f'DualCheck UT · {corto}'); r.font.size = Pt(9); r.font.color.rgb = GRIS
    pPr = hp._p.get_or_add_pPr(); bdr = OxmlElement('w:pBdr'); b = OxmlElement('w:bottom')
    b.set(qn('w:val'), 'single'); b.set(qn('w:sz'), '4'); b.set(qn('w:space'), '4'); b.set(qn('w:color'), '1F3864')
    bdr.append(b); pPr.append(bdr)
    fp = sec.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for t, ins in (('Página ', None), (None, 'PAGE'), (' de ', None), (None, 'NUMPAGES')):
        if t:
            r = fp.add_run(t); r.font.size = Pt(9); r.font.color.rgb = GRIS
        else:
            campo(fp, ins, '1')
    for r in fp.runs:
        r.font.size = Pt(9); r.font.color.rgb = GRIS


# ---------- portada ----------
def portada(doc, titulo, subtitulos, meta):
    def centrado(texto, tam, negrita=False, color=None, antes=0, despues=6):
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(antes); p.paragraph_format.space_after = Pt(despues)
        r = p.add_run(texto); r.font.size = Pt(tam); r.bold = negrita
        if color: r.font.color.rgb = color
        return p
    centrado('UNIVERSIDAD TECNOLÓGICA DE CADEREYTA', 14, True, antes=0)
    centrado('Proyecto integrador · Grupo 15IEVND4N', 12, color=GRIS, despues=60)
    centrado('DualCheck UT', 30, True, AZUL, despues=4)
    centrado('Sistema de Validación de Estadías', 13, color=GRIS, despues=48)
    nombre = titulo.split('—')[0].strip()
    centrado(nombre.upper(), 20, True, despues=10)
    for s in subtitulos:
        if 'Universidad Tecnológica' in s or s.startswith('Sistema de Validación'):
            continue
        centrado(s, 12, color=GRIS, despues=4)
    p = doc.add_paragraph(); p.paragraph_format.space_before = Pt(60)
    tabla = doc.add_table(rows=0, cols=2); tabla.style = 'Table Grid'; tabla.alignment = WD_TABLE_ALIGNMENT.CENTER
    for k, v in meta:
        fila = tabla.add_row().cells
        for c, t, neg in ((fila[0], k, True), (fila[1], v, False)):
            cp = c.paragraphs[0]; cp.paragraph_format.line_spacing = 1.15; cp.paragraph_format.space_after = Pt(2)
            cp.alignment = WD_ALIGN_PARAGRAPH.LEFT
            agregar_inline(cp, t, 10, neg)
        sombrear(fila[0]._tc.get_or_add_tcPr(), 'D9E2F3')
    for row in tabla.rows:
        row.cells[0].width = Cm(5); row.cells[1].width = Cm(10)


def indice(doc):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r = p.add_run('CONTENIDO'); r.bold = True; r.font.size = Pt(14); r.font.color.rgb = AZUL
    p = doc.add_paragraph(); p.paragraph_format.line_spacing = 1.15
    campo(p, 'TOC \\o "1-3" \\h \\z \\u', 'Actualice el índice (clic derecho > Actualizar campo).')


# ---------- bloques ----------
def bloque_codigo(doc, lineas, sangria=0):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.line_spacing = 1.0; pf.space_before = Pt(2); pf.space_after = Pt(8)
    pf.alignment = WD_ALIGN_PARAGRAPH.LEFT; pf.left_indent = Cm(0.3 + sangria); pf.right_indent = Cm(0.3)
    pf.keep_together = True
    sombrear(p._p.get_or_add_pPr(), 'F2F2F2')
    for i, l in enumerate(lineas):
        r = _run(p, l, 9, False, mono=True)
        if i < len(lineas) - 1:
            r.add_break()


def nota(doc, texto):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.4); p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(10); p.paragraph_format.line_spacing = 1.3
    borde_izq(p); sombrear(p._p.get_or_add_pPr(), 'EAF0F8')
    agregar_inline(p, texto, 11)


def tabla_md(doc, filas):
    def celdas(l):
        l = l.strip()
        if l.startswith('|'): l = l[1:]
        if l.endswith('|') and not l.endswith('\\|'): l = l[:-1]
        return [c.strip() for c in re.split(r'(?<!\\)\|', l)]
    enc = celdas(filas[0]); cuerpo = [celdas(f) for f in filas[2:]]
    n = len(enc)
    t = doc.add_table(rows=1, cols=n); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(enc):
        c = t.rows[0].cells[i]; p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT; p.paragraph_format.line_spacing = 1.0; p.paragraph_format.space_after = Pt(2)
        agregar_inline(p, h, 10, True); sombrear(c._tc.get_or_add_tcPr(), 'D9E2F3')
    repetir_encabezado(t.rows[0])
    for f in cuerpo:
        row = t.add_row(); no_dividir_fila(row)
        for i in range(n):
            texto = f[i] if i < len(f) else ''
            p = row.cells[i].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT; p.paragraph_format.line_spacing = 1.0; p.paragraph_format.space_after = Pt(2)
            agregar_inline(p, texto, 10)
    # anchos: proporcionales al texto más largo de cada columna
    ancho_total = 15.5
    largos = [max(8, min(60, max(len(r[i]) if i < len(r) else 0 for r in [enc] + cuerpo))) for i in range(n)]
    for i in range(n):
        if cuerpo and all(not (r[i] if i < len(r) else '') for r in cuerpo):
            largos[i] = 45
    s = sum(largos)
    for row in t.rows:
        for i, c in enumerate(row.cells):
            c.width = Cm(ancho_total * largos[i] / s)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


# ---------- conversión ----------
def convertir(cfg):
    lineas = io.open(os.path.join(ROOT, cfg['src']), encoding='utf-8').read().splitlines()
    i = 0
    titulo = cfg.get('titulo'); subt = cfg.get('subtitulos'); meta = cfg.get('meta')
    # cabecera del markdown: título, líneas en negritas, tabla de metadatos, ---
    if lineas[0].startswith('# '):
        titulo = titulo or lineas[0][2:].strip(); i = 1
    if not cfg.get('titulo'):
        subt = []
        while i < len(lineas) and not lineas[i].startswith('|') and not lineas[i].startswith('---') and not lineas[i].startswith('>'):
            t = lineas[i].strip().strip('*')
            if t: subt.append(t)
            i += 1
        meta = []
        while i < len(lineas) and lineas[i].startswith('|'):
            cs = [c.strip() for c in lineas[i].strip().strip('|').split('|')]
            if cs[0] not in ('Dato', '---') and not set(cs[0]) <= set('-'):
                v = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', cs[1])
                meta.append((cs[0], v))
            i += 1
        if not meta:
            meta = [('Versión del documento', '1.0'), ('Fecha', '3 de diciembre de 2026')]
    else:
        # DEPLOY.md: se conserva la introducción como cuerpo
        pass

    doc = Document(); preparar(doc); encabezado_pie(doc, cfg['corto'])
    portada(doc, titulo, subt, meta)
    cortes = [len(doc.paragraphs)]
    if cfg['toc']:
        indice(doc)
        cortes.append(len(doc.paragraphs))
    if cfg.get('titulo'):
        p = doc.add_paragraph(style='Heading 1'); p.add_run('INTRODUCCIÓN')

    lista_num = None
    while i < len(lineas):
        l = lineas[i]; s = l.strip()
        if s == '' or re.fullmatch(r'-{3,}', s):
            i += 1; continue
        # sección "Contenido" escrita a mano: se reemplaza por el índice de Word
        if re.match(r'^##\s+(Contenido|Índice)\s*$', s):
            i += 1
            while i < len(lineas) and not lineas[i].startswith('#') and not re.fullmatch(r'-{3,}', lineas[i].strip()):
                i += 1
            continue
        m = re.match(r'^(#{2,4})\s+(.*)$', s)
        if m:
            nivel = len(m.group(1)) - 1
            texto = re.sub(r'`([^`]+)`', r'\1', m.group(2))
            texto = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', texto).replace('**', '')
            if nivel <= 2: texto = texto.upper()
            p = doc.add_paragraph(style=f'Heading {nivel}'); p.add_run(texto)
            i += 1; continue
        if s.startswith('```'):
            sangria = (len(l) - len(l.lstrip())) / 3 * 0.6
            i += 1; buf = []
            while i < len(lineas) and not lineas[i].strip().startswith('```'):
                buf.append(lineas[i][int(len(l) - len(l.lstrip())):] if lineas[i].startswith(' ' * (len(l) - len(l.lstrip()))) else lineas[i])
                i += 1
            i += 1
            bloque_codigo(doc, buf or [''], sangria)
            continue
        if s.startswith('|'):
            buf = []
            while i < len(lineas) and lineas[i].strip().startswith('|'):
                buf.append(lineas[i]); i += 1
            tabla_md(doc, buf); continue
        if s.startswith('>'):
            buf = []
            while i < len(lineas) and lineas[i].strip().startswith('>'):
                buf.append(lineas[i].strip()[1:].strip()); i += 1
            nota(doc, ' '.join(b for b in buf if b)); continue
        mb = re.match(r'^(\s*)[-*]\s+(.*)$', l)
        mn = re.match(r'^(\s*)(\d+)\.\s+(.*)$', l)
        if mb or mn:
            ind = len((mb or mn).group(1))
            nivel = 1 if ind >= 2 else 0
            if mb:
                marca, texto = '•', mb.group(2)
            else:
                marca, texto = mn.group(2) + '.', mn.group(3)
            # líneas de continuación del mismo elemento
            i += 1
            while i < len(lineas) and lineas[i].strip() and not re.match(r'^\s*([-*]|\d+\.)\s+', lineas[i]) \
                    and not lineas[i].strip().startswith(('```', '|', '#', '>')) and lineas[i].startswith(' '):
                texto += ' ' + lineas[i].strip(); i += 1
            p = doc.add_paragraph()
            pf = p.paragraph_format
            base = 0.6 + 0.7 * nivel
            pf.left_indent = Cm(base + 0.6); pf.first_line_indent = Cm(-0.6); pf.space_after = Pt(3)
            pf.tab_stops.add_tab_stop(Cm(base + 0.6))
            p.add_run(marca + '\t')
            agregar_inline(p, texto)
            continue
        # párrafo normal (une líneas consecutivas; dos líneas en negritas seguidas se separan)
        buf = [s]; i += 1
        while i < len(lineas) and lineas[i].strip() and not re.match(r'^\s*([-*]|\d+\.)\s+|^\s*(#|```|\||>)', lineas[i]) \
                and not re.fullmatch(r'-{3,}', lineas[i].strip()):
            buf.append(lineas[i].strip()); i += 1
        p = doc.add_paragraph()
        agregar_inline(p, ' '.join(buf))

    for c in cortes:
        doc.paragraphs[c].paragraph_format.page_break_before = True
    if cfg.get('ficha'):
        for t in doc.tables[1:]:
            for row in t.rows[1:]:
                row.height = Cm(0.85)
    destino = os.path.join(OUT, cfg['out'] + '.docx')
    doc.core_properties.title = titulo
    doc.core_properties.author = 'Equipo DualCheck UT · Grupo 15IEVND4N'
    doc.core_properties.subject = 'DualCheck UT — Universidad Tecnológica de Cadereyta'
    doc.save(destino)
    print('ok', destino)


os.makedirs(OUT, exist_ok=True)
for c in DOCS:
    convertir(c)
