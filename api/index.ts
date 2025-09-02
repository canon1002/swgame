import { Request, Response } from "express";
import { PrismaClient, User } from "@prisma/client";
import { createHash,randomBytes}from "crypto";
import jwt from "jsonwebtoken";
import config from "./config";

const prisma = new PrismaClient();

// ユーザー取得
async function GetUser(req: Request): Promise<User | {}> {
	const authHeader = req.headers["authorization"];
	if(authHeader !== undefined){
		if(authHeader.split(" ")[0] === "Bearer"){
			try{
				const token = jwt.verify(authHeader.split(" ")[1],config.jwt_secret || "") as jwt.JwtPayload;
				
				const result = await prisma.user.findFirst(
					{
						where: {
							name: token.name,
						}
					}
				);

				if(result != null && token.exp && Date.now() < token.exp * 1000){
					return result;
				}

			} catch (e:any){
				console.log(e.message);
			}
		}
	}
	return {};
}

// 認証チェック
async function VerifyToken(req: Request): Promise<boolean> {
	const authHeader = req.headers["authorization"];

	if(authHeader !== undefined){
		if(authHeader.split(" ")[0] === "Bearer"){
			try{
				const token = jwt.verify(authHeader.split(" ")[1],config.jwt_secret || "") as jwt.JwtPayload;
				
				const result = await prisma.user.findFirst(
					{
						where: {
							name: token.name,
						}
					}
				);

				if(result != null && token.exp && Date.now() < token.exp * 1000){
					return true;
				}

			} catch (e:any){
				console.log(e.message);
			}
		}
	}
	return false;
}

export default async function handler(req: Request, res: Response) {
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
		const user: any = await GetUser(req);

		const result = await prisma.score.create({
			data: {
				userId: user.id,
				score: score
			},
		});

		if(result != null){
			res.json({ status_code: 200 });
		}
		else{
			res.json({ status_code: 500});
		}
		return;
	}

	if (url === '/users/new' && method === 'POST') {
		// ユーザー新規作成
		const name = req.body.name;
		const salt = randomBytes(8).toString('hex');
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
		return;
	}

	if (url === '/users/login' && method === 'POST') {
		// ログイン
		const name = req.body.name;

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
				const token = jwt.sign({ name: name },config.jwt_secret || "" , {expiresIn: '1h' });
				res.json({ login_status: "success", token: token });
			}
			else{
				res.json({ login_status: "faild" });
			}
		}else{
			res.json({ login_status: "No User found."})
		}
		return;
	}

	// 該当するルートが見つからない場合
	res.status(404).json({ error: "Not Found" });
}
