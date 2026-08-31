/**
 * DocVerify - Verhoeff Checksum Algorithm Engine
 * Implementation of UIDAI dihedral group D5 checksum permutation
 */

const VerhoeffEngine = (function () {
    // The multiplication table (d)
    const d = [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
        [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
        [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
        [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
        [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
        [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
        [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
        [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
        [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
    ];

    // The permutation table (p)
    const p = [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
        [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
        [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
        [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
        [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
        [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
        [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
    ];

    // The inverse table (inv)
    const inv = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

    /**
     * Validates a numeric string using the Verhoeff algorithm.
     * @param {string} numStr 
     * @returns {boolean}
     */
    function validate(numStr) {
        if (!numStr) return false;
        const str = String(numStr);
        // Masked Aadhaar numbers (containing X, x, or *) cannot have checksum verified
        if (/[Xx*]/.test(str)) {
            return false;
        }
        const cleaned = str.replace(/\s+/g, '').replace(/[^0-9]/g, '');
        if (cleaned.length !== 12) return false;

        let c = 0;
        const len = cleaned.length;
        for (let i = 0; i < len; i++) {
            const digit = parseInt(cleaned.charAt(len - 1 - i), 10);
            c = d[c][p[i % 8][digit]];
        }
        return c === 0;
    }

    /**
     * Generates the Verhoeff checksum digit for a number sequence.
     * @param {string} numStr 
     * @returns {number}
     */
    function generate(numStr) {
        if (!numStr) return 0;
        const cleaned = String(numStr).replace(/\s+/g, '').replace(/[^0-9]/g, '');
        let c = 0;
        const len = cleaned.length;
        for (let i = 0; i < len; i++) {
            const digit = parseInt(cleaned.charAt(len - 1 - i), 10);
            c = d[c][p[(i + 1) % 8][digit]];
        }
        return inv[c];
    }

    /**
     * Generates step-by-step diagnostic breakdown for educational UI and QA chatbot.
     */
    function getDiagnosticTrace(numStr) {
        const cleaned = String(numStr).replace(/\s+/g, '').replace(/[^0-9]/g, '');
        const steps = [];
        let c = 0;
        const len = cleaned.length;

        for (let i = 0; i < len; i++) {
            const digit = parseInt(cleaned.charAt(len - 1 - i), 10);
            const permuted = p[i % 8][digit];
            const prevC = c;
            c = d[c][permuted];
            steps.push({
                pos: i,
                digit: digit,
                permuted: permuted,
                prevC: prevC,
                nextC: c
            });
        }

        return {
            input: cleaned,
            valid: c === 0,
            finalC: c,
            steps: steps
        };
    }

    return {
        validate,
        generate,
        getDiagnosticTrace
    };
})();

// Attach to window
window.VerhoeffEngine = VerhoeffEngine;
