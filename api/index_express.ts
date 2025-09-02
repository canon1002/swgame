import express, { Request, Response } from "express";
import { PrismaClient, User } from "@prisma/client";
import { createHash,randomBytes}from "crypto";
import jwt from "jsonwebtoken";
import config from "./config";

const app: express.Application = express();

const PORT = config.port;
const prisma = new PrismaClient();

app.use(express.json());

app.listen(PORT,() => {
	console.log("Server is runnning on PORT:",PORT);
});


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
			
				// tokenエラー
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

// ユーザー取得
async function GetUser(req: express.Request): Promise<User | {}> {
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
			
				// tokenエラー
				console.log(e.message);
			}
		}
	
	}
	return {};
}

// GET (スコア一覧取得)
app.get("/scores", VerifyToken , async(req: express.Request, res: express.Response) : Promise<void> => {
	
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
});

// POST (スコア 新規登録) 
app.post("/scores", VerifyToken ,async (req: express.Request, res: express.Response) : Promise<void> => {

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

});

// POST (ユーザー 新規作成)
app.post("/users/new",async (req: express.Request, res: express.Response) : Promise<void> => {

	const name = req.body.name;
	// 8文字のソルトを生成 (本当はもっと長い方が良い)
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

});

// ログイン
app.post("/users/login",async (req: express.Request, res: express.Response) : Promise<void> => {
	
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
});


export default app;
