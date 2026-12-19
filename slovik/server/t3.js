process.env.STORE="memory";process.env.TOKEN_SECRET="x".repeat(32);process.env.INVITE_CODE="K";process.env.ADMIN_EMAIL="t@m.ru";process.env.DEEPSEEK_KEY="kd";process.env.CLAUDE_KEY="kc";
global.setTimeout=(f)=>setImmediate(f);
const {handler}=require("./index.js");const assert=require("assert");const seen=[];
global.fetch=async(url,o)=>{const b=JSON.parse(o.body);seen.push(!!b.thinking);
 if(b.thinking)return {ok:false,status:400,text:async()=>"unknown param thinking"};
 if(url.endsWith("/messages"))return {ok:true,status:200,json:async()=>({content:[{type:"thinking",thinking:"..."},{type:"text",text:'{"a":1}'}],usage:{},stop_reason:"end_turn"})};
 return {ok:true,status:200,json:async()=>({choices:[{message:{content:"",reasoning_content:"long"},finish_reason:"length"}],usage:{}})};};
const call=async(b)=>{const r=await handler({httpMethod:"POST",body:JSON.stringify(b)},{});return {s:r.statusCode,...JSON.parse(r.body)};};
(async()=>{const r=await call({a:"register",name:"Аня",email:"a@m.ru",password:"12345678",code:"K"});
 const g=await call({a:"ai",token:r.token,kind:"grade",prompt:"x"});assert.equal(g.text,'{"a":1}');
 const f=await call({a:"ai",token:r.token,kind:"fast",prompt:"x"});assert.equal(f.error,"only_thinking");
 assert.deepEqual(seen,[true,false,true,false,false,false,false]);
 // обрезанный JSON: повтор с удвоенным лимитом
 const mx=[];global.fetch=async(url,o)=>{const b=JSON.parse(o.body);mx.push(b.max_tokens);return {ok:true,status:200,json:async()=>mx.length<2?{content:[{type:"text",text:'{"a":1,"n":["об'}],usage:{},stop_reason:"max_tokens"}:{content:[{type:"text",text:'{"a":1}'}],usage:{},stop_reason:"end_turn"}};};
 const c=await call({a:"ai",token:r.token,kind:"grade",prompt:"y",json:true,max:700});assert.equal(c.text,'{"a":1}');assert.deepEqual(mx,[700,1400]);
 // 502 -> повтор
 let k=0;global.fetch=async()=>(++k<3?{ok:false,status:502,text:async()=>"bad gw"}:{ok:true,status:200,json:async()=>({content:[{type:"text",text:"ок"}],usage:{}})});
 assert.equal((await call({a:"ai",token:r.token,kind:"grade",prompt:"z"})).text,"ок");
 console.log("retry tests passed");})().catch(e=>{console.error(e);process.exit(1)});
