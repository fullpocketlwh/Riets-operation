"""SYNTHETIC HTTP fixtures; never evidence of successful official API calls."""
import os,unittest,json
from unittest.mock import Mock,MagicMock,patch
import requests
from reit_poc.public_web import PublicWeb
from reit_poc.official_api import APIError, OfficialAPI
from reit_poc.api_sample import sample_records
from reit_poc.market_detail import _fetch_detail
from reit_poc.transport import FetchError,Client
class ClientTests(unittest.TestCase):
 def test_empty_investment_report_response_with_zero_page_metadata(self):
  with patch('reit_poc.market_detail._client') as client:
   client.query.return_value={'data':{'total':0.0,'list':None,'pageNum':0.0,'pageSize':0.0}}
   result=_fetch_detail(1193,'reports',False,-1,1)
  self.assertEqual(result['records'],[])
  self.assertEqual(result['total'],0)
  self.assertTrue(result['source_url'].endswith('no=1193'))
 def test_observed_public_envelope_and_bounded_page(self):
  c=Mock();c.post_json.return_value={'body':b'{"code":"SCC","data":{"list":[]}}'}
  web=PublicWeb(c);web.list_page('investment_reports',{'pageNum':1,'pageSize':10})
  body=c.post_json.call_args.args[1]
  self.assertIsNone(body['token']);self.assertEqual(json.loads(body['data']),{'pageNum':1,'pageSize':10})
  with self.assertRaises(ValueError):web.list_page('investment_reports',{'pageNum':2})
 def test_api_missing_key_never_requests(self):
  c=Mock()
  with patch.dict(os.environ,{},clear=True),self.assertRaisesRegex(FetchError,'MISSING_DATA_GO_KR_SERVICE_KEY'):
   OfficialAPI(c).get_page('reits_api_docs','getReitsCmpnyList')
  c.get.assert_not_called()
 def test_api_unknown_operation_never_requests(self):
  c=Mock()
  with self.assertRaises(ValueError):OfficialAPI(c).get_page('reits_api_docs','SYNTHETIC_NOT_AN_OPERATION')
  c.get.assert_not_called()
 def test_api_200_error_is_not_success(self):
  c=MagicMock();r=c.get.return_value.__enter__.return_value;r.status_code=200;r.iter_content.return_value=[b'{"header":{"resultCode":"30"}}']
  with patch.dict(os.environ,{'DATA_GO_KR_SERVICE_KEY':'SYNTHETIC_TEST_ONLY'}),self.assertRaisesRegex(FetchError,'API_RESULT_NOT_SUCCESS'):
   OfficialAPI(c).get_page('reits_api_docs','getReitsCmpnyList')
 def test_partial_response_is_not_a_valid_document(self):
  c=Mock();c.headers={};r=c.get.return_value;r.status_code=200;r.headers={};r.__enter__=Mock(return_value=r);r.__exit__=Mock(return_value=False);r.iter_content.side_effect=requests.exceptions.ChunkedEncodingError('SYNTHETIC')
  with self.assertRaisesRegex(FetchError,'INCOMPLETE_RESPONSE'):Client(c,0).get('https://reits.molit.go.kr/')
 def test_gateway_400_preserves_only_numeric_result_code(self):
  c=MagicMock();r=c.get.return_value.__enter__.return_value;r.status_code=400
  r.iter_content.return_value=[b'{"OpenAPI_ServiceResponse":{"cmmMsgHeader":{"returnReasonCode":"10"}}}']
  with patch.dict(os.environ,{'DATA_GO_KR_SERVICE_KEY':'SYNTHETIC_TEST_ONLY'}),self.assertRaises(APIError) as failure:
   OfficialAPI(c).get_page('reits_api_docs','getReitsCmpnyList')
  self.assertEqual((failure.exception.status,failure.exception.result_code),(400,'10'))
 def test_documented_item_and_zero_are_preserved_without_contact_fields(self):
  body={'body':{'totalCount':41,'items':{'item':{'reitsNo':2,'reitsNm':'SYNTHETIC','ratio':0,'cmpnyTelNo':'SYNTHETIC_CONTACT'}}}}
  self.assertEqual(sample_records(body,('reitsNo','reitsNm','ratio')),
                   ([{'reitsNo':2,'reitsNm':'SYNTHETIC','ratio':0}],41))
