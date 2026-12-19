process.env.STORE="memory";process.env.TOKEN_SECRET="x".repeat(32);process.env.INVITE_CODE="KLASS9";process.env.ADMIN_EMAIL="teacher@mail.ru";process.env.DEEPSEEK_KEY="kd";process.env.CLAUDE_KEY="kc";process.env.LIMIT_GRADE="2";
const {handler}=require("./index.js");const assert=require("assert");
const calls=[];global.fetch=async(url,o)=>{calls.push({url,h:o.headers,b:JSON.parse(o.body)});
  return {ok:true,status:200,json:async()=>url.endsWith("/messages")?{content:[{text:'{"s":1}'}],usage:{input_tokens:10,output_tokens:5}}:{choices:[{message:{content:"ок"}}],usage:{prompt_tokens:7,completion_tokens:3}}};};
const call=async(b)=>{const r=await handler({httpMethod:"POST",body:JSON.stringify(b)},{});return {s:r.statusCode,...JSON.parse(r.body)};};
(async()=>{
  assert.equal((await call({a:"register",email:"a@b.ru",password:"12345678",name:"Аня",code:"bad"})).error,"bad_code");
  assert.equal((await call({a:"register",email:"a@b.ru",password:"123",name:"Аня",code:"KLASS9"})).error,"short_password");
  const r=await call({a:"register",email:"A@b.ru ",password:"12345678",name:"Аня",code:"KLASS9"});assert(r.ok&&r.token);
  assert.equal((await call({a:"register",email:"a@b.ru",password:"12345678",name:"Аня",code:"KLASS9"})).error,"exists");
  const t=await call({a:"register",email:"teacher@mail.ru",password:"teachpass",name:"Егор",code:"KLASS9"});assert(t.user.admin);
  assert.equal((await call({a:"login",email:"a@b.ru",password:"wrongpass"})).s,401);
  const l=await call({a:"login",email:"a@b.ru",password:"12345678"});assert(l.ok);
  assert.equal((await call({a:"load",token:"zzz"})).s,401);
  assert.equal((await call({a:"load",token:l.token})).data,null);
  await call({a:"save",token:l.token,data:{points:120,streak:3,exams:[{s:20}]}});
  assert.equal((await call({a:"load",token:l.token})).data.points,120);
  // другой ученик не видит чужой прогресс
  const b2=await call({a:"register",email:"b@b.ru",password:"87654321",name:"Боря",code:"KLASS9"});
  assert.equal((await call({a:"load",token:b2.token})).data,null);
  assert.equal((await call({a:"students",token:l.token})).error,"forbidden");
  const st=await call({a:"students",token:t.token});assert.equal(st.list.length,2);assert.equal(st.list.find(x=>x.email==="a@b.ru").xp,120);
  // ИИ
  const f=await call({a:"ai",token:l.token,kind:"fast",prompt:"привет"});assert.equal(f.text,"ок");
  const g=await call({a:"ai",token:l.token,kind:"grade",prompt:"оцени",json:true});assert.equal(g.text,'{"s":1}');
  await call({a:"ai",token:l.token,kind:"grade",prompt:"оцени2"});
  assert.equal((await call({a:"ai",token:l.token,kind:"grade",prompt:"оцени3"})).text,'{"s":1}');
  assert.equal(calls[0].h.Authorization,"Bearer kd");assert.equal(calls[1].h["x-api-key"],"kc");assert(calls[1].url.endsWith("/v1/messages"));
  assert.equal(calls[1].b.temperature,undefined);assert.equal(calls[1].b.thinking.type,"between_tools");assert.equal(typeof calls[0].b.temperature,"number");
  // смена пароля отзывает старые токены, сброс учителем
  const pw=await call({a:"password",token:l.token,old:"12345678",password:"newpass99"});assert(pw.token);
  assert.equal((await call({a:"load",token:l.token})).s,401);
  const rs=await call({a:"reset",token:t.token,email:"a@b.ru"});assert(rs.password);
  assert((await call({a:"login",email:"a@b.ru",password:rs.password})).ok);
  // блокировка перебора
  for(let i=0;i<8;i++)await call({a:"login",email:"b@b.ru",password:"x"});
  assert.equal((await call({a:"login",email:"b@b.ru",password:"87654321"})).error,"locked");
  console.log("all server tests passed");
})().catch(e=>{console.error(e);process.exit(1)});
