def format_inr(amount, include_symbol=True):
    """Format a numeric amount using the Indian numbering system (lakhs/crores)."""
    try:
        num = round(float(amount or 0))
    except (TypeError, ValueError):
        num = 0

    sign = "-" if num < 0 else ""
    s = str(abs(num))
    if len(s) > 3:
        last_three = s[-3:]
        rest = s[:-3]
        parts = []
        while len(rest) > 2:
            parts.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.insert(0, rest)
        formatted = ",".join(parts) + "," + last_three
    else:
        formatted = s

    prefix = "₹" if include_symbol else "Rs. "
    return f"{sign}{prefix}{formatted}"
