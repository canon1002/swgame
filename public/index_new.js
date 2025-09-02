"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = handler;
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const config_1 = __importDefault(require("./config"));
const prisma = new client_1.PrismaClient();
async function VerifyToken(req) {
    const authHeader = req.headers["authorization"];
    if (authHeader !== undefined) {
        if (authHeader.toString().split(" ")[0] === "Bearer") {
            try {
                const token = jsonwebtoken_1.default.verify(authHeader.toString().split(" ")[1], config_1.default.jwt_secret || "");
                const result = await prisma.user.findFirst({
                    where: {
                        name: token.name,
                    }
                });
                if (result != null && token.exp && Date.now() < token.exp * 1000) {
                    console.log(token);
                    return true;
                }
            }
            catch (e) {
                console.log(e.message);
            }
        }
    }
    return false;
}
// ユーザー取得
async function GetUser(req) {
    const authHeader = req.headers["authorization"];
    if (authHeader !== undefined) {
        if (authHeader.toString().split(" ")[0] === "Bearer") {
            try {
                const token = jsonwebtoken_1.default.verify(authHeader.toString().split(" ")[1], config_1.default.jwt_secret || "");
                const result = await prisma.user.findFirst({
                    where: {
                        name: token.name,
                    }
                });
                if (result != null && token.exp && Date.now() < token.exp * 1000) {
                    return result;
                }
            }
            catch (e) {
                console.log(e.message);
            }
        }
    }
    return {};
}
async function handler(req, res) {
    console.log(`[DEBUG] ${req.method} ${req.url}`);
    const { method } = req;
    const path = req.url?.split('?')[0] || '/';
    try {
        // /scores ルート
        if (path === '/scores') {
            if (method === 'GET') {
                const isAuthorized = await VerifyToken(req);
                if (!isAuthorized) {
                    return res.status(401).json({ error: "auth error" });
                }
                const scores = await prisma.score.findMany({
                    orderBy: [{ score: 'desc' }],
                    include: { user: true },
                    take: 5,
                });
                return res.json(scores);
            }
            else if (method === 'POST') {
                const isAuthorized = await VerifyToken(req);
                if (!isAuthorized) {
                    return res.status(401).json({ error: "auth error" });
                }
                const { score } = req.body;
                const user = await GetUser(req);
                if (!user.id) {
                    return res.status(400).json({ error: "User not found" });
                }
                const result = await prisma.score.create({
                    data: {
                        userId: user.id,
                        score: score
                    },
                });
                if (result != null) {
                    return res.json({ status_code: 200 });
                }
                else {
                    return res.json({ status_code: 500 });
                }
            }
        }
        // /users/new ルート
        else if (path === '/users/new' && method === 'POST') {
            const name = req.body.name;
            const salt = (0, crypto_1.randomBytes)(8).toString('hex');
            const password = (0, crypto_1.createHash)('sha256').update(req.body.password + salt + config_1.default.pepper, 'utf8').digest('hex');
            const result = await prisma.user.create({
                data: {
                    name,
                    password,
                    salt
                },
            });
            return res.json(result);
        }
        // /users/login ルート  
        else if (path === '/users/login' && method === 'POST') {
            const name = req.body.name;
            const saltres = await prisma.user.findFirst({
                where: { name: name }
            });
            if (saltres != null) {
                const salt = saltres.salt;
                const password = (0, crypto_1.createHash)('sha256').update(req.body.password + salt + config_1.default.pepper, 'utf8').digest('hex');
                const result = await prisma.user.findFirst({
                    where: {
                        name: name,
                        password: password
                    }
                });
                if (result != null) {
                    const token = jsonwebtoken_1.default.sign({ name: name }, config_1.default.jwt_secret || "", { expiresIn: '1h' });
                    return res.json({ login_status: "success", token: token });
                }
                else {
                    return res.json({ login_status: "faild" });
                }
            }
            else {
                return res.json({ login_status: "No User found." });
            }
        }
        // ルートパス
        else if (path === '/') {
            return res.json({ message: "API is running", available_endpoints: ["/scores", "/users/new", "/users/login"] });
        }
        // ルートが見つからない場合
        else {
            return res.status(404).json({ error: "Not Found", path: path, method: method });
        }
    }
    catch (error) {
        console.error('API Error:', error);
        return res.status(500).json({ error: "Internal server error" });
    }
    finally {
        await prisma.$disconnect();
    }
}
