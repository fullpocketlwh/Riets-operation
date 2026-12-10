"""Optional local OCR for image-only pages. No external LLM or OCR API calls."""
from pathlib import Path
import tempfile,subprocess,os
import fitz

def ocr_image_pages(path,tessdata_dir,max_pages=4):
    pages=[]
    with fitz.open(path) as doc:
        pending=[i for i,p in enumerate(doc) if not p.get_text().strip()]
        for i in pending[:max_pages]:
            with tempfile.TemporaryDirectory() as temp:
                image=Path(temp)/'page.png';doc[i].get_pixmap(matrix=fitz.Matrix(2,2)).save(image)
                result=subprocess.run(['tesseract',str(image),'stdout','--tessdata-dir',str(tessdata_dir),'-l','kor+eng','--psm','3'],
                    text=True,capture_output=True,timeout=60,check=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'})
                pages.append({'page':i+1,'text':result.stdout,'method':'tesseract-local-kor-eng','validation_status':'REVIEW_REQUIRED'})
    return {'status':'PARTIAL','pages':pages,'remaining_pages':[i+1 for i in pending[max_pages:]],
        'warning':'OCR is not verbatim evidence. Verify names, amounts, agenda hierarchy and dates against page images.'}
