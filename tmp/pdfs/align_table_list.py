from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import white, black
from reportlab.pdfbase.pdfmetrics import stringWidth
from io import BytesIO
from pathlib import Path

path=Path(r'C:\Users\Matahari\OneDrive\Desktop\System_and_Codes\Appointment_System\output\pdf\PIGSY_Manuscript_Paginated.pdf')
r=PdfReader(str(path)); w=PdfWriter(); w.clone_document_from_reader(r)
entries=[
(1,"Client’s Existing Equipment",2),(2,"Client's Existing Hardware Specifications",3),(3,"Problem-Requirements Matrix",3),(4,"Client's Manpower Profile",4),(5,"Problem-Requirements Matrix",15),(6,"Comparative Table",25),(7,"Functional Requirements",30),(8,"Non-Functional Requirements",32),(9,"UC-01 - Log In",38),(10,"UC-02 - Verify Log In",39),(11,"UC-03 - Display Log In Error",40),(12,"UC-04 - Forgot Password",40),(13,"UC-05 - Create Account for Farmers & Staff",41),(14,"UC-06 - Request Medicine",42),(15,"UC-07 - Request Feeds",43),(16,"UC-08 - Request Vitamins",44),(17,"UC-09 - Add Request Description",45),(18,"UC-10 - Generate Order Request QR Code",46),(19,"UC-11 - View Live Hogs of Farmer",46),(20,"UC-12 - View Total Computation",47),(21,"UC-13 - Messaging",48),(22,"UC-14 - View Total Live Hogs",49),(23,"UC-15 - View All Farmer’s Account",49),(24,"UC-16 - View Total Feeds & Medicine Stock",50),(25,"UC-17 - View Order Request",51),(26,"UC-18 - View Total Computation",51),(27,"UC-19 - Edit Computation",52),(28,"UC-20 - Assign Receive Inbound Feed Stock to Staff",53),(29,"UC-21 - Manage Order Request",54),(30,"UC-22 - Assign Task to Staff",55),(31,"UC-23 - Edit Feeds & Medicine Stock Count",55),(32,"UC-24 - Owner Approval Required",56),(33,"UC-25 - Process Delivery Request",57),(34,"UC-26 - Scan QR Code",58),(35,"UC-27 - Process Inbound Feed Stock",59),(36,"UC-28 - View Tasks",60),(37,"Owner Dashboard Workspace",78),(38,"Farmer Dashboard Workspace",86),(39,"Staff Dashboard Inventory",92),(40,"Data Dictionary",106),(41,"Hardware Requirements",115),(42,"Software Requirements",115),(43,"ISO 25010:2011 Criteria",116),(44,"Likert Scale for Interpretation",125),(45,"Role of the Respondents in the Operation",128),(46,"Years of Experience of the Respondents in the Operation",129),(47,"Perceived Effectiveness of Pigsy in Operational Efficiency",130),(48,"Perceived Effectiveness of Pigsy in Data Accuracy",131),(49,"Perceived Effectiveness of Pigsy in Decision-Making",132),(50,"Level of Improvement in Work Efficiency",134),(51,"Level of Improvement in Economic Performance",135),(52,"Summary of Improvement in Work Efficiency and Economic Performance",136),(53,"Level of Acceptance in Terms of Functional Suitability (ISO/IEC 25010)",137),(54,"Level of Acceptance in Terms of Compatibility (ISO/IEC 25010)",138),(55,"Level of Acceptance in Terms of Interaction Capability (ISO/IEC 25010)",139),(56,"Level of Acceptance in Terms of Maintainability (ISO/IEC 25010)",140),(57,"Level of Acceptance in Terms of Flexibility (ISO/IEC 25010)",141),(58,"Level of Acceptance in Terms of Security (ISO/IEC 25010)",143),(59,"Summary of Stakeholder Acceptance Based on ISO/IEC 25010",144)]

def draw_page(page_index, data, continued=False):
    p=w.pages[page_index]; width=float(p.mediabox.width); height=float(p.mediabox.height); b=BytesIO(); c=canvas.Canvas(b,pagesize=(width,height))
    # Replace only the existing List of Tables body area; page size and margins stay fixed.
    c.setFillColor(white); c.rect(60,55,width-120,650,stroke=0,fill=1)
    c.setFillColor(black); c.setFont('Helvetica-Bold',9)
    if continued: c.drawCentredString(width/2,699,'LIST OF TABLES (continued)')
    c.setFont('Helvetica-Bold',8.5); c.drawString(108,674,'Table No.'); c.drawString(202,674,'Description'); c.drawRightString(516,674,'Page')
    y=654
    for n,title,pn in data:
        words=title.split(); lines=[]; current=''
        for word in words:
            test=(current+' '+word).strip()
            if current and stringWidth(test,'Helvetica',8.2)>292:
                lines.append(current); current=word
            else: current=test
        if current: lines.append(current)
        c.setFont('Helvetica',8.2); c.drawString(108,y,str(n))
        for j,line in enumerate(lines): c.drawString(202,y-j*9,line)
        c.drawRightString(516,y,str(pn)); y-=max(17,9*len(lines)+5)
    c.save(); b.seek(0); p.merge_page(PdfReader(b).pages[0])

draw_page(11,entries[:30])
draw_page(12,entries[30:],True)
with path.open('wb') as f: w.write(f)
print('updated table list:',len(entries),'entries across existing pages 12-13; PDF pages:',len(w.pages))

