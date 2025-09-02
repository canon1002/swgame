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
// ユーザー取得
async function GetUser(req) {
    const authHeader = req.headers["authorization"];
    if (authHeader !== undefined) {
        if (authHeader.split(" ")[0] === "Bearer") {
            try {
                const token = jsonwebtoken_1.default.verify(authHeader.split(" ")[1], config_1.default.jwt_secret || "");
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
// 認証チェック
async function VerifyToken(req) {
    const authHeader = req.headers["authorization"];
    if (authHeader !== undefined) {
        if (authHeader.split(" ")[0] === "Bearer") {
            try {
                const token = jsonwebtoken_1.default.verify(authHeader.split(" ")[1], config_1.default.jwt_secret || "");
                const result = await prisma.user.findFirst({
                    where: {
                        name: token.name,
                    }
                });
                if (result != null && token.exp && Date.now() < token.exp * 1000) {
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
async function handler(req, res) {
    const { method, url } = req;
    // CORS設定
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (method === 'OPTIONS') {
        res.status(200).end();
        return;
    }
    // ルーティング
    if (url === '/scores' && method === 'GET') {
        // スコア一覧取得
        const isAuthenticated = await VerifyToken(req);
        if (!isAuthenticated) {
            res.status(401).json({ error: "authentication required" });
            return;
        }
        const scores = await prisma.score.findMany({
            orderBy: [
                {
                    score: 'desc'
                }
            ],
            include: { user: true },
            take: 5,
        });
        res.json(scores);
        return;
    }
    if (url === '/scores' && method === 'POST') {
        // スコア新規登録
        const isAuthenticated = await VerifyToken(req);
        if (!isAuthenticated) {
            res.status(401).json({ error: "authentication required" });
            return;
        }
        const { score } = req.body;
        const user = await GetUser(req);
        const result = await prisma.score.create({
            data: {
                userId: user.id,
                score: score
            },
        });
        if (result != null) {
            res.json({ status_code: 200 });
        }
        else {
            res.json({ status_code: 500 });
        }
        return;
    }
    if (url === '/users/new' && method === 'POST') {
        // ユーザー新規作成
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
        res.json(result);
        return;
    }
    if (url === '/users/login' && method === 'POST') {
        // ログイン
        const name = req.body.name;
        const saltres = await prisma.user.findFirst({
            where: {
                name: name
            }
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
                res.json({ login_status: "success", token: token });
            }
            else {
                res.json({ login_status: "faild" });
            }
        }
        else {
            res.json({ login_status: "No User found." });
        }
        return;
    }
    // 該当するルートが見つからない場合
    res.status(404).json({ error: "Not Found" });
}
