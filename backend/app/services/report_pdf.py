import datetime as dt
import io
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.shapes import Drawing, Rect, String
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..config import today
from ..models import User
from .money import format_money

# The built-in PDF fonts have no ₹ sign, so the app ships its own.
FONTS = Path(__file__).resolve().parents[1] / "assets" / "fonts"
pdfmetrics.registerFont(TTFont("Body", FONTS / "DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("Bold", FONTS / "DejaVuSans-Bold.ttf"))

INK, MUTED, LINE, PANEL = HexColor("#3B2A52"), HexColor("#75658A"), HexColor("#E6DCF0"), HexColor("#F7F1FB")
SERIES = [("income", "Income", HexColor("#4DB896")), ("expenses", "Expenses", HexColor("#C9447C")), ("savings", "Saved", HexColor("#9B7BE0"))]
WIDTH = A4[0] - 36 * mm

BODY = ParagraphStyle("body", fontName="Body", fontSize=9, leading=14, textColor=INK)
SMALL = ParagraphStyle("small", parent=BODY, fontSize=8, leading=11, textColor=MUTED)
RIGHT = ParagraphStyle("right", parent=BODY, alignment=2)
TITLE = ParagraphStyle("title", parent=BODY, fontName="Bold", fontSize=20, leading=26)
HEADING = ParagraphStyle("heading", parent=BODY, fontName="Bold", fontSize=12, leading=16, spaceBefore=14, spaceAfter=6)


def _table(header: list[str], rows: list[list[str]], widths: list[float], right_from: int) -> Table:
    def cells(row, bold=False):
        return [Paragraph(f"<b>{escape(c)}</b>" if bold else escape(c), RIGHT if i >= right_from else BODY) for i, c in enumerate(row)]

    table = Table([cells(header), *map(cells, rows)], colWidths=[w * WIDTH for w in widths], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), PANEL),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return table


def _comparison_chart(series: list[dict]) -> Drawing:
    drawing = Drawing(WIDTH, 170)
    chart = VerticalBarChart()
    chart.x, chart.y, chart.width, chart.height = 48, 24, WIDTH - 56, 116
    chart.data = [[max(float(m[key]), 0) for m in series] for key, _, _ in SERIES]
    chart.categoryAxis.categoryNames = [dt.date.fromisoformat(m["month"] + "-01").strftime("%b %y") for m in series]
    chart.categoryAxis.strokeColor = LINE
    chart.valueAxis.valueMin = 0
    chart.valueAxis.strokeColor = None
    chart.valueAxis.gridStrokeColor, chart.valueAxis.visibleGrid = LINE, True
    chart.valueAxis.labelTextFormat = lambda v: f"{v:,.0f}"
    for labels in (chart.categoryAxis.labels, chart.valueAxis.labels):
        labels.fontName, labels.fontSize, labels.fillColor = "Body", 7, MUTED
    chart.barSpacing, chart.groupSpacing = 1, 12
    for i, (_, name, color) in enumerate(SERIES):
        chart.bars[i].fillColor, chart.bars[i].strokeColor = color, None
        drawing.add(Rect(48 + i * 80, 156, 8, 8, fillColor=color, strokeColor=None))
        drawing.add(String(60 + i * 80, 156.5, name, fontName="Body", fontSize=8, fillColor=INK))
    drawing.add(chart)
    return drawing


def build_pdf(user: User, month: dt.date, data: dict, entries: list[tuple]) -> bytes:
    def money(value) -> str:
        return format_money(value, user.currency)

    totals = data["totals"]
    tiles = Table(
        [[Paragraph(label, SMALL) for label in ("Income", "Expenses", "Saved", "Change in balance")],
         [Paragraph(f"<font name='Bold' size='13'>{money(totals[k])}</font>", BODY) for k in ("income", "expenses", "savings", "balance")]],
        colWidths=[WIDTH / 4] * 4,
    )
    tiles.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PANEL), ("LINEAFTER", (0, 0), (-2, -1), 4, white),
        ("LEFTPADDING", (0, 0), (-1, -1), 10), ("TOPPADDING", (0, 0), (-1, 0), 9), ("BOTTOMPADDING", (0, 1), (-1, 1), 12),
    ]))
    story = [
        Paragraph(f"{month:%B %Y} report", TITLE),
        Paragraph(f"Prepared for {escape(user.name)} on {today():%d %b %Y}", SMALL),
        Spacer(1, 12), tiles,
    ]
    if data["summary"]:
        story += [Paragraph("Summary", HEADING), *[Paragraph(escape(line), BODY) for line in data["summary"]]]
    story.append(KeepTogether([Paragraph("Last six months", HEADING), _comparison_chart(data["series"])]))

    spent = [c for c in data["by_category"] if c["amount"]]
    if spent:
        limits = {c["category"]: c["amount"] for c in (data["budget"] or {}).get("categories", [])}
        rows = [
            [c["category"], money(c["amount"]), f"{c['amount'] / totals['expenses'] * 100:.0f}%",
             money(limits[c["category"]]) if c["category"] in limits else "Not set"]
            for c in sorted(spent, key=lambda c: -c["amount"])
        ]
        story.append(KeepTogether([Paragraph("Spending by category", HEADING), _table(["Category", "Spent", "Share", "Budget"], rows, [.4, .22, .16, .22], 1)]))
    if data["goals"]:
        rows = [[g["name"], money(g["saved"]), money(g["target_amount"]), f"{g['percent']:.0f}%"] for g in data["goals"]]
        story.append(KeepTogether([Paragraph("Savings goals today", HEADING), _table(["Goal", "Saved", "Target", "Done"], rows, [.4, .22, .22, .16], 1)]))
    story.append(Paragraph("Transactions", HEADING))
    if entries:
        rows = [[f"{d:%d %b}", kind, title, label, money(amount)] for d, kind, title, label, amount, _ in entries]
        story.append(_table(["Date", "Type", "Title", "Category", "Amount"], rows, [.11, .17, .31, .22, .19], 4))
    else:
        story.append(Paragraph("Nothing was recorded this month.", BODY))

    def footer(canvas, doc):
        canvas.setFont("Body", 7)
        canvas.setFillColor(MUTED)
        canvas.drawString(18 * mm, 10 * mm, "Student Budget Planner")
        canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {doc.page}")

    out = io.BytesIO()
    SimpleDocTemplate(
        out, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=18 * mm,
        title=f"Budget report {month:%B %Y}", author=user.name,
    ).build(story, onFirstPage=footer, onLaterPages=footer)
    return out.getvalue()
