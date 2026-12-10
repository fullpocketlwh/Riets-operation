from pathlib import Path
import hashlib
import fitz
from .probe import timestamp,write_json
from .transport import FetchError,safe_url

def verify_pdf(body):
    if not body.lstrip().startswith(b'%PDF-'):raise FetchError('NOT_A_PDF')
    try:
        with fitz.open(stream=body,filetype='pdf') as doc:
            if doc.needs_pass:raise FetchError('ENCRYPTED_PDF')
            if not doc.page_count:raise FetchError('EMPTY_PDF')
            return {'page_count':doc.page_count,'mime_type':'application/pdf'}
    except FetchError:raise
    except Exception:raise FetchError('INVALID_PDF') from None

def download_pdf(client,url,directory,document_type):
    """Accept only an observed official document URL; never synthesize file IDs."""
    response=client.get(url,max_bytes=30*1024*1024)
    body=response['body'];verified=verify_pdf(body);sha=hashlib.sha256(body).hexdigest()
    directory=Path(directory);blob=directory/'blobs'/(sha+'.pdf');blob.parent.mkdir(parents=True,exist_ok=True)
    if not blob.exists():
        with blob.open('xb') as f:f.write(body)
    elif hashlib.sha256(blob.read_bytes()).hexdigest()!=sha:raise FetchError('ARCHIVE_INTEGRITY_FAILURE')
    record={'source_url':safe_url(url),'final_url':response['final_url'],'sha256':sha,
        'downloaded_at':timestamp(),'document_type':document_type,'file_size':len(body),
        'original_filename':None,'reit_official_id':None,'amc_official_id':None,
        'disclosure_date':None,'period_end':None,'correction_of':None,
        'path':str(blob.resolve()),'status':'DOWNLOADED','parsing_status':'UNVERIFIED',**verified}
    # Receipt is separate from blob: preserve repeats, corrections and URL changes.
    from uuid import uuid4
    write_json(directory/'receipts'/(uuid4().hex+'.json'),record)
    return record
