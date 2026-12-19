process.env.STORE="memory";process.env.TOKEN_SECRET="x".repeat(32);process.env.INVITE_CODE="klass9";process.env.ADMIN_EMAIL="t@t.ru";process.env.DEEPSEEK_KEY="kd";process.env.CLAUDE_KEY="kc";
const {handler}=require("./index.js");const assert=require("assert");
global.fetch=async(url)=>({ok:true,status:200,json:async()=>({choices:[{message:{content:"ок"}}],usage:{prompt_tokens:100,completion_tokens:50}})});
const call=async(b)=>{const r=await handler({httpMethod:"POST",body:JSON.stringify(b)},{});return {s:r.statusCode,...JSON.parse(r.body)};};
(async()=>{
  const T=(await call({a:"register",email:"t@t.ru",password:"teachpass",name:"Егор",code:"KLASS9"})).token;
  const cl=await call({a:"classAdd",token:T,name:"9Б"});assert(cl.class.code.length===6);assert.equal(cl.classes.length,2);
  const A=(await call({a:"register",email:"a@a.ru",password:"12345678",name:"Аня",code:"klass9"})).token;
  const Bt=(await call({a:"register",email:"b@b.ru",password:"12345678",name:"Боря",code:cl.class.code})).token;
  assert.equal((await call({a:"classAdd",token:A,name:"x"})).error,"forbidden");
  await call({a:"save",token:A,data:{points:50,streak:2},summary:{topics:[["Пунктуация",0.4,10]],days:["2026-12-19"]}});
  let st=await call({a:"students",token:T});assert.equal(st.list.length,2);const anya=st.list.find(x=>x.name==="Аня");assert.equal(anya.topics[0][1],0.4);assert.equal(anya.cls,"KLASS9");
  // homework for main class only
  const hw=(await call({a:"hwAdd",token:T,cls:"KLASS9",kind:"topic",ref:"punkt",n:8,title:"Пунктуация",due:Date.now()+864e5})).hw;
  let mA=await call({a:"mine",token:A}),mB=await call({a:"mine",token:Bt});assert.equal(mA.hw.length,1);assert.equal(mB.hw.length,0);
  await call({a:"hwDone",token:A,id:hw.id,score:6,max:8});await call({a:"hwDone",token:A,id:hw.id,score:4,max:8});
  assert.equal((await call({a:"hwDone",token:Bt,id:hw.id,score:8,max:8})).error,"no_hw");
  const all=await call({a:"hwAll",token:T});assert.equal(all.list[0].results[0].score,6);assert.equal(all.list[0].results[0].tries,2);
  // submit + review -> message
  const sub=await call({a:"submit",token:A,kind:"essay",title:"Сочинение 13.2",text:"Текст сочинения",ai:{ck1:1},total:5,max:8});
  const w=await call({a:"works",token:T});assert.equal(w.list.length,1);
  assert.equal((await call({a:"work",token:Bt,key:sub.key})).error,"forbidden");
  await call({a:"review",token:T,key:sub.key,total:6,comment:"Хорошо, добавь вывод"});
  mA=await call({a:"mine",token:A});assert.equal(mA.subs[0].teacher.total,6);assert.equal(mA.inbox.at(-1).kind,"review");
  // messages
  await call({a:"message",token:T,uid:[anya.uid],kind:"praise",text:"Молодец!"});mA=await call({a:"mine",token:A});assert.equal(mA.inbox.at(-1).text,"Молодец!");
  // custom questions
  await call({a:"cqAdd",token:T,cls:"KLASS9",q:"2+2?",opts:["4","5"],ans:0});assert.equal((await call({a:"mine",token:A})).cq.length,1);
  assert.equal((await call({a:"cqAdd",token:T,cls:"KLASS9",q:"x",opts:["1"],ans:0})).error,"bad_question");
  // limits + spend
  await call({a:"setLimit",token:T,uid:anya.uid,fast:1,grade:0});
  assert((await call({a:"ai",token:A,kind:"fast",prompt:"p"})).ok);assert.equal((await call({a:"ai",token:A,kind:"fast",prompt:"p2"})).error,"fast_limit");
  st=await call({a:"students",token:T});assert.equal(st.list.find(x=>x.name==="Аня").spend.fn,1);
  // student card + move
  const card=await call({a:"student",token:T,uid:anya.uid});assert.equal(card.subs.length,1);assert.equal(card.subs[0].text,undefined);
  await call({a:"moveStudent",token:T,uid:anya.uid,code:cl.class.code});assert.equal((await call({a:"mine",token:A})).hw.length,0);
  // parent report
  const rt=(await call({a:"parentLink",token:T,uid:anya.uid})).rt;const rep=await call({a:"report",rt});assert.equal(rep.name,"Аня");
  assert.equal((await call({a:"load",token:rt})).s,401);assert.equal((await call({a:"report",rt:A})).error,"bad_link");
  // health GET
  const h=JSON.parse((await handler({httpMethod:"GET"},{})).body);assert.equal(h.db,"ok");
  console.log("teacher tests passed");
})().catch(e=>{console.error(e);process.exit(1)});
