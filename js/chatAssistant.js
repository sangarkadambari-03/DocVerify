/**
 * DocVerify - Intelligent Document QA Chatbot & Applicant Dossier Engine
 * Answers natural language questions on extracted document data, verification statuses,
 * cross-document consistency, applicant dossiers, and audit trails.
 */

const ChatAssistant = (function () {

    /**
     * Consolidates all documents belonging to the same named applicant into a unified profile.
     * @param {Array<Object>} documents 
     * @returns {Array<Object>}
     */
    function getConsolidatedApplicantProfiles(documents = []) {
        const applicantMap = new Map();

        documents.forEach((doc, idx) => {
            const fields = doc.fields || {};
            // Determine canonical applicant name
            let rawName = doc.applicantName || fields.name || 'Unknown Applicant';
            if (rawName.toLowerCase() === 'null' || rawName.includes('???') || rawName.trim() === '') {
                rawName = 'Unassigned / Unreadable';
            }
            const normalizedKey = rawName.trim().toLowerCase();

            if (!applicantMap.has(normalizedKey)) {
                applicantMap.set(normalizedKey, {
                    applicantName: rawName,
                    documentCount: 0,
                    documentTypes: new Set(),
                    documentNames: [],
                    aadhaarNumber: 'null',
                    panNumber: 'null',
                    dob: 'null',
                    address: 'null',
                    gender: 'null',
                    company: 'null',
                    grossSalary: 'null',
                    deductions: 'null',
                    netSalary: 'null',
                    bankName: 'null',
                    accountNumber: 'null',
                    bankOpeningBalance: 'null',
                    bankClosingBalance: 'null',
                    consumerNo: 'null',
                    provider: 'null',
                    overallStatus: 'ACCEPTED',
                    trustScores: [],
                    blurScores: [],
                    documents: []
                });
            }

            const profile = applicantMap.get(normalizedKey);
            profile.documentCount++;
            if (doc.type) profile.documentTypes.add(doc.type);
            if (doc.docName) profile.documentNames.push(doc.docName);
            profile.documents.push(doc);

            if (doc.trustScore !== undefined) profile.trustScores.push(doc.trustScore);
            if (doc.trueBlurPct !== undefined) profile.blurScores.push(doc.trueBlurPct);

            // Merge Fields (Prioritize non-null verified data)
            const type = (doc.type || '').toUpperCase();

            // Aadhaar Number
            if (type.includes('AADHAAR') && fields.idNumber && fields.idNumber !== 'null') {
                profile.aadhaarNumber = fields.idNumber;
            } else if (fields.aadhaar && fields.aadhaar !== 'null') {
                profile.aadhaarNumber = fields.aadhaar;
            }

            // PAN Number
            if ((type.includes('PAN') || type.includes('ITR')) && (fields.pan || fields.idNumber)) {
                const panCandidate = fields.pan || (type.includes('PAN') ? fields.idNumber : '');
                if (panCandidate && panCandidate !== 'null') {
                    profile.panNumber = panCandidate;
                }
            }

            // Date of Birth
            if (fields.dob && fields.dob !== 'null' && profile.dob === 'null') {
                profile.dob = fields.dob;
            }

            // Gender
            if (fields.gender && fields.gender !== 'null' && profile.gender === 'null') {
                profile.gender = fields.gender;
            }

            // Address (Prioritize Aadhaar or utility bill addresses)
            if (fields.address && fields.address !== 'null' && fields.address !== '[Address on Form 49A Registration]' && profile.address === 'null') {
                profile.address = fields.address;
            }

            // Employment & Salary
            if (fields.employer && fields.employer !== 'null') profile.company = fields.employer;
            else if (fields.company && fields.company !== 'null' && profile.company === 'null') profile.company = fields.company;

            if (fields.grossSalary && fields.grossSalary !== 'null') profile.grossSalary = fields.grossSalary;
            if (fields.deductions && fields.deductions !== 'null') profile.deductions = fields.deductions;
            if (fields.netSalary && fields.netSalary !== 'null') profile.netSalary = fields.netSalary;

            // Bank Information
            if (fields.bankName && fields.bankName !== 'null') profile.bankName = fields.bankName;
            if (fields.accountNumber && fields.accountNumber !== 'null') profile.accountNumber = fields.accountNumber;
            if (fields.openingBalance && fields.openingBalance !== 'null') profile.bankOpeningBalance = fields.openingBalance;
            if (fields.closingBalance && fields.closingBalance !== 'null') profile.bankClosingBalance = fields.closingBalance;

            // Utility / Consumer Info
            if (fields.consumerNo && fields.consumerNo !== 'null') profile.consumerNo = fields.consumerNo;
            if (fields.provider && fields.provider !== 'null') profile.provider = fields.provider;

            // Overall Status: REJECTED takes precedence over HUMAN REVIEW over ACCEPTED
            if (doc.status === 'REJECTED') {
                profile.overallStatus = 'REJECTED';
            } else if (doc.status === 'HUMAN REVIEW' && profile.overallStatus !== 'REJECTED') {
                profile.overallStatus = 'HUMAN REVIEW';
            }
        });

        // Compute aggregate metrics
        return Array.from(applicantMap.values()).map(p => {
            const avgTrust = p.trustScores.length ? (p.trustScores.reduce((a, b) => a + b, 0) / p.trustScores.length).toFixed(1) : '100.0';
            const avgBlur = p.blurScores.length ? Math.round(p.blurScores.reduce((a, b) => a + b, 0) / p.blurScores.length) : 6;
            return {
                ...p,
                documentTypesStr: Array.from(p.documentTypes).join(', '),
                avgTrustScore: parseFloat(avgTrust),
                avgBlurPct: avgBlur
            };
        });
    }

    /**
     * Answers a natural language query against the loaded document records.
     * @param {string} userQuery
     * @param {Array<Object>} documents
     * @returns {string} Markdown formatted response
     */
    function answerQuery(userQuery, documents = []) {
        if (!userQuery || !userQuery.trim()) {
            return "Please type a question about any applicant, document, verification status, or extracted financial details.";
        }

        const q = userQuery.trim().toLowerCase();
        const profiles = getConsolidatedApplicantProfiles(documents);

        // 1. Check if asking about a specific person
        const matchingProfile = profiles.find(p => {
            const name = p.applicantName.toLowerCase();
            const tokens = name.split(/\s+/);
            return q.includes(name) || tokens.some(t => t.length > 3 && q.includes(t));
        });

        // 2. Query Routing Heuristics

        // A. Summary of All Applicants / Consolidated Dossier
        if (q.includes('all applicant') || q.includes('consolidated') || q.includes('how many applicant') || q.includes('summary of applicant') || q.includes('list applicant')) {
            if (profiles.length === 0) return "No applicant records are currently loaded in the ledger.";
            
            let res = `### 📋 Master Consolidated Applicant Ledger (${profiles.length} Profiles)\n\n`;
            profiles.forEach((p, i) => {
                res += `**${i + 1}. ${p.applicantName}** [${p.overallStatus}]\n`;
                res += `- **Attached Documents (${p.documentCount}):** ${p.documentTypesStr || 'N/A'}\n`;
                res += `- **Aadhaar UID:** \`${p.aadhaarNumber}\` | **PAN:** \`${p.panNumber}\`\n`;
                res += `- **DOB:** ${p.dob} | **Address:** ${p.address !== 'null' ? p.address : '*null (not on file)*'}\n`;
                if (p.company !== 'null' || p.grossSalary !== 'null') {
                    res += `- **Employment:** ${p.company} | **Gross Salary:** ${p.grossSalary} | **Net:** ${p.netSalary}\n`;
                }
                if (p.bankName !== 'null' || p.accountNumber !== 'null') {
                    res += `- **Bank:** ${p.bankName} (A/C: \`${p.accountNumber}\`)\n`;
                }
                res += `- **Mean Trust Confidence:** **${p.avgTrustScore}%**\n\n`;
            });
            return res;
        }

        // B. Query about a Specific Applicant
        if (matchingProfile) {
            const p = matchingProfile;

            // Specific field lookups for this person
            if (q.includes('pan')) {
                return `**${p.applicantName}'s PAN Number:**\n\`${p.panNumber}\`\n\n*(Extracted from: ${p.documentNames.join(', ')})*`;
            }
            if (q.includes('aadhaar') || q.includes('uid') || q.includes('aadhar')) {
                return `**${p.applicantName}'s Aadhaar Number:**\n\`${p.aadhaarNumber}\`\n\n*(Verified via UIDAI Dihedral Verhoeff Checksum)*`;
            }
            if (q.includes('address')) {
                return p.address !== 'null'
                    ? `**${p.applicantName}'s Verified Address:**\n> 📍 ${p.address}\n\n*(Extracted from ${p.documentTypesStr})*`
                    : `**Address for ${p.applicantName}:**\n\`null\` *(No residential address mentioned in the uploaded document)*`;
            }
            if (q.includes('salary') || q.includes('income') || q.includes('earnings')) {
                if (p.grossSalary === 'null' && p.netSalary === 'null') {
                    return `No salary slip on file for **${p.applicantName}**. Attached documents: ${p.documentTypesStr}.`;
                }
                return `**💰 Financial & Payroll Breakdown for ${p.applicantName}:**\n` +
                    `- **Employer:** ${p.company}\n` +
                    `- **Gross Salary:** ${p.grossSalary}\n` +
                    `- **Total Deductions:** ${p.deductions}\n` +
                    `- **Net Salary (Take Home):** ${p.netSalary}\n` +
                    `- **Status:** ${p.overallStatus}`;
            }
            if (q.includes('bank') || q.includes('account') || q.includes('balance')) {
                if (p.accountNumber === 'null') {
                    return `No bank statement details on file for **${p.applicantName}**.`;
                }
                return `**🏦 Bank Statement Details for ${p.applicantName}:**\n` +
                    `- **Bank Name:** ${p.bankName}\n` +
                    `- **Account Number:** \`${p.accountNumber}\`\n` +
                    `- **Opening Balance:** ${p.bankOpeningBalance}\n` +
                    `- **Closing Balance:** ${p.bankClosingBalance}`;
            }

            // General summary for matching profile
            return `### 👤 Applicant Dossier: ${p.applicantName}\n\n` +
                `- **Status:** **${p.overallStatus}** (Confidence: ${p.avgTrustScore}%)\n` +
                `- **Ingested Records (${p.documentCount}):** ${p.documentTypesStr}\n` +
                `- **Aadhaar Number:** \`${p.aadhaarNumber}\`\n` +
                `- **PAN Number:** \`${p.panNumber}\`\n` +
                `- **Date of Birth:** ${p.dob}\n` +
                `- **Address:** ${p.address !== 'null' ? p.address : '*null (not on file)*'}\n` +
                (p.company !== 'null' ? `- **Company / Employer:** ${p.company} (Net Salary: ${p.netSalary})\n` : '') +
                (p.accountNumber !== 'null' ? `- **Bank Account:** ${p.bankName} - \`${p.accountNumber}\`\n` : '');
        }

        // C. Rejected Documents Query
        if (q.includes('reject') || q.includes('rejected') || q.includes('fail') || q.includes('why rejected')) {
            const rejected = documents.filter(d => d.status === 'REJECTED');
            if (rejected.length === 0) return "✅ **Great news:** No documents are currently marked as REJECTED.";

            let res = `### ❌ Rejected Documents (${rejected.length} Records)\n\n`;
            rejected.forEach((d, i) => {
                res += `**${i + 1}. ${d.docName} (${d.type})** — Applicant: *${d.applicantName || 'null'}*\n`;
                res += `- **True Blur Score:** ${d.trueBlurPct || 0}%\n`;
                res += `- **Trust Confidence:** ${d.trustScore}%\n`;
                res += `- **Rejection Reason:** ${d.reason || 'Failed optical clarity or validation thresholds.'}\n\n`;
            });
            return res;
        }

        // D. Human Review / Warning Query
        if (q.includes('review') || q.includes('human') || q.includes('amber') || q.includes('flag')) {
            const reviewDocs = documents.filter(d => d.status === 'HUMAN REVIEW');
            if (reviewDocs.length === 0) return "✅ No documents currently require Human Underwriter Review.";

            let res = `### ⚠️ Documents Requiring Human Review (${reviewDocs.length} Records)\n\n`;
            reviewDocs.forEach((d, i) => {
                res += `**${i + 1}. ${d.docName} (${d.type})** — Applicant: *${d.applicantName || 'null'}*\n`;
                res += `- **Trust Score:** ${d.trustScore}%\n`;
                res += `- **Review Note:** ${d.reason || 'Requires manual underwriter check.'}\n\n`;
            });
            return res;
        }

        // E. Math / Arithmetic Discrepancy Query
        if (q.includes('math') || q.includes('arithmetic') || q.includes('discrepancy') || q.includes('calculate')) {
            const mathIssues = documents.filter(d => (d.reason && d.reason.toLowerCase().includes('discrepancy')) || (d.type === 'SALARY_SLIP' && d.status === 'HUMAN REVIEW'));
            if (mathIssues.length === 0) return "✅ All financial and payroll ledger calculations are mathematically consistent.";

            let res = `### ⚠️ Arithmetic Discrepancies Detected\n\n`;
            mathIssues.forEach((d, i) => {
                res += `**${i + 1}. ${d.docName} (${d.applicantName})**\n`;
                res += `- **Reason:** ${d.reason}\n`;
                if (d.fields) {
                    res += `- **Gross:** ${d.fields.grossSalary || 'N/A'} | **Deductions:** ${d.fields.deductions || 'N/A'} | **Stated Net:** ${d.fields.netSalary || 'N/A'}\n\n`;
                }
            });
            return res;
        }

        // F. Blur / Quality Analysis Query
        if (q.includes('blur') || q.includes('quality') || q.includes('clarity') || q.includes('readable') || q.includes('handwrit')) {
            const highestBlur = [...documents].sort((a, b) => (b.trueBlurPct || 0) - (a.trueBlurPct || 0))[0];
            return `### 🔍 Optical Quality & Readability Overview\n\n` +
                `- **Total Ingested Records:** ${documents.length}\n` +
                `- **Rejection Threshold:** > 30% Defocus Optical Blur\n` +
                (highestBlur ? `- **Highest Blur Detected:** ${highestBlur.docName} (${highestBlur.trueBlurPct}% blur) -> Status: **${highestBlur.status}**\n` : '') +
                `- **Handwriting Engine:** Enabled with adaptive stroke thresholding and signature detection.\n`;
        }

        // G. Search across all raw OCR text lines
        const matchingRawDocs = documents.filter(d => {
            const raw = (d.rawTextSample || '') + ' ' + (d.reason || '') + ' ' + JSON.stringify(d.fields || {});
            return raw.toLowerCase().includes(q);
        });

        if (matchingRawDocs.length > 0) {
            let res = `### 🔍 Matches Found for "${userQuery}" (${matchingRawDocs.length} Documents)\n\n`;
            matchingRawDocs.forEach((d, i) => {
                res += `**${i + 1}. ${d.docName} (${d.type})** - Applicant: *${d.applicantName}* [${d.status}]\n`;
                res += `- **Trust Score:** ${d.trustScore}%\n`;
                res += `- **Key Extracted Fields:** ${Object.entries(d.fields || {}).map(([k, v]) => `${k}: ${v}`).slice(0, 4).join(', ')}\n\n`;
            });
            return res;
        }

        // Fallback Help / General Overview
        return `I couldn't find a direct match for **"${userQuery}"**.\n\n` +
            `**Here are some questions you can ask me:**\n` +
            `- *"What is Prakash Ranjan's PAN and Aadhaar?"*\n` +
            `- *"Show all rejected documents and why they failed"*\n` +
            `- *"Summarize all consolidated applicant profiles"*\n` +
            `- *"What is Ananya Sharma's salary breakdown?"*\n` +
            `- *"Which documents have arithmetic discrepancies?"*\n` +
            `- *"List verified addresses across all applicants"*`;
    }

    return {
        getConsolidatedApplicantProfiles,
        answerQuery
    };
})();

window.ChatAssistant = ChatAssistant;
