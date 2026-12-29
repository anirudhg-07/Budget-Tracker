from decimal import ROUND_HALF_UP, Decimal

SYMBOLS = {"INR": "₹", "USD": "$", "EUR": "€", "GBP": "£", "AED": "AED ", "SGD": "S$", "AUD": "A$", "CAD": "C$"}
ZERO = Decimal("0.00")


def format_money(amount: Decimal, currency: str) -> str:
    value = Decimal(amount).quantize(Decimal("0.01"), ROUND_HALF_UP)
    whole, cents = f"{abs(value):.2f}".split(".")
    if currency == "INR" and len(whole) > 3:  # 12,34,567
        head, tail = whole[:-3], whole[-3:]
        groups = []
        while head:
            groups.insert(0, head[-2:])
            head = head[:-2]
        whole = ",".join([*groups, tail])
    elif currency != "INR":
        whole = f"{int(whole):,}"
    return f"{'-' if value < 0 else ''}{SYMBOLS.get(currency, '')}{whole}{'' if cents == '00' else '.' + cents}"
