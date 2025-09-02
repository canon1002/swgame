import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "crypto";
import jwt from "jsonwebtoken";
import config from "../config";

const prisma = new PrismaClient();

export default async function handler(req: Request, res: Response) {
	if (req.method === 'POST') {
		const name = req.body.name;
		// 8文字のソルトを生成
		const salt = randomBytes(8).toString('hex');
		// パスワードのハッシュ化
		const password = createHash('sha256').update(
			req.body.password + salt + config.pepper ,'utf8').digest('hex');

		const result = await prisma.user.create({
			data: {
				name,
				password,
				salt
			},
		});

		res.json(result);
	} else {
		res.status(405).json({ error: 'Method not allowed' });
	}
}
