import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { createHash } from "crypto";
import jwt from "jsonwebtoken";
import config from "../config";

const prisma = new PrismaClient();

export default async function handler(req: Request, res: Response) {
	if (req.method === 'POST') {
		const name = req.body.name;

		// ユーザー名からソルトを取得する
		const saltres: any = await prisma.user.findFirst({
			where:{
				name: name
			}
		});

		if(saltres != null){
			const salt: any = saltres.salt;
			const password = createHash('sha256').update(req.body.password + salt + config.pepper, 'utf8').digest('hex');
			const result: any = await prisma.user.findFirst({
				where:{
					name: name,
					password: password
				}
			});
				
			if(result != null){
				// ログイン成功時、jwtを返すようにする
				const token = jwt.sign({ name: name },config.jwt_secret || "" , {expiresIn: '1h' });

				res.json({ login_status: "success", token: token });
			}
			else{
				res.json({ login_status: "faild" });
			}
			
		}else{
			res.json({ login_status: "No User found."})
		}
	} else {
		res.status(405).json({ error: 'Method not allowed' });
	}
}
