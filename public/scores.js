"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = handler;
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function handler(req, res) {
    try {
        if (req.method === 'GET') {
            // スコア一覧を返す（ユーザー情報も含む）
            const scores = await prisma.score.findMany({
                include: {
                    user: true
                },
                orderBy: {
                    score: 'desc'
                }
            });
            res.status(200).json({
                message: 'Scores retrieved successfully',
                scores
            });
        }
        else if (req.method === 'POST') {
            // 新しいスコアを追加
            const { userId, score } = req.body;
            if (!userId || !score) {
                return res.status(400).json({ error: 'UserId and score are required' });
            }
            const newScore = await prisma.score.create({
                data: {
                    userId: parseInt(userId),
                    score: parseInt(score)
                },
                include: {
                    user: true
                }
            });
            res.status(201).json({
                message: 'Score added successfully',
                data: newScore
            });
        }
        else {
            res.setHeader('Allow', ['GET', 'POST']);
            res.status(405).json({ error: `Method ${req.method} not allowed` });
        }
    }
    catch (error) {
        console.error('API Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
    finally {
        await prisma.$disconnect();
    }
}
