from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import white, black
from io import BytesIO
from pathlib import Path

src = Path(r'D:\4th year Yagoda\Capstone\Copy of [G14] - PIGSY _ Manuscript.pdf')
out = Path(r'C:\Users\Matahari\OneDrive\Desktop\System_and_Codes\Appointment_System\output\pdf\PIGSY_Manuscript_Paginated.pdf')
reader = PdfReader(str(src))
writer = PdfWriter()
writer.clone_document_from_reader(reader)
chapter_openings = {16, 38, 45, 143, 160}  # physical page numbers, verified from chapter headings

def roman(n):
    vals = [(1000,'m'),(900,'cm'),(500,'d'),(400,'cd'),(100,'c'),(90,'xc'),(50,'l'),(40,'xl'),(10,'x'),(9,'ix'),(5,'v'),(4,'iv'),(1,'i')]
    out = ''
    for value, numeral in vals:
        count, n = divmod(n, value)
        out += numeral * count
    return out

for ix, page in enumerate(writer.pages):
    page_number = ix + 1
    width = float(page.mediabox.width)
    height = float(page.mediabox.height)
    packet = BytesIO()
    c = canvas.Canvas(packet, pagesize=(width, height))
    if page_number <= 15:
        if page_number <= 11:
            # Remove only the legacy left-margin numeral; leave all page artwork intact.
            c.setFillColor(white)
            c.rect(100, 30, 35, 22, stroke=0, fill=1)
        c.setFillColor(black)
        c.setFont('Times-Roman', 11)
        c.drawCentredString(width / 2, 38, roman(page_number))
    else:
        if page_number not in chapter_openings:
            arabic = page_number - 15
            c.setFillColor(black)
            c.setFont('Times-Roman', 10)
            c.drawRightString(width - 72, height - 48, str(arabic))
    if page_number in chapter_openings:
        c.drawString(0, 0, " ")
    c.save()
    packet.seek(0)
    overlay = PdfReader(packet).pages[0]
    page.merge_page(overlay)

out.parent.mkdir(parents=True, exist_ok=True)
with out.open('wb') as f:
    writer.write(f)
print(out)
print('pages', len(writer.pages))



