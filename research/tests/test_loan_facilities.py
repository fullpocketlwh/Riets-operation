import json,unittest
from decimal import Decimal
from pydantic import ValidationError
from reit_poc import loan_facilities as lf
from reit_poc.schema import LoanFacility,LoanEvent

class LoanFacilities(unittest.TestCase):
    def setUp(self):self.stored=json.loads(lf.OUTPUT.read_text())

    def test_stored_file_matches_regeneration(self):
        self.assertEqual(self.stored,lf.structure(lf.load_samples()))

    def test_retail_seven_rows_match_the_quoted_table_row(self):
        retail=[f for f in self.stored['facilities'] if f['reit_listing_no']=='697']
        self.assertEqual(len(retail),7)
        for f in retail:
            cells=[c.strip() for c in f['quote'].split('|')]
            self.assertEqual(cells[1],f['lender_raw'])
            self.assertEqual(Decimal(cells[2].replace(',','')),Decimal(f['balance']))
            self.assertEqual(cells[4],f['rate_percent']+'%')
            self.assertEqual((cells[6],cells[7]),(f['drawn_on'].replace('-','.'),f['maturity_on'].replace('-','.')))
        self.assertEqual(sum(Decimal(f['balance']) for f in retail),Decimal('80200'))
        self.assertEqual([f['rate_type'] for f in retail].count('FLOATING'),1)
        self.assertIn('단위농협',[f['lender_name'] for f in retail])

    def test_balance_is_not_treated_as_committed_amount(self):
        for f in self.stored['facilities']:
            self.assertIsNone(f['committed_amount'])
            self.assertEqual(f['missing']['committed_amount'],'NOT_DISCLOSED')

    def test_homaesil_keeps_maturity_window_without_a_date_and_has_no_event(self):
        rows=[f for f in self.stored['facilities'] if f['reit_listing_no']=='141']
        self.assertEqual(sum(Decimal(f['balance']) for f in rows),Decimal('153900'))
        self.assertTrue(all(f['maturity_on'] is None and f['maturity_window'] for f in rows))
        ids={f['facility_id'] for f in rows}
        self.assertFalse([e for e in self.stored['events'] if e['facility_id'] in ids])

    def test_empty_values_need_reasons(self):
        f=self.stored['facilities'][0]
        with self.assertRaises(ValidationError):LoanFacility(**{**f,'missing':{}})
        with self.assertRaises(ValidationError):LoanFacility(**{**f,'maturity_on':None,'maturity_window':None,
            'missing':{**f['missing'],'maturity_on':'NOT_IN_SOURCE'}})
        e=self.stored['events'][0]
        with self.assertRaises(ValidationError):LoanEvent(**{**e,'missing':{}})
