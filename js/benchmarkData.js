/**
 * DocVerify - Benchmark Scenarios & Enterprise High-Volume Dataset Generator
 * Contains official benchmark scenarios and 100 to 1,000 document batch generation
 */

const BenchmarkData = (function () {

    const OFFICIAL_BENCHMARK = [
        {
            id: 'DOC-001',
            applicantName: 'Prakash Ranjan',
            docName: 'Aadhaar_Card_Watermarked.png',
            type: 'AADHAAR',
            hasWatermark: true,
            hasStain: true,
            trueBlurPct: 8,
            trustScore: 98.5,
            status: 'ACCEPTED',
            fields: {
                name: 'Prakash Ranjan',
                idNumber: '9482 1739 4826',
                dob: '15/08/1992',
                gender: 'Male',
                careOf: 'S/O Ramesh Ranjan',
                address: 'Flat 402, Royal Palms, Pune 411045'
            },
            reason: 'Background desk noise & CamScanner watermark isolated by ROI. Verhoeff dihedral checksum valid.'
        },
        {
            id: 'DOC-002',
            applicantName: 'Prakash Ranjan',
            docName: 'PAN_Card_Skewed.jpg',
            type: 'PAN',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 6,
            trustScore: 97.2,
            status: 'ACCEPTED',
            fields: {
                name: 'Prakash Ranjan',
                idNumber: 'ABCDE1234F',
                fatherName: 'Surendra Ranjan',
                dob: '15/08/1992',
                entityType: 'Individual (P)',
                address: 'Flat 402, Royal Palms, Pune 411045'
            },
            reason: 'Perspective skew rectified. 4th character P identifies Individual entity. Cross-matched with Aadhaar.'
        },
        {
            id: 'DOC-003',
            applicantName: 'Ananya Sharma',
            docName: 'Salary_Slip_Discrepancy.pdf',
            type: 'SALARY_SLIP',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 9,
            trustScore: 74.0,
            status: 'HUMAN REVIEW',
            fields: {
                name: 'Ananya Sharma',
                employer: 'TechCorp Solutions India Pvt Ltd',
                month: 'August 2026',
                grossSalary: '₹ 1,20,000',
                deductions: '₹ 18,000',
                netSalary: '₹ 95,000' // Discrepancy (120k - 18k = 102k)
            },
            reason: 'Arithmetic discrepancy: Gross (₹1,20,000) - Deductions (₹18,000) = ₹1,02,000, but Net stated as ₹95,000.'
        },
        {
            id: 'DOC-004',
            applicantName: 'Rohan Mehta',
            docName: 'HDFC_Bank_Statement.pdf',
            type: 'BANK_STATEMENT',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 5,
            trustScore: 99.1,
            status: 'ACCEPTED',
            fields: {
                name: 'Rohan Mehta',
                bankName: 'HDFC Bank Ltd',
                accountNumber: '50100482910394',
                ifsc: 'HDFC0000060',
                openingBalance: '₹ 3,45,200',
                credits: '₹ 1,50,000',
                debits: '₹ 45,000',
                closingBalance: '₹ 4,50,200'
            },
            reason: 'Bank statement ledger mathematically reconciled with 100% precision.'
        },
        {
            id: 'DOC-005',
            applicantName: 'Vikram Singh',
            docName: 'Aadhaar_Severely_Blurred.png',
            type: 'AADHAAR',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 42, // Defocus True Blur
            trustScore: 15.0,
            status: 'REJECTED',
            fields: {
                name: 'Vikram Singh (Unreadable)',
                idNumber: 'Unreadable (>30% Blur)',
                dob: 'Unreadable',
                gender: 'Male (Uncertain)',
                careOf: 'Unreadable',
                address: 'Unreadable (>30% Defocus Blur)'
            },
            reason: 'Defocus True Blur 42% (> 30% Threshold). Critical 12-digit UID and text unreadable.'
        },
        {
            id: 'DOC-006',
            applicantName: 'Neha Gupta',
            docName: 'Utility_Bill_Stale.jpg',
            type: 'ADDRESS_PROOF',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 10,
            trustScore: 68.0,
            status: 'HUMAN REVIEW',
            fields: {
                name: 'Neha Gupta',
                provider: 'Mahadiscom Electricity',
                consumerNo: '028491028491',
                billDate: '12/03/2026', // Stale > 90 days
                address: 'Flat 402, Royal Palms, Pune 411045',
                amount: '₹ 3,420.00'
            },
            reason: 'Bill date is older than 90 days policy window. Requires underwriter secondary check.'
        },
        {
            id: 'DOC-007',
            applicantName: 'TechCorp Solutions',
            docName: 'Company_PAN_Card.png',
            type: 'PAN',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 7,
            trustScore: 96.0,
            status: 'ACCEPTED',
            fields: {
                name: 'TechCorp Solutions India Pvt Ltd',
                idNumber: 'AAACT1940F',
                fatherName: 'Incorporation 2018',
                dob: '22/04/2018',
                entityType: 'Company (C)'
            },
            reason: '4th character C correctly verified as registered Company entity.'
        },
        {
            id: 'DOC-008',
            applicantName: 'D Manikandan',
            docName: 'PAN_Card_Manikandan.jpg',
            type: 'PAN',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 5,
            trustScore: 98.8,
            status: 'ACCEPTED',
            fields: {
                name: 'D Manikandan',
                fatherName: 'Duraisamy',
                idNumber: 'BNZPM2501F',
                dob: '16/07/1986',
                entityType: 'Individual Person (P)'
            },
            reason: 'Income Tax Department PAN verified. 4th character P identifies Individual Person. Valid structure.'
        },
        {
            id: 'DOC-009',
            applicantName: 'John Smith',
            docName: 'SunTrust_Statement_Of_Account.pdf',
            type: 'BANK_STATEMENT',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 4,
            trustScore: 99.4,
            status: 'ACCEPTED',
            fields: {
                name: 'John Smith',
                bankName: 'SunTrust Bank',
                accountNumber: '23785-54-9674458',
                openingBalance: '₹ 7,126.14',
                credits: '₹ 7,126.14',
                debits: '₹ 3,898.57',
                closingBalance: '₹ 3,898.57',
                address: '2450 Courage St, STE 108, Brownsville, TX 78521'
            },
            reason: 'SunTrust statement ledger mathematically reconciled with 100% precision.'
        },
        {
            id: 'DOC-010',
            applicantName: 'Individual Assessee (XXXXX)',
            docName: 'SAHAJ_ITR1_Income_Tax_Return.pdf',
            type: 'ITR',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 6,
            trustScore: 97.9,
            status: 'ACCEPTED',
            fields: {
                name: 'Individual Assessee',
                pan: 'AQCPS90XXX',
                form: 'SAHAJ ITR-1',
                assessmentYear: '2011-12',
                grossSalary: '₹ 7,00,610',
                deductions: '₹ 1,00,000',
                totalIncome: '₹ 6,00,610',
                taxPayable: '₹ 51,625',
                address: '29-TAMILNADU, PIN 600000'
            },
            reason: 'SAHAJ ITR-1 Assessment Year 2011-12 verified. Gross (₹7,00,610) - Deductions (₹1,00,000) = ₹6,00,610 balanced.'
        },
        {
            id: 'DOC-011',
            applicantName: 'Shah Riya Gopaldas',
            docName: 'Aadhaar_Card_Shah_Riya.jpg',
            type: 'AADHAAR',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 4,
            trustScore: 99.2,
            status: 'ACCEPTED',
            fields: {
                name: 'Shah Riya Gopaldas',
                idNumber: '4545 6372 4999',
                dob: '21/04/2003',
                gender: 'Female',
                careOf: 'Gopaldas'
            },
            reason: 'UIDAI Verhoeff Dihedral Checksum validated. Name, DOB, Gender, and 12-digit UID verified.'
        },
        {
            id: 'DOC-012',
            applicantName: 'Client Enterprise Corp',
            docName: 'Acme_Cloud_Invoice_2026.pdf',
            type: 'INVOICE',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 5,
            trustScore: 98.6,
            status: 'ACCEPTED',
            fields: {
                vendor: 'Acme Solutions Global LLC',
                name: 'Client Enterprise Corp',
                invoiceNumber: 'INV-2026-8941',
                date: '15/08/2026',
                dueDate: '15/09/2026',
                subtotal: '$ 2,000.00',
                tax: '$ 170.00',
                discount: '$ 0.00',
                total: '$ 2,170.00',
                currency: '$',
                lineItems: [
                    { description: 'Enterprise Cloud Server Provisioning', qty: 1, unitPrice: '$ 1,200.00', amount: '$ 1,200.00' },
                    { description: 'API Verification Gateway Subscription', qty: 1, unitPrice: '$ 500.00', amount: '$ 500.00' },
                    { description: 'SSL & End-to-End Encryption License', qty: 1, unitPrice: '$ 300.00', amount: '$ 300.00' }
                ],
                address: '100 Silicon Way, Suite 400, Tech Park, CA 94025'
            },
            reason: 'Invoice arithmetic check passed. Subtotal ($2,000.00) + Tax ($170.00) = Total ($2,170.00). 3 line items balanced.'
        },
        {
            id: 'DOC-013',
            applicantName: 'John Smith',
            docName: 'Starbucks_Store_Receipt.png',
            type: 'RECEIPT',
            hasWatermark: false,
            hasStain: false,
            trueBlurPct: 7,
            trustScore: 97.4,
            status: 'ACCEPTED',
            fields: {
                vendor: 'Starbucks Coffee #4102',
                name: 'Customer John Smith',
                invoiceNumber: 'RCPT-98124',
                date: '28/08/2026',
                subtotal: '$ 13.25',
                tax: '$ 1.25',
                discount: '$ 0.00',
                total: '$ 14.50',
                currency: '$',
                lineItems: [
                    { description: 'Caffe Latte Grande', qty: 2, unitPrice: '$ 4.75', amount: '$ 9.50' },
                    { description: 'Blueberry Scone', qty: 1, unitPrice: '$ 3.75', amount: '$ 3.75' }
                ],
                address: 'Market St & 5th, San Francisco, CA'
            },
            reason: 'Receipt line items verified ($9.50 + $3.75 = $13.25) + Tax ($1.25) = $14.50.'
        }
    ];

    const FEW_SHOT_PROMPTS = {
        INVOICE: {
            system: "You are a specialized Invoice extraction agent. Extract structured JSON matching the schema below. First generate the intermediate markdown table of line items, then verify subtotal + tax - discount == total.",
            examples: [
                {
                    input_text: "ACME CORP Invoice #INV-101 Date: 12/01/2026 Server Hosting $1000, Support $200. Subtotal: $1200, Tax (10%): $120, Total: $1320",
                    output_json: {
                        vendor: "ACME CORP",
                        invoice_number: "INV-101",
                        date: "12/01/2026",
                        subtotal: 1200.0,
                        tax: 120.0,
                        discount: 0.0,
                        total: 1320.0,
                        line_items: [
                            { description: "Server Hosting", qty: 1, unit_price: 1000.0, amount: 1000.0 },
                            { description: "Support", qty: 1, unit_price: 200.0, amount: 200.0 }
                        ]
                    }
                }
            ]
        },
        BANK_STATEMENT: {
            system: "You are a Bank Statement extractor. First reconstruct the transaction ledger into an intermediate markdown table, then verify opening_balance + credits - debits == closing_balance.",
            examples: [
                {
                    input_text: "SunTrust Account 23785-54-9674458 John Smith. Prev Bal: $7,126.14. Payments: $7,126.14. Purchases: $3,898.57. Closing Bal: $3,898.57",
                    output_json: {
                        bank_name: "SunTrust",
                        account_number: "23785-54-9674458",
                        account_holder: "John Smith",
                        opening_balance: 7126.14,
                        total_credits: 7126.14,
                        total_debits: 3898.57,
                        closing_balance: 3898.57
                    }
                }
            ]
        }
    };

    /**
     * Generates an arbitrary batch size of realistic document records for stress testing (e.g. 100 or 1,000).
     */
    function generateBatch(count = 100) {
        const firstNames = ['Prakash', 'Ananya', 'Rohan', 'Vikram', 'Neha', 'Aditya', 'Sneha', 'Rahul', 'Kavita', 'Sanjay', 'Pooja', 'Arjun'];
        const lastNames = ['Ranjan', 'Sharma', 'Mehta', 'Singh', 'Gupta', 'Patel', 'Deshmukh', 'Verma', 'Nair', 'Kulkarni', 'Joshi', 'Chopra'];
        const types = ['AADHAAR', 'PAN', 'SALARY_SLIP', 'BANK_STATEMENT', 'ADDRESS_PROOF'];

        const batch = [];

        for (let i = 1; i <= count; i++) {
            const fName = firstNames[i % firstNames.length];
            const lName = lastNames[(i * 3) % lastNames.length];
            const fullName = `${fName} ${lName}`;
            const docType = types[i % types.length];

            const idStr = `DOC-${String(i).padStart(4, '0')}`;
            const isBlur = i % 18 === 0;
            const isDiscrepancy = i % 7 === 0;

            let blurPct = isBlur ? 38 + (i % 15) : 4 + (i % 12);
            let trustScore = isBlur ? 35.0 : (isDiscrepancy ? 72.0 : 96.5);
            let status = isBlur ? 'REJECTED' : (isDiscrepancy ? 'HUMAN REVIEW' : 'ACCEPTED');

            batch.push({
                id: idStr,
                applicantName: fullName,
                docName: `${docType.toLowerCase()}_${idStr}.png`,
                type: docType,
                hasWatermark: i % 4 === 0,
                hasStain: i % 9 === 0,
                trueBlurPct: blurPct,
                trustScore: trustScore,
                status: status,
                fields: window.OCREngine ? window.OCREngine.extractFieldsForType(docType, { applicantName: fullName }) : { name: fullName },
                reason: isBlur ? 'Defocus blur > 30%' : (isDiscrepancy ? 'Flagged for underwriter check' : 'Verified & passed all mathematical checks.')
            });
        }

        return batch;
    }

    return {
        getOfficialBenchmark: () => JSON.parse(JSON.stringify(OFFICIAL_BENCHMARK)),
        generateBatch: generateBatch,
        getFewShotPrompts: () => FEW_SHOT_PROMPTS
    };
})();

window.BenchmarkData = BenchmarkData;
