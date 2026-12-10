"""Real official sample checks against values visually reviewed on PDF pages 2/14/30.
These tests skip explicitly when the real document is unavailable; synthetic PDFs cannot satisfy them.
"""
import unittest,json,hashlib
from pathlib import Path
from decimal import Decimal
from reit_poc.probe import ROOT
from reit_poc.structured import extract_structured
PATH=ROOT/'research'/'data'/'retail-report-extraction.json'
@unittest.skipUnless(PATH.exists(),'Real official report not available')
class ActualSample(unittest.TestCase):
 def setUp(self):self.result=extract_structured(json.loads(PATH.read_text()))
 def test_manually_reviewed_balance_values_and_period(self):
  self.assertEqual(self.result['document_sha256'],'45db713065c264e41a4af3d5c0e0e0f92a7bb97c1a952d6ccebed7824b027c80')
  vals={x['standard_account']:x for x in self.result['financial_facts'] if x['standard_account']}
  self.assertEqual(vals['total_assets']['value'],'126226017312');self.assertEqual(vals['total_liabilities']['value'],'95205401720');self.assertEqual(vals['total_equity']['value'],'31020615592')
  self.assertEqual(vals['total_assets']['page'],30);self.assertEqual(vals['total_assets']['asof'],'2026-09-30');self.assertIsNone(vals['total_assets']['statement_scope'])
  self.assertEqual(self.result['checks'][0]['status'],'VERIFIED')
 def test_manually_reviewed_loan_terms(self):
  loans=self.result['loans'];self.assertEqual(len(loans),7);self.assertEqual(sum(Decimal(x['reported_balance']) for x in loans),Decimal('80200'))
  self.assertEqual(loans[0]['lender'],'우리은행');self.assertEqual(loans[0]['rate_percent'],'6.11');self.assertEqual(loans[0]['matures_at'],'2027-07-23')
  self.assertTrue(all(x['page']==14 for x in loans));self.assertTrue(all(x['actual_fee'] is None for x in loans))
 def test_unreviewed_contracts_and_scan_pages_not_fabricated(self):
  self.assertEqual(self.result['management_contracts'],[]);self.assertIn('UNVERIFIED',self.result['management_contracts_status']);self.assertEqual(self.result['ocr_pages'],list(range(40,50)))
