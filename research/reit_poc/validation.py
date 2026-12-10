from decimal import Decimal

def balance_sheet(assets,liabilities,equity,*,unit=None,period=None,scope=None,tolerance='0'):
    """Unknown inputs/contexts never become zero or PASS."""
    if any(v is None for v in (assets,liabilities,equity,unit,period,scope)):
        return {'status':'UNVERIFIED','reason':'Missing value, unit, period or consolidation scope'}
    difference=Decimal(str(assets))-Decimal(str(liabilities))-Decimal(str(equity))
    limit=Decimal(str(tolerance))
    if limit<0:raise ValueError('Tolerance must be nonnegative')
    return {'status':'VERIFIED' if abs(difference)<=limit else 'FAILED','difference':str(difference),
        'tolerance':str(limit),'unit':unit,'period':period,'scope':scope,
        'check':'assets = liabilities + equity; arithmetic only, not source verification'}
