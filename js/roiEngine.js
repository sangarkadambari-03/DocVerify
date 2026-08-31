/**
 * DocVerify - Document ROI & Viewfinder Optical Rectification Engine
 * Handles Canvas rendering, real uploaded image display, perspective cropping, and Adobe Scan filters
 */

const ROIEngine = (function () {

    /**
     * Renders a document onto a canvas.
     * @param {HTMLCanvasElement} canvas
     * @param {Object} docRecord
     * @param {Object} options { mode: 'raw' | 'cropped' | 'boxes', filter: 'auto' | 'magic' | 'grayscale' | 'original' }
     */
    function renderDocumentToCanvas(canvas, docRecord, options = {}) {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const mode = options.mode || 'cropped';
        const filter = options.filter || 'auto';

        const width = canvas.width;
        const height = canvas.height;

        ctx.clearRect(0, 0, width, height);

        // Check if docRecord has an uploaded image (Image element or DataURL)
        const hasUserImage = docRecord && (docRecord.imgElement || docRecord.imageDataUrl);

        if (hasUserImage) {
            renderUserImageToCanvas(ctx, canvas, docRecord, mode, filter);
            return;
        }

        // Otherwise fallback to synthetic document rendering
        if (mode === 'raw') {
            renderDeskBackground(ctx, width, height);

            ctx.save();
            ctx.translate(width * 0.5, height * 0.5);
            ctx.rotate(-0.04);
            ctx.translate(-width * 0.42, -height * 0.42);

            ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
            ctx.shadowBlur = 16;
            ctx.shadowOffsetX = 6;
            ctx.shadowOffsetY = 10;

            renderDocumentContent(ctx, docRecord, width * 0.84, height * 0.84, false);
            ctx.restore();

            renderRawNoiseAndWatermark(ctx, width, height, docRecord);
        } else {
            renderDocumentContent(ctx, docRecord, width, height, true);

            if (filter !== 'original') {
                applyFilterToCanvas(ctx, width, height, filter);
            }

            if (mode === 'boxes') {
                renderBoundingBoxes(ctx, width, height, docRecord);
            }
        }
    }

    /**
     * Renders a real user-uploaded image onto the canvas with scaling, desk noise (for raw mode), and filters.
     */
    function renderUserImageToCanvas(ctx, canvas, docRecord, mode, filter) {
        const width = canvas.width;
        const height = canvas.height;

        const drawImg = (img) => {
            if (mode === 'raw') {
                // Desk background
                renderDeskBackground(ctx, width, height);

                ctx.save();
                ctx.translate(width * 0.5, height * 0.5);
                ctx.rotate(-0.035);
                ctx.translate(-width * 0.42, -height * 0.42);

                ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
                ctx.shadowBlur = 16;
                ctx.shadowOffsetX = 6;
                ctx.shadowOffsetY = 8;

                drawScaledImage(ctx, img, 0, 0, width * 0.84, height * 0.84);
                ctx.restore();

                // Subtle raw watermark
                ctx.font = `bold ${Math.max(9, Math.floor(height * 0.04))}px 'Inter', sans-serif`;
                ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
                ctx.textAlign = 'right';
                ctx.fillText('Original Capture', width * 0.94, height * 0.95);
            } else {
                // Cropped Rectified ROI
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);

                drawScaledImage(ctx, img, 0, 0, width, height);

                if (filter !== 'original') {
                    applyFilterToCanvas(ctx, width, height, filter);
                }

                if (mode === 'boxes') {
                    renderBoundingBoxes(ctx, width, height, docRecord);
                }
            }
        };

        if (docRecord.imgElement && docRecord.imgElement.complete && docRecord.imgElement.naturalWidth > 0) {
            drawImg(docRecord.imgElement);
        } else if (docRecord.imageDataUrl) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                docRecord.imgElement = img;
                drawImg(img);
            };
            img.src = docRecord.imageDataUrl;
        }
    }

    /**
     * Draws image keeping aspect ratio centered.
     */
    function drawScaledImage(ctx, img, x, y, w, h) {
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const targetRatio = w / h;

        let drawW, drawH, drawX, drawY;

        if (imgRatio > targetRatio) {
            drawW = w;
            drawH = w / imgRatio;
            drawX = x;
            drawY = y + (h - drawH) / 2;
        } else {
            drawH = h;
            drawW = h * imgRatio;
            drawY = y;
            drawX = x + (w - drawW) / 2;
        }

        ctx.drawImage(img, drawX, drawY, drawW, drawH);
    }

    /**
     * Renders realistic desk background texture.
     */
    function renderDeskBackground(ctx, w, h) {
        ctx.fillStyle = '#2c2520';
        ctx.fillRect(0, 0, w, h);

        // Wood grain / speckle lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1.5;
        for (let y = 0; y < h; y += 8) {
            ctx.beginPath();
            ctx.moveTo(0, y + (Math.sin(y * 0.05) * 4));
            ctx.lineTo(w, y + (Math.cos(y * 0.05) * 4));
            ctx.stroke();
        }
    }

    /**
     * Renders specific document layout based on type for synthetic benchmarks.
     */
    function renderDocumentContent(ctx, doc, w, h, isCropped) {
        ctx.save();

        ctx.fillStyle = isCropped ? '#fdfdfd' : '#f8f6f0';
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = '#d4cdc1';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, w, h);

        const type = (doc && doc.type) ? doc.type.toUpperCase() : 'AADHAAR';

        if (type.includes('INVOICE') || type.includes('RECEIPT')) {
            renderInvoiceReceipt(ctx, doc, w, h);
        } else if (type.includes('AADHAAR')) {
            renderAadhaarCard(ctx, doc, w, h);
        } else if (type.includes('PAN')) {
            renderPANCard(ctx, doc, w, h);
        } else if (type.includes('SALARY')) {
            renderSalarySlip(ctx, doc, w, h);
        } else if (type.includes('BANK')) {
            renderBankStatement(ctx, doc, w, h);
        } else if (type.includes('ITR')) {
            renderITRDoc(ctx, doc, w, h);
        } else {
            renderUtilityBill(ctx, doc, w, h);
        }

        ctx.restore();
    }

    function renderInvoiceReceipt(ctx, doc, w, h) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);

        // Header Banner
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h * 0.14);

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(12, Math.floor(h * 0.045))}px 'Inter', sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(doc.fields && doc.fields.vendor ? doc.fields.vendor : 'ACME ENTERPRISE SOLUTIONS', w * 0.05, h * 0.07);

        ctx.font = `${Math.max(9, Math.floor(h * 0.03))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'right';
        ctx.fillText(doc.type === 'RECEIPT' ? 'OFFICIAL RECEIPT' : 'COMMERCIAL INVOICE', w * 0.95, h * 0.07);

        // Invoice Meta
        ctx.fillStyle = '#1e293b';
        ctx.textAlign = 'left';
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.035))}px 'Inter', sans-serif`;
        ctx.fillText(`Invoice #: ${doc.fields && doc.fields.invoiceNumber ? doc.fields.invoiceNumber : 'INV-2026-8941'}`, w * 0.05, h * 0.20);
        ctx.fillText(`Date: ${doc.fields && doc.fields.date ? doc.fields.date : '15/08/2026'}`, w * 0.05, h * 0.25);
        ctx.fillText(`Billed To: ${doc.applicantName || 'Client Corp'}`, w * 0.05, h * 0.30);

        // Table Header
        const tableY = h * 0.38;
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(w * 0.05, tableY, w * 0.9, h * 0.07);

        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.028))}px 'Inter', sans-serif`;
        ctx.fillText('Line Item Description', w * 0.07, tableY + h * 0.045);
        ctx.textAlign = 'right';
        ctx.fillText('Qty', w * 0.65, tableY + h * 0.045);
        ctx.fillText('Unit Price', w * 0.80, tableY + h * 0.045);
        ctx.fillText('Amount', w * 0.93, tableY + h * 0.045);

        // Table Rows
        const items = (doc.fields && Array.isArray(doc.fields.lineItems)) ? doc.fields.lineItems : [
            { description: 'Enterprise Cloud Server Provisioning', qty: 1, unitPrice: '$1,200.00', amount: '$1,200.00' },
            { description: 'API Verification Gateway Subscription', qty: 1, unitPrice: '$500.00', amount: '$500.00' },
            { description: 'SSL & End-to-End Encryption License', qty: 1, unitPrice: '$300.00', amount: '$300.00' }
        ];

        let itemY = tableY + h * 0.12;
        ctx.font = `${Math.max(8, Math.floor(h * 0.026))}px 'Inter', sans-serif`;
        items.forEach(it => {
            ctx.fillStyle = '#334155';
            ctx.textAlign = 'left';
            ctx.fillText(it.description, w * 0.07, itemY);
            ctx.textAlign = 'right';
            ctx.fillText(String(it.qty), w * 0.65, itemY);
            ctx.fillText(it.unitPrice, w * 0.80, itemY);
            ctx.fillText(it.amount, w * 0.93, itemY);
            itemY += h * 0.06;
        });

        // Totals Box
        const totalBoxY = h * 0.75;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(w * 0.55, totalBoxY, w * 0.40, h * 0.20);
        ctx.strokeStyle = '#cbd5e1';
        ctx.strokeRect(w * 0.55, totalBoxY, w * 0.40, h * 0.20);

        ctx.font = `${Math.max(8, Math.floor(h * 0.026))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'left';
        ctx.fillText('Subtotal:', w * 0.58, totalBoxY + h * 0.05);
        ctx.fillText('Tax (8.5%):', w * 0.58, totalBoxY + h * 0.10);
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.032))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#0f172a';
        ctx.fillText('Total Due:', w * 0.58, totalBoxY + h * 0.16);

        ctx.textAlign = 'right';
        ctx.font = `${Math.max(8, Math.floor(h * 0.026))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#475569';
        ctx.fillText(doc.fields && doc.fields.subtotal ? doc.fields.subtotal : '$ 2,000.00', w * 0.92, totalBoxY + h * 0.05);
        ctx.fillText(doc.fields && doc.fields.tax ? doc.fields.tax : '$ 170.00', w * 0.92, totalBoxY + h * 0.10);
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.032))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#059669';
        ctx.fillText(doc.fields && doc.fields.total ? doc.fields.total : '$ 2,170.00', w * 0.92, totalBoxY + h * 0.16);
    }

    function renderAadhaarCard(ctx, doc, w, h) {
        ctx.fillStyle = '#b33927';
        ctx.fillRect(0, 0, w, h * 0.16);

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(10, Math.floor(h * 0.05))}px 'Source Serif 4', serif`;
        ctx.textAlign = 'center';
        ctx.fillText('UNIQUE IDENTIFICATION AUTHORITY OF INDIA', w * 0.5, h * 0.07);
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillText('GOVERNMENT OF INDIA', w * 0.5, h * 0.12);

        const photoW = w * 0.22;
        const photoH = h * 0.45;
        const photoX = w * 0.06;
        const photoY = h * 0.22;

        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(photoX, photoY, photoW, photoH);
        ctx.strokeStyle = '#94a3b8';
        ctx.strokeRect(photoX, photoY, photoW, photoH);

        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(photoX + photoW * 0.5, photoY + photoH * 0.4, photoW * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(photoX + photoW * 0.5, photoY + photoH * 0.9, photoW * 0.4, Math.PI, 0);
        ctx.fill();

        ctx.textAlign = 'left';
        const textX = w * 0.33;
        let textY = h * 0.28;

        ctx.fillStyle = '#1e293b';
        ctx.font = `bold ${Math.max(11, Math.floor(h * 0.055))}px 'Inter', sans-serif`;
        ctx.fillText(doc.applicantName || 'Prakash Ranjan', textX, textY);

        textY += h * 0.08;
        ctx.font = `${Math.max(8, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#475569';
        ctx.fillText(`DOB: ${doc.fields && doc.fields.dob ? doc.fields.dob : '15/08/1992'}`, textX, textY);

        textY += h * 0.07;
        ctx.fillText(`Gender: ${doc.fields && doc.fields.gender ? doc.fields.gender : 'Male'}`, textX, textY);

        const qrSize = w * 0.22;
        const qrX = w * 0.72;
        const qrY = h * 0.22;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(qrX, qrY, qrSize, qrSize);
        ctx.fillStyle = '#ffffff';
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if ((r + c) % 2 === 0) {
                    ctx.fillRect(qrX + r * (qrSize / 4) + 2, qrY + c * (qrSize / 4) + 2, (qrSize / 4) - 4, (qrSize / 4) - 4);
                }
            }
        }

        const uidStr = (doc.fields && doc.fields.idNumber) ? doc.fields.idNumber : '9482 1739 4826';
        ctx.fillStyle = '#c53020';
        ctx.font = `bold ${Math.max(13, Math.floor(h * 0.075))}px 'JetBrains Mono', monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(uidStr, w * 0.5, h * 0.82);

        ctx.fillStyle = '#1e293b';
        ctx.font = `bold ${Math.max(7, Math.floor(h * 0.035))}px 'Inter', sans-serif`;
        ctx.fillText('Aadhaar is a proof of identity, not of citizenship.', w * 0.5, h * 0.92);
    }

    function renderPANCard(ctx, doc, w, h) {
        ctx.fillStyle = '#dbeafe';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(0, 0, w, h * 0.15);

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.05))}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('INCOME TAX DEPARTMENT - GOVT. OF INDIA', w * 0.5, h * 0.09);

        const panStr = (doc.fields && doc.fields.idNumber) ? doc.fields.idNumber : 'ABCDE1234F';
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(12, Math.floor(h * 0.07))}px 'JetBrains Mono', monospace`;
        ctx.textAlign = 'left';
        ctx.fillText(`PAN: ${panStr}`, w * 0.08, h * 0.32);

        let y = h * 0.44;
        ctx.font = `${Math.max(8, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#334155';
        ctx.fillText('Name / नाम:', w * 0.08, y);
        y += h * 0.06;
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.045))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#0f172a';
        ctx.fillText(doc.applicantName || 'Prakash Ranjan', w * 0.08, y);

        y += h * 0.09;
        ctx.font = `${Math.max(8, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#334155';
        ctx.fillText("Father's Name / पिता का नाम:", w * 0.08, y);
        y += h * 0.06;
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.045))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#0f172a';
        ctx.fillText(doc.fields && doc.fields.fatherName ? doc.fields.fatherName : 'Surendra Ranjan', w * 0.08, y);

        const photoW = w * 0.22;
        const photoH = h * 0.42;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(w * 0.72, h * 0.25, photoW, photoH);
        ctx.strokeStyle = '#64748b';
        ctx.strokeRect(w * 0.72, h * 0.25, photoW, photoH);

        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, w * 0.08, 0, Math.PI * 2);
        ctx.fill();
    }

    function renderSalarySlip(ctx, doc, w, h) {
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(10, Math.floor(h * 0.05))}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('TECHCORP SOLUTIONS INDIA PVT LTD', w * 0.5, h * 0.08);

        ctx.font = `${Math.max(8, Math.floor(h * 0.035))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#64748b';
        ctx.fillText('Payslip for the month of August 2026', w * 0.5, h * 0.13);

        ctx.strokeStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(w * 0.05, h * 0.16);
        ctx.lineTo(w * 0.95, h * 0.16);
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#1e293b';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillText(`Employee: ${doc.applicantName || 'Ananya Sharma'}`, w * 0.06, h * 0.22);
        ctx.fillText('Designation: Senior Architect', w * 0.55, h * 0.22);

        const tblY = h * 0.28;
        const tblH = h * 0.52;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(w * 0.05, tblY, w * 0.9, tblH);
        ctx.strokeRect(w * 0.05, tblY, w * 0.9, tblH);

        ctx.fillStyle = '#334155';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.038))}px 'Inter', sans-serif`;
        ctx.fillText('EARNINGS', w * 0.08, tblY + h * 0.06);
        ctx.fillText('AMOUNT', w * 0.35, tblY + h * 0.06);
        ctx.fillText('DEDUCTIONS', w * 0.52, tblY + h * 0.06);
        ctx.fillText('AMOUNT', w * 0.82, tblY + h * 0.06);

        const gross = doc.fields && doc.fields.grossSalary ? doc.fields.grossSalary : '₹ 1,20,000';
        const net = doc.fields && doc.fields.netSalary ? doc.fields.netSalary : '₹ 1,02,000';
        const ded = doc.fields && doc.fields.deductions ? doc.fields.deductions : '₹ 18,000';

        ctx.font = `${Math.max(7, Math.floor(h * 0.035))}px 'JetBrains Mono', monospace`;
        ctx.fillText('Basic Pay', w * 0.08, tblY + h * 0.14);
        ctx.fillText('₹ 70,000', w * 0.35, tblY + h * 0.14);
        ctx.fillText('Provident Fund', w * 0.52, tblY + h * 0.14);
        ctx.fillText('₹ 8,400', w * 0.82, tblY + h * 0.14);

        ctx.fillText('HRA', w * 0.08, tblY + h * 0.22);
        ctx.fillText('₹ 35,000', w * 0.35, tblY + h * 0.22);
        ctx.fillText('Income Tax (TDS)', w * 0.52, tblY + h * 0.22);
        ctx.fillText('₹ 9,600', w * 0.82, tblY + h * 0.22);

        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.04))}px 'JetBrains Mono', monospace`;
        ctx.fillText(`Gross: ${gross}`, w * 0.08, h * 0.88);
        ctx.fillText(`Deductions: ${ded}`, w * 0.40, h * 0.88);
        ctx.fillStyle = '#1b7a4b';
        ctx.fillText(`Net Pay: ${net}`, w * 0.70, h * 0.88);
    }

    function renderBankStatement(ctx, doc, w, h) {
        const bankTitle = (doc.fields && doc.fields.bankName) ? `${doc.fields.bankName.toUpperCase()} - STATEMENT OF ACCOUNT` : 'STATEMENT OF ACCOUNT';
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.048))}px 'Source Serif 4', serif`;
        ctx.textAlign = 'center';
        ctx.fillText(bankTitle, w * 0.5, h * 0.09);

        ctx.font = `${Math.max(7, Math.floor(h * 0.035))}px 'Inter', sans-serif`;
        ctx.fillStyle = '#64748b';
        ctx.fillText('Verified Financial Institution | Statement of Account', w * 0.5, h * 0.14);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#1e293b';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillText(`Customer / Holder: ${doc.applicantName || 'John Smith'}`, w * 0.06, h * 0.22);
        ctx.fillText(`A/C or Cust No: ${(doc.fields && (doc.fields.accountNumber || doc.fields.idNumber)) || '23785-54-9674458'}`, w * 0.55, h * 0.22);

        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(w * 0.05, h * 0.28, w * 0.9, h * 0.55);
        ctx.strokeStyle = '#cbd5e1';
        ctx.strokeRect(w * 0.05, h * 0.28, w * 0.9, h * 0.55);

        ctx.fillStyle = '#334155';
        ctx.font = `bold ${Math.max(7, Math.floor(h * 0.036))}px 'Inter', sans-serif`;
        ctx.fillText('DATE / REF', w * 0.08, h * 0.34);
        ctx.fillText('DESCRIPTION', w * 0.25, h * 0.34);
        ctx.fillText('DEBIT / PURCHASES', w * 0.52, h * 0.34);
        ctx.fillText('CREDITS', w * 0.72, h * 0.34);
        ctx.fillText('BALANCE', w * 0.85, h * 0.34);

        const openBal = (doc.fields && doc.fields.openingBalance) ? doc.fields.openingBalance : '₹ 7,126.14';
        const credits = (doc.fields && doc.fields.credits) ? doc.fields.credits : '₹ 7,126.14';
        const debits = (doc.fields && doc.fields.debits) ? doc.fields.debits : '₹ 3,898.57';
        const closeBal = (doc.fields && doc.fields.closingBalance) ? doc.fields.closingBalance : '₹ 3,898.57';

        ctx.font = `${Math.max(7, Math.floor(h * 0.032))}px 'JetBrains Mono', monospace`;
        ctx.fillText('01/08/26', w * 0.08, h * 0.44);
        ctx.fillText('Previous / Opening Balance', w * 0.25, h * 0.44);
        ctx.fillText(openBal, w * 0.85, h * 0.44);

        ctx.fillText('05/08/26', w * 0.08, h * 0.54);
        ctx.fillText('Payment / Credits & Rebates', w * 0.25, h * 0.54);
        ctx.fillText(credits, w * 0.72, h * 0.54);
        ctx.fillText(openBal, w * 0.85, h * 0.54);

        ctx.fillText('12/08/26', w * 0.08, h * 0.64);
        ctx.fillText('Purchases & Advances', w * 0.25, h * 0.64);
        ctx.fillText(debits, w * 0.52, h * 0.64);
        ctx.fillText(closeBal, w * 0.85, h * 0.64);

        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.04))}px 'JetBrains Mono', monospace`;
        ctx.fillText(`Closing / Outstanding Balance: ${closeBal} (Math Verified)`, w * 0.06, h * 0.92);
    }

    function renderITRDoc(ctx, doc, w, h) {
        ctx.fillStyle = '#047857';
        ctx.fillRect(0, 0, w, h * 0.14);

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.05))}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('INDIAN INCOME TAX RETURN (SAHAJ ITR-1)', w * 0.5, h * 0.08);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#1e293b';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillText(`Assessee: ${doc.applicantName || 'Individual Assessee'}`, w * 0.06, h * 0.24);
        ctx.fillText(`PAN: ${(doc.fields && (doc.fields.pan || doc.fields.idNumber)) || 'AQCPS90XXX'}`, w * 0.55, h * 0.24);

        const ay = (doc.fields && doc.fields.assessmentYear) ? doc.fields.assessmentYear : '2011-12';
        const formName = (doc.fields && doc.fields.form) ? doc.fields.form : 'SAHAJ ITR-1';
        const grossInc = (doc.fields && (doc.fields.grossSalary || doc.fields.totalIncome)) ? (doc.fields.grossSalary || doc.fields.totalIncome) : '₹ 7,00,610';
        const ded = (doc.fields && doc.fields.deductions) ? doc.fields.deductions : '₹ 1,00,000';
        const netInc = (doc.fields && doc.fields.totalIncome) ? doc.fields.totalIncome : '₹ 6,00,610';
        const taxPay = (doc.fields && doc.fields.taxPayable) ? doc.fields.taxPayable : '₹ 51,625';

        ctx.font = `${Math.max(8, Math.floor(h * 0.038))}px 'Inter', sans-serif`;
        ctx.fillText(`Assessment Year: ${ay}`, w * 0.06, h * 0.35);
        ctx.fillText(`Form: ${formName}`, w * 0.55, h * 0.35);

        ctx.fillText(`Gross Total Income: ${grossInc}`, w * 0.06, h * 0.48);
        ctx.fillText(`Deductions (80C): ${ded}`, w * 0.55, h * 0.48);

        ctx.fillText(`Total Taxable Income: ${netInc}`, w * 0.06, h * 0.62);
        ctx.fillText(`Total Tax Payable: ${taxPay}`, w * 0.55, h * 0.62);

        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.04))}px 'JetBrains Mono', monospace`;
        ctx.fillText('e-Verification: SUCCESSFUL (Government of India Income Tax Dept)', w * 0.06, h * 0.88);
    }

    function renderUtilityBill(ctx, doc, w, h) {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(0, 0, w, h * 0.14);

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.05))}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('MAHADISCOM — ELECTRICITY BILL RECEIPT', w * 0.5, h * 0.08);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#1e293b';
        ctx.font = `bold ${Math.max(8, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillText(`Consumer: ${doc.applicantName || 'Neha Gupta'}`, w * 0.06, h * 0.24);

        const billDate = doc.fields && doc.fields.billDate ? doc.fields.billDate : '12/04/2026';
        ctx.fillText(`Bill Date: ${billDate}`, w * 0.55, h * 0.24);

        ctx.font = `${Math.max(8, Math.floor(h * 0.038))}px 'Inter', sans-serif`;
        ctx.fillText('Consumer No: 028491028491', w * 0.06, h * 0.36);
        ctx.fillText('Tariff: LT-I Residential', w * 0.55, h * 0.36);

        ctx.fillText('Address: Flat 402, Royal Palms, Pune 411045', w * 0.06, h * 0.50);
        ctx.fillText('Total Units: 312 kWh', w * 0.06, h * 0.62);

        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.045))}px 'JetBrains Mono', monospace`;
        ctx.fillText('Total Amount Payable: ₹ 3,420.00', w * 0.06, h * 0.85);
    }

    /**
     * Overlays raw noise, desk watermark, and blur if applicable.
     */
    function renderRawNoiseAndWatermark(ctx, w, h, doc) {
        ctx.save();

        ctx.font = `bold ${Math.max(9, Math.floor(h * 0.04))}px 'Inter', sans-serif`;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.textAlign = 'right';
        ctx.fillText('Scanned with CamScanner', w * 0.94, h * 0.95);

        if (doc && doc.hasStain) {
            ctx.beginPath();
            ctx.arc(w * 0.2, h * 0.7, 32, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(120, 70, 30, 0.15)';
            ctx.fill();
        }

        if (doc && doc.trueBlurPct && doc.trueBlurPct > 30) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#c53020';
            ctx.font = `bold ${Math.max(12, Math.floor(h * 0.06))}px 'Inter', sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText('⚠ OPTICAL DEFOCUS (TRUE BLUR > 30%)', w * 0.5, h * 0.5);
        }

        ctx.restore();
    }

    /**
     * Renders detected OCR bounding boxes onto cropped ROI canvas.
     */
    function renderBoundingBoxes(ctx, w, h, doc) {
        ctx.save();
        ctx.strokeStyle = '#1b7a4b';
        ctx.lineWidth = 1.5;
        ctx.fillStyle = 'rgba(27, 122, 75, 0.14)';

        // Use custom OCR boxes if detected on real image, or default adaptive boxes
        const boxes = (doc && doc.ocrBoxes && doc.ocrBoxes.length > 0)
            ? doc.ocrBoxes.map(b => ({
                x: b.x * w,
                y: b.y * h,
                w: b.w * w,
                h: b.h * h,
                label: b.label || 'FIELD'
            }))
            : [
                { x: w * 0.06, y: h * 0.18, w: w * 0.58, h: h * 0.12, label: 'NAME / HEADER' },
                { x: w * 0.06, y: h * 0.34, w: w * 0.42, h: h * 0.10, label: 'IDENTIFIER' },
                { x: w * 0.08, y: h * 0.72, w: w * 0.84, h: h * 0.16, label: 'VALIDATION REGION' }
            ];

        boxes.forEach(b => {
            ctx.fillRect(b.x, b.y, b.w, b.h);
            ctx.strokeRect(b.x, b.y, b.w, b.h);
            ctx.fillStyle = '#1b7a4b';
            ctx.font = `bold 9px 'JetBrains Mono', monospace`;
            ctx.fillText(b.label, b.x + 2, Math.max(10, b.y - 3));
            ctx.fillStyle = 'rgba(27, 122, 75, 0.14)';
        });

        ctx.restore();
    }

    /**
     * Adobe Scan Magic Filters applied via canvas pixel manipulation.
     */
    function applyFilterToCanvas(ctx, w, h, filter) {
        try {
            const imgData = ctx.getImageData(0, 0, w, h);
            const data = imgData.data;

            for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];

                if (filter === 'grayscale') {
                    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                    data[i] = gray;
                    data[i + 1] = gray;
                    data[i + 2] = gray;
                } else if (filter === 'magic') {
                    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                    const v = gray > 135 ? 255 : gray * 0.65;
                    data[i] = v;
                    data[i + 1] = v;
                    data[i + 2] = v;
                } else if (filter === 'auto') {
                    data[i] = Math.min(255, r * 1.08);
                    data[i + 1] = Math.min(255, g * 1.08);
                    data[i + 2] = Math.min(255, b * 1.08);
                }
            }

            ctx.putImageData(imgData, 0, 0);
        } catch (e) {
            // In case of CORS or canvas read issues
        }
    }

    return {
        renderDocumentToCanvas,
        applyFilterToCanvas,
        drawScaledImage
    };
})();

window.ROIEngine = ROIEngine;
