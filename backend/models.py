from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class LineItem(BaseModel):
    description: str
    qty: float = 1.0
    unit_price: float
    amount: float

class InvoiceSchema(BaseModel):
    vendor: str
    invoice_number: str
    date: str
    due_date: Optional[str] = None
    subtotal: float
    tax: float = 0.0
    discount: float = 0.0
    total: float
    currency: str = "$"
    line_items: List[LineItem] = []
    address: Optional[str] = None

class ReceiptSchema(BaseModel):
    vendor: str
    receipt_number: Optional[str] = None
    date: str
    subtotal: float
    tax: float = 0.0
    discount: float = 0.0
    total: float
    currency: str = "$"
    line_items: List[LineItem] = []
    address: Optional[str] = None

class AadhaarSchema(BaseModel):
    name: str
    id_number: str = Field(description="12-digit Aadhaar UID")
    dob: Optional[str] = None
    gender: Optional[str] = None
    care_of: Optional[str] = None
    address: Optional[str] = None

class PANSchema(BaseModel):
    name: str
    pan_number: str = Field(description="10-character PAN")
    father_name: Optional[str] = None
    dob: Optional[str] = None
    entity_type: Optional[str] = None

class BankStatementSchema(BaseModel):
    bank_name: str
    account_holder: str
    account_number: str
    opening_balance: float
    total_credits: float
    total_debits: float
    closing_balance: float
    ifsc: Optional[str] = None
    address: Optional[str] = None

class ITRSchema(BaseModel):
    assessee_name: str
    pan: str
    form: str = "SAHAJ ITR-1"
    assessment_year: str
    gross_total_income: float
    total_deductions: float
    taxable_income: float
    tax_payable: float
    address: Optional[str] = None

class CorrectionEntry(BaseModel):
    job_id: Optional[str] = None
    doc_name: Optional[str] = "Document"
    doc_type: Optional[str] = "UNKNOWN"
    field: str
    original_value: str = ""
    corrected_value: str
    reviewer: str = "Human Reviewer"
    timestamp: Optional[str] = None

class ValidationRule(BaseModel):
    name: str
    status: str = "pass"
    message: str = ""

class DocumentRecordCreate(BaseModel):
    id: Optional[str] = None
    applicantName: Optional[str] = "Applicant"
    docName: str
    type: str = "UNKNOWN"
    trueBlurPct: Optional[float] = 6.0
    hasWatermark: Optional[bool] = False
    hasStain: Optional[bool] = False
    trustScore: Optional[float] = 95.0
    status: Optional[str] = "ACCEPTED"
    reason: Optional[str] = ""
    needsReview: Optional[bool] = False
    rawTextSample: Optional[str] = ""
    imageDataUrl: Optional[str] = ""
    intermediateMarkdown: Optional[str] = ""
    ocrBoxes: Optional[List[Dict[str, Any]]] = []
    stageLatenciesMs: Optional[Dict[str, float]] = {}
    fields: Optional[Dict[str, Any]] = {}
    fieldConfidences: Optional[Dict[str, Dict[str, Any]]] = {}
    rules: Optional[List[Dict[str, str]]] = []
    actor: Optional[str] = "DocRescue Ingestion Engine"

class DocumentUpdateRequest(BaseModel):
    fields: Dict[str, Any]
    reviewer: Optional[str] = "Underwriter Reviewer"
    status: Optional[str] = "ACCEPTED"
    trustScore: Optional[float] = None
    reason: Optional[str] = None

class FieldConfigItem(BaseModel):
    doc_type: str
    field_key: str
    field_label: str
    regex_pattern: Optional[str] = ""
    is_required: Optional[bool] = True
    validation_type: Optional[str] = "text"

class FieldConfigImportRequest(BaseModel):
    configs: List[FieldConfigItem]

class AuditLogEntry(BaseModel):
    id: Optional[int] = None
    doc_id: Optional[str] = None
    action: str
    details: str
    actor: str = "System Engine"
    timestamp: Optional[str] = None

class VerificationResult(BaseModel):
    job_id: str
    doc_name: str
    doc_type: str
    trust_score: float
    status: str
    needs_review: bool
    intermediate_markdown: str
    fields: Dict[str, Any]
    field_confidences: Dict[str, Dict[str, Any]]
    rules: List[Dict[str, str]]
    stage_latencies_ms: Dict[str, float]
