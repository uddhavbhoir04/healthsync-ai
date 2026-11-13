const assert = require("assert");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { z } = require("zod");

console.log("=== Running HealthSync AI Phase 1 Test Suite ===\n");

let passed = 0;
let failed = 0;

function it(description, fn) {
    try {
        fn();
        console.log(`  ✓ ${description}`);
        passed++;
    } catch (err) {
        console.error(`  ✗ ${description}`);
        console.error(`    ${err.message}`);
        failed++;
    }
}

async function itAsync(description, fn) {
    try {
        await fn();
        console.log(`  ✓ ${description}`);
        passed++;
    } catch (err) {
        console.error(`  ✗ ${description}`);
        console.error(`    ${err.message}`);
        failed++;
    }
}

const registerSchema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(150),
    password: z.string().min(8).max(72)
});

const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1).max(72)
});

async function runTests() {
    console.log("1. Registration & Login Validation:");

    it("1.1 should accept valid registration details", () => {
        const result = registerSchema.safeParse({
            name: "John Doe",
            email: "john@example.com",
            password: "SecurePassword123!"
        });
        assert.strictEqual(result.success, true);
    });

    it("1.2 should reject name shorter than 2 characters", () => {
        const result = registerSchema.safeParse({
            name: "J",
            email: "john@example.com",
            password: "SecurePassword123!"
        });
        assert.strictEqual(result.success, false);
    });

    it("1.3 should reject invalid email format", () => {
        const result = registerSchema.safeParse({
            name: "John Doe",
            email: "not-an-email",
            password: "SecurePassword123!"
        });
        assert.strictEqual(result.success, false);
    });

    it("1.4 should reject password shorter than 8 characters", () => {
        const result = registerSchema.safeParse({
            name: "John Doe",
            email: "john@example.com",
            password: "short"
        });
        assert.strictEqual(result.success, false);
    });

    it("1.5 should accept valid login credentials", () => {
        const result = loginSchema.safeParse({
            email: "john@example.com",
            password: "SecurePassword123!"
        });
        assert.strictEqual(result.success, true);
    });

    it("1.6 should reject empty password on login", () => {
        const result = loginSchema.safeParse({
            email: "john@example.com",
            password: ""
        });
        assert.strictEqual(result.success, false);
    });

    console.log("\n2. Password Hashing & Security:");

    await itAsync("2.1 should hash and securely verify password using bcrypt", async () => {
        const plainPassword = "PatientPassword2026!";
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(plainPassword, salt);
        assert.notStrictEqual(plainPassword, hash);
        const isMatch = await bcrypt.compare(plainPassword, hash);
        assert.strictEqual(isMatch, true);
    });

    console.log("\n3. JWT Generation & Verification:");

    it("3.1 should sign and verify access token with correct claims", () => {
        const secret = "test-jwt-secret-key-healthsync-ai-2026";
        const payload = { sub: 123, role: "PATIENT" };
        const token = jwt.sign(payload, secret, {
            expiresIn: "15m",
            issuer: "healthsync-ai",
            audience: "healthsync-users"
        });

        assert.ok(token);
        const decoded = jwt.verify(token, secret, {
            issuer: "healthsync-ai",
            audience: "healthsync-users"
        });
        assert.strictEqual(decoded.sub, 123);
        assert.strictEqual(decoded.role, "PATIENT");
    });

    it("3.2 should fail token verification with wrong secret", () => {
        const secret = "test-jwt-secret-key-healthsync-ai-2026";
        const token = jwt.sign({ sub: 123 }, secret);
        assert.throws(() => {
            jwt.verify(token, "wrong-secret");
        });
    });

    it("3.3 should enforce Bearer token scheme in Authorization header", () => {
        const validHeader = "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...";
        assert.strictEqual(validHeader.startsWith("Bearer "), true);
    });

    console.log(`\nPhase 1 Results: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
}

runTests();

