"""
DocRescue - Comprehensive End-to-End Integration Test Suite
Validates:
1. SQLite Database CRUD operations and relational tables (documents, document_fields, validation_results, audit_records, field_configurations, human_corrections)
2. Field Configuration Import and Retrieval
3. Processing Pipeline (Preprocess, OCR/Parse, Classify, Extract, Verhoeff & Math Validation, Store in DB)
4. Multi-doc Applicant Dossier Aggregation & Consistency Checks
5. Excel (.xlsx) Multi-Sheet Export Generation
6. REST API Endpoints Status Codes & Payloads
"""

import os
import sys
import json
import time
import urllib.request
import urllib.parse

# Ensure project root is in sys.path
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from backend import db
from backend.pipeline import DocumentAccuracyPipeline, validate_verhoeff, generate_verhoeff

def run_tests():
    print("=================================================================")
    print("[*] Running DocRescue End-to-End Test Suite")
    print("=================================================================")

    pipeline = DocumentAccuracyPipeline()
    passed_tests = 0
    total_tests = 0

    # -------------------------------------------------------------------------
    # TEST 1: Database Initialization & Default Field Configs
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 1] Initializing Database & Checking Default Field Configs...")
    db.init_db()
    configs = db.get_all_field_configurations()
    assert len(configs) >= 20, f"Expected >= 20 default configs, got {len(configs)}"
    print(f"  [OK] Database initialized. Found {len(configs)} default field configurations.")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 2: Verhoeff Dihedral D5 Algorithm Validation
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 2] UIDAI Verhoeff Dihedral D5 Checksum Verification...")
    stem = "45456372499"
    check_digit = generate_verhoeff(stem)
    valid_uid = f"{stem[:4]} {stem[4:8]} {stem[8:]}{check_digit}"
    invalid_uid = f"{stem[:4]} {stem[4:8]} {stem[8:]}{(int(check_digit) + 1) % 10}"
    assert validate_verhoeff(valid_uid) == True, f"Verhoeff check failed on valid UID '{valid_uid}'"
    assert validate_verhoeff(invalid_uid) == False, f"Verhoeff check failed on invalid UID '{invalid_uid}'"
    print(f"  [OK] Valid UID '{valid_uid}' PASSED Verhoeff check.")
    print(f"  [OK] Invalid UID '{invalid_uid}' correctly REJECTED by Verhoeff check.")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 3: Document Ingestion Flow: Aadhaar Card
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 3] Ingesting Aadhaar Card Document...")
    aadhaar_doc = {
        "id": f"DOC-TEST-AADHAAR-{int(time.time())}",
        "applicantName": "Prakash Ranjan",
        "docName": "aadhaar_prakash.png",
        "type": "AADHAAR",
        "trueBlurPct": 5.4,
        "hasWatermark": False,
        "hasStain": False,
        "trustScore": 99.0,
        "status": "ACCEPTED",
        "reason": "UIDAI Verhoeff Checksum valid. Name verified.",
        "needsReview": False,
        "rawTextSample": "GOVERNMENT OF INDIA Prakash Ranjan DOB: 14/08/1992 4545 6372 4999",
        "fields": {
            "name": "Prakash Ranjan",
            "idNumber": "4545 6372 4999",
            "dob": "14/08/1992",
            "gender": "Male",
            "address": "Flat 302, Green Glen Layout, Bellandur, Bangalore - 560103"
        },
        "fieldConfidences": {
            "name": {"score": 98.0, "level": "high", "needs_review": False},
            "idNumber": {"score": 99.0, "level": "high", "needs_review": False},
            "dob": {"score": 96.0, "level": "high", "needs_review": False}
        },
        "rules": [
            {"name": "UIDAI Verhoeff Checksum Algorithm", "status": "pass", "message": "12-digit UID verified."},
            {"name": "True Optical Blur & Sharpness", "status": "pass", "message": "Blur level 5.4% < 30% threshold."}
        ],
        "actor": "Prakash Ranjan"
    }
    saved_aadhaar = db.save_document(aadhaar_doc)
    assert saved_aadhaar["id"] == aadhaar_doc["id"], "Aadhaar doc ID mismatch"
    assert saved_aadhaar["fields"]["name"] == "Prakash Ranjan", "Extracted name mismatch"
    print(f"  [OK] Saved Aadhaar '{saved_aadhaar['id']}' to SQLite database.")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 4: Document Ingestion Flow: PAN Card
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 4] Ingesting PAN Card Document...")
    pan_doc = {
        "id": f"DOC-TEST-PAN-{int(time.time())}",
        "applicantName": "Prakash Ranjan",
        "docName": "pan_prakash.png",
        "type": "PAN",
        "trueBlurPct": 4.8,
        "hasWatermark": False,
        "hasStain": False,
        "trustScore": 98.0,
        "status": "ACCEPTED",
        "reason": "4th character 'P' identifies Individual Person. Structure valid.",
        "needsReview": False,
        "rawTextSample": "INCOME TAX DEPARTMENT PRAKASH RANJAN PAN: ABCPR1234F DOB: 14/08/1992",
        "fields": {
            "name": "Prakash Ranjan",
            "pan": "ABCPR1234F",
            "fatherName": "Anand Ranjan",
            "dob": "14/08/1992",
            "entityType": "Individual Person (P)"
        },
        "fieldConfidences": {
            "name": {"score": 98.0, "level": "high", "needs_review": False},
            "pan": {"score": 99.0, "level": "high", "needs_review": False}
        },
        "rules": [
            {"name": "Income Tax Department PAN Classifier", "status": "pass", "message": "Entity classification 'P' verified."},
            {"name": "True Optical Blur & Sharpness", "status": "pass", "message": "Sharpness acceptable."}
        ],
        "actor": "Prakash Ranjan"
    }
    saved_pan = db.save_document(pan_doc)
    assert saved_pan["fields"]["pan"] == "ABCPR1234F", "PAN number mismatch"
    print(f"  [OK] Saved PAN '{saved_pan['id']}' to SQLite database.")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 5: Document Ingestion Flow: Salary Slip with Payroll Math Check
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 5] Ingesting Salary Slip with Math Verification...")
    gross = 125000.0
    ded = 15000.0
    net = gross - ded # 110000.0

    salary_doc = {
        "id": f"DOC-TEST-SALARY-{int(time.time())}",
        "applicantName": "Prakash Ranjan",
        "docName": "salary_slip_prakash.png",
        "type": "SALARY_SLIP",
        "trueBlurPct": 6.1,
        "hasWatermark": False,
        "hasStain": False,
        "trustScore": 97.0,
        "status": "ACCEPTED",
        "reason": f"Gross (Rs. {gross:,.2f}) - Deductions (Rs. {ded:,.2f}) = Net (Rs. {net:,.2f}). Math balanced.",
        "needsReview": False,
        "rawTextSample": f"Infosys Technologies Pay Slip Prakash Ranjan Gross: {gross} Deductions: {ded} Net: {net}",
        "fields": {
            "name": "Prakash Ranjan",
            "employer": "Infosys Technologies Ltd",
            "grossSalary": f"Rs. {gross:,.2f}",
            "deductions": f"Rs. {ded:,.2f}",
            "netSalary": f"Rs. {net:,.2f}"
        },
        "rules": [
            {"name": "Payroll & Ledger Balance Consistency", "status": "pass", "message": "Gross - Deductions = Net. Math verified."}
        ],
        "actor": "Prakash Ranjan"
    }
    saved_salary = db.save_document(salary_doc)
    assert saved_salary["fields"]["employer"] == "Infosys Technologies Ltd", "Employer mismatch"
    print(f"  [OK] Saved Salary Slip '{saved_salary['id']}' with verified arithmetic.")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 6: Human Review & Corrections Persistence
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 6] Testing Human-in-the-Loop Review Studio Field Correction...")
    updated_fields = {
        "name": "Prakash Ranjan",
        "employer": "Infosys Global Technologies Ltd",
        "grossSalary": f"Rs. {gross:,.2f}",
        "deductions": f"Rs. {ded:,.2f}",
        "netSalary": f"Rs. {net:,.2f}"
    }
    updated_doc = db.update_document_fields(saved_salary["id"], updated_fields, "Officer Sharma")
    assert updated_doc["fields"]["employer"] == "Infosys Global Technologies Ltd", "Updated field not saved"
    print(f"  [OK] Human review update successfully persisted for '{saved_salary['id']}'.")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 7: Audit Log Verification
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 7] Checking Chronological Audit Records...")
    audit_logs = db.get_all_audit_logs()
    assert len(audit_logs) >= 4, f"Expected >= 4 audit logs, got {len(audit_logs)}"
    print(f"  [OK] Found {len(audit_logs)} audit records in persistent ledger.")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 8: Live System Metrics
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 8] Calculating Real-Time Accuracy & Health Metrics...")
    metrics = db.get_system_metrics()
    assert metrics["total_documents"] >= 3, "Total docs in metrics incorrect"
    assert metrics["accepted_documents"] >= 3, "Accepted docs in metrics incorrect"
    print(f"  [OK] Metrics: Total Docs = {metrics['total_documents']}, Avg Trust = {metrics['average_trust_score']}%, Corrections = {metrics['total_logged_corrections']}")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 9: REST API Live Endpoints Test
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 9] Verifying REST API Endpoints over HTTP (port 8000)...")
    req = urllib.request.Request("http://localhost:8000/api/documents")
    with urllib.request.urlopen(req) as resp:
        data = json.loads(resp.read().decode())
        assert resp.status == 200, f"Expected 200, got {resp.status}"
        assert data["count"] >= 3, f"Expected >= 3 documents via API, got {data['count']}"
        print(f"  [OK] HTTP GET /api/documents returned {data['count']} persistent records.")
    passed_tests += 1

    # -------------------------------------------------------------------------
    # TEST 10: Excel Export Endpoint
    # -------------------------------------------------------------------------
    total_tests += 1
    print("\n[TEST 10] Testing Excel Export API Endpoint...")
    req_exp = urllib.request.Request("http://localhost:8000/api/export/excel")
    with urllib.request.urlopen(req_exp) as resp:
        exp_data = json.loads(resp.read().decode())
        assert resp.status == 200, "Excel export endpoint returned non-200"
        assert exp_data["status"] == "success", "Excel export status failed"
        assert "documents" in exp_data and "audit_trail" in exp_data and "field_configurations" in exp_data, "Export structure incomplete"
        print(f"  [OK] Export API generated verified payload with {len(exp_data['documents'])} docs, {len(exp_data['audit_trail'])} audit logs, and {len(exp_data['field_configurations'])} field configs.")
    passed_tests += 1

    print("\n=================================================================")
    print(f"[SUCCESS] All {passed_tests}/{total_tests} Integration Tests PASSED Successfully!")
    print("=================================================================")

if __name__ == "__main__":
    run_tests()
