"""
DocRescue - High-Performance Standalone API & Persistent Database Server
Zero external dependencies required (uses built-in http.server, sqlite3, json, cgi, urllib).
Provides complete REST API endpoints for document storage, field extraction, audit trails,
field configuration import, metrics, and Excel/CSV exporting.
"""

import os
import sys
import json
import time
import urllib.parse
from typing import Any, Dict, List, Optional
from http.server import HTTPServer, BaseHTTPRequestHandler

# Import local db module
from . import db

PORT = 8000

class DocRescueHTTPHandler(BaseHTTPRequestHandler):

    def _set_cors_headers(self, content_type="application/json"):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With")
        self.send_header("Content-Type", content_type)

    def do_OPTIONS(self):
        self.send_response(200)
        self._set_cors_headers()
        self.end_headers()

    def _send_json(self, status_code: int, data: Any):
        self.send_response(status_code)
        self._set_cors_headers("application/json")
        self.end_headers()
        self.wfile.write(json.dumps(data, indent=2).encode("utf-8"))

    def _send_error_json(self, status_code: int, message: str):
        self._send_json(status_code, {"status": "error", "message": message})

    def _read_body_json(self) -> Dict[str, Any]:
        content_length = int(self.headers.get("Content-Length", 0))
        if content_length == 0:
            return {}
        body = self.rfile.read(content_length).decode("utf-8")
        try:
            return json.loads(body)
        except Exception:
            return {}

    # =========================================================================
    # GET Handlers
    # =========================================================================
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/")
        if not path:
            path = "/"

        # 1. API Root Info
        if path in ["", "/"]:
            self._send_json(200, {
                "service": "DocRescue Financial Document Verification API",
                "version": "2.1.0",
                "database": "Persistent SQLite (docrescue.db)",
                "status": "Online",
                "endpoints": [
                    "GET /api/documents",
                    "GET /api/documents/{id}",
                    "POST /api/documents",
                    "PUT /api/documents/{id}",
                    "DELETE /api/documents/{id}",
                    "GET /api/audit-logs",
                    "POST /api/audit-logs",
                    "GET /api/field-configs",
                    "POST /api/field-configs/import",
                    "GET /api/metrics",
                    "GET /api/export/excel"
                ]
            })

        # 2. Get All Documents
        elif path == "/api/documents":
            docs = db.get_all_documents()
            self._send_json(200, {"count": len(docs), "documents": docs})

        # 3. Get Single Document by ID
        elif path.startswith("/api/documents/"):
            doc_id = path.split("/api/documents/")[1]
            doc = db.get_document_by_id(doc_id)
            if doc:
                self._send_json(200, doc)
            else:
                self._send_error_json(404, f"Document '{doc_id}' not found.")

        # 4. Get Audit Logs
        elif path == "/api/audit-logs":
            logs = db.get_all_audit_logs()
            self._send_json(200, {"count": len(logs), "audit_logs": logs})

        # 5. Get Field Configurations
        elif path == "/api/field-configs":
            configs = db.get_all_field_configurations()
            self._send_json(200, {"count": len(configs), "configs": configs})

        # 6. Get Metrics
        elif path in ["/metrics", "/api/metrics"]:
            metrics = db.get_system_metrics()
            self._send_json(200, metrics)

        # 7. Few-Shot Dataset Export
        elif path in ["/few-shot-dataset", "/api/few-shot-dataset"]:
            conn = db.get_db_connection()
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM human_corrections ORDER BY timestamp DESC")
            rows = [dict(r) for r in cursor.fetchall()]
            conn.close()
            self._send_json(200, {"total_records": len(rows), "few_shot_pairs": rows})

        # 8. Database Excel / JSON Export
        elif path == "/api/export/excel":
            docs = db.get_all_documents()
            audit_logs = db.get_all_audit_logs()
            configs = db.get_all_field_configurations()

            # Return structured export package
            self._send_json(200, {
                "status": "success",
                "export_timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
                "total_documents": len(docs),
                "documents": docs,
                "audit_trail": audit_logs,
                "field_configurations": configs
            })

        else:
            # Check for static file in workspace root
            workspace_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            clean_rel_path = parsed.path.lstrip("/").replace("/", os.sep)
            if not clean_rel_path or clean_rel_path == "":
                clean_rel_path = "index.html"
            file_path = os.path.join(workspace_dir, clean_rel_path)

            if os.path.isfile(file_path):
                ext = os.path.splitext(file_path)[1].lower()
                mime_map = {
                    ".html": "text/html; charset=utf-8",
                    ".css": "text/css; charset=utf-8",
                    ".js": "application/javascript; charset=utf-8",
                    ".json": "application/json; charset=utf-8",
                    ".png": "image/png",
                    ".jpg": "image/jpeg",
                    ".jpeg": "image/jpeg",
                    ".svg": "image/svg+xml",
                    ".webp": "image/webp",
                    ".ico": "image/x-icon"
                }
                content_type = mime_map.get(ext, "application/octet-stream")
                try:
                    with open(file_path, "rb") as f:
                        file_data = f.read()
                    self.send_response(200)
                    self._set_cors_headers(content_type)
                    self.send_header("Content-Length", str(len(file_data)))
                    self.end_headers()
                    self.wfile.write(file_data)
                    return
                except Exception as e:
                    self._send_error_json(500, f"Error reading static file: {str(e)}")
                    return

            self._send_error_json(404, f"Endpoint '{path}' not found.")

    # =========================================================================
    # POST Handlers
    # =========================================================================
    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/")

        # 1. Store Ingested / Processed Document
        if path == "/api/documents":
            doc_data = self._read_body_json()
            if not doc_data.get("docName") and not doc_data.get("doc_name"):
                self._send_error_json(400, "Missing required 'docName' property.")
                return

            saved_doc = db.save_document(doc_data)
            self._send_json(200, {
                "status": "success",
                "message": f"Document '{saved_doc['docName']}' saved to persistent database.",
                "document": saved_doc
            })

        # 2. Add Audit Log
        elif path == "/api/audit-logs":
            log_data = self._read_body_json()
            db.add_audit_entry(
                action=log_data.get("action", "USER_ACTION"),
                details=log_data.get("details", ""),
                doc_id=log_data.get("doc_id"),
                actor=log_data.get("actor", "User")
            )
            self._send_json(200, {"status": "success", "message": "Audit record saved."})

        # 3. Import Field Configurations
        elif path == "/api/field-configs/import":
            req_data = self._read_body_json()
            configs_list = req_data.get("configs", req_data if isinstance(req_data, list) else [])
            count = db.save_field_configurations(configs_list)
            self._send_json(200, {
                "status": "success",
                "message": f"Imported {count} field configurations.",
                "imported_count": count
            })

        # 4. Human Correction Logging
        elif path.startswith("/corrections/") or path.startswith("/api/corrections/"):
            job_id = path.split("/")[-1]
            corr = self._read_body_json()
            try:
                conn = db.get_db_connection()
                conn.execute("""
                INSERT INTO human_corrections (doc_id, doc_name, doc_type, field_name, original_value, corrected_value, reviewer, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                """, (job_id, corr.get("doc_name", "Document"), corr.get("doc_type", "UNKNOWN"), corr.get("field", ""), corr.get("original_value", ""), corr.get("corrected_value", ""), corr.get("reviewer", "Human Reviewer")))
                conn.commit()
                conn.close()
                self._send_json(200, {"status": "success", "message": f"Correction for field '{corr.get('field')}' recorded."})
            except Exception as e:
                self._send_error_json(500, f"Error saving correction: {str(e)}")

        else:
            self._send_error_json(404, f"POST endpoint '{path}' not found.")

    # =========================================================================
    # PUT Handlers
    # =========================================================================
    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/")

        # 1. Update Document Fields (Review Studio Underwriter Correction)
        if path.startswith("/api/documents/"):
            doc_id = path.split("/api/documents/")[1]
            update_data = self._read_body_json()
            fields = update_data.get("fields", update_data)
            reviewer = update_data.get("reviewer", "Underwriter Reviewer")

            updated_doc = db.update_document_fields(doc_id, fields, reviewer)
            if updated_doc:
                self._send_json(200, {
                    "status": "success",
                    "message": f"Document '{doc_id}' updated and verified.",
                    "document": updated_doc
                })
            else:
                self._send_error_json(404, f"Document '{doc_id}' not found.")

        else:
            self._send_error_json(404, f"PUT endpoint '{path}' not found.")

    # =========================================================================
    # DELETE Handlers
    # =========================================================================
    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/")

        if path.startswith("/api/documents/"):
            doc_id = path.split("/api/documents/")[1]
            deleted = db.delete_document(doc_id)
            if deleted:
                self._send_json(200, {"status": "success", "message": f"Document '{doc_id}' deleted."})
            else:
                self._send_error_json(404, f"Document '{doc_id}' not found.")
        else:
            self._send_error_json(404, f"DELETE endpoint '{path}' not found.")

def run_server(port=PORT):
    server_address = ("", port)
    httpd = HTTPServer(server_address, DocRescueHTTPHandler)
    print(f"DocRescue Backend Database & REST Server running on http://localhost:{port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down DocRescue server.")
        httpd.server_close()

if __name__ == "__main__":
    p = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    run_server(p)
