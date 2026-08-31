"""
DocRescue - Backend Server Launcher
Starts the persistent SQLite database & REST API server on http://localhost:8000
"""

import sys
import os

# Add workspace directory to path
workspace_dir = os.path.dirname(os.path.abspath(__file__))
if workspace_dir not in sys.path:
    sys.path.insert(0, workspace_dir)

from backend.standalone_server import run_server

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print("=================================================================")
    print(f"[*] Starting DocRescue Persistent Backend Server on http://localhost:{port}")
    print("    Database: SQLite (backend/data/docrescue.db)")
    print("    Endpoints: /api/documents, /api/audit-logs, /api/field-configs, /api/export/excel")
    print("=================================================================")
    run_server(port)
