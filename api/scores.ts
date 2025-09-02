import { Request, Response } from "express";
import { PrismaClient, User } from "@prisma/client";
import jwt from "jsonwebtoken";
import config from "./config";

const prisma = new PrismaClient();

async function VerifyToken(req: Request, res: Response, next: any){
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
					console.log(token);
					next();
				}
				else{
					res.json({ error: "auth error"})
				}

			} catch (e:any){
				console.log(e.message);
				res.json({ error: e.message})
			}
		}
		else{
			res.json({ error: "header format error" })
		}
	}
	else{
		res.json({ error: "header error"})
	}
}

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

export default async function handler(req: Request, res: Response) {
	if (req.method === 'GET') {
		// VerifyTokenをインライン化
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
						// 認証成功 - スコア一覧を取得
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
					else{
						res.json({ error: "auth error"})
						return;
					}

				} catch (e:any){
					console.log(e.message);
					res.json({ error: e.message})
					return;
				}
			}
			else{
				res.json({ error: "header format error" })
				return;
			}
		}
		else{
			res.json({ error: "header error"})
			return;
		}
	} else if (req.method === 'POST') {
		// スコア 新規登録
		const authHeader = req.headers["authorization"];

		if(authHeader !== undefined){
			if(authHeader.split(" ")[0] === "Bearer"){
				try{
					const token = jwt.verify(authHeader.split(" ")[1],config.jwt_secret || "") as jwt.JwtPayload;
					
					const user = await prisma.user.findFirst(
						{
							where: {
								name: token.name,
							}
						}
					);

					if(user != null && token.exp && Date.now() < token.exp * 1000){
						// 認証成功 - スコアを作成
						const { score } = req.body;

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
					else{
						res.json({ error: "auth error"})
						return;
					}

				} catch (e:any){
					console.log(e.message);
					res.json({ error: e.message})
					return;
				}
			}
			else{
				res.json({ error: "header format error" })
				return;
			}
		}
		else{
			res.json({ error: "header error"})
			return;
		}
	} else {
		res.status(405).json({ error: 'Method not allowed' });
	}
}
