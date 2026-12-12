import json,unittest
from pydantic import ValidationError
from reit_poc import disclosure_events as de
from reit_poc.schema import DisclosureEvent

class DisclosureEvents(unittest.TestCase):
    def test_stored_file_matches_regeneration_from_snapshot(self):
        expected=de.structure(json.loads(de.SNAPSHOT.read_text()))
        self.assertEqual(json.loads(de.OUTPUT.read_text()),expected)
        self.assertEqual(len(expected['events']),4)
        self.assertTrue(all(e['stage']=='RESOLVED' and e['executed_on'] is None and e['missing']['executed_on']=='NOT_DISCLOSED'
            for e in expected['events']))

    def test_type_rules_keep_unknown_titles_as_other(self):
        self.assertEqual(de.event_type('현금배당 결의의 건'),'DIVIDEND')
        self.assertEqual(de.event_type('기존 대출 리파이낸싱 승인의 건'),'LOAN_REFINANCE')
        self.assertEqual(de.event_type('제17기 위탁보수 지급 승인의 건'),'OTHER')
        self.assertEqual(de.event_type('배당을 위한 신규 차입 승인의 건'),'OTHER')

    def test_unknown_decision_is_not_marked_resolved(self):
        row={'disclosure_number':1,'source_item_index':0,'agenda_number':2,'agenda_title':'정관 변경의 건','original_decision':'',
             'published_at':'2026-01-02','source_url':'https://example.invalid/synthetic','evidence_field':'$.data[0].mtr'}
        event=de.structure({'captured_at':'2026-01-02T00:00:00Z','events':[row]})['events'][0]
        self.assertEqual((event['stage'],event['event_type'],event['agenda_no']),('UNCONFIRMED','ARTICLES_AMENDMENT',2))
        self.assertNotIn('agenda_no',event['missing'])

    def test_empty_values_need_reasons_and_execution_needs_a_date(self):
        event=json.loads(de.OUTPUT.read_text())['events'][0]
        with self.assertRaises(ValidationError):DisclosureEvent(**{**event,'missing':{}})
        with self.assertRaises(ValidationError):DisclosureEvent(**{**event,'stage':'EXECUTED'})
        with self.assertRaises(ValidationError):DisclosureEvent(**{**event,'event_type':'GUESS'})
