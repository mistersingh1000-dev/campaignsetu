const test=require("node:test"),assert=require("node:assert/strict");
const {load,DB}=require("./test-helpers.cjs");
const u=load("lib/message-usage.ts");
const status=(id,category="marketing",billable=true,s="sent")=>({id,status:s,pricing:{billable,pricing_model:"PMP",category,type:billable?"regular":"free_customer_service"}});
const now=new Date("2026-12-14T10:00:00Z");

test("a message is counted once even when Meta reports sent, delivered and read",async()=>{
 const db=new DB();
 assert.equal(await u.recordMessageUsage(db,"Owner@Example.com",status("wamid.1"),now),true);
 assert.equal(await u.recordMessageUsage(db,"owner@example.com",status("wamid.1","marketing",true,"delivered"),now),false);
 assert.equal(await u.recordMessageUsage(db,"owner@example.com",status("wamid.1","marketing",true,"read"),now),false);
 await u.recordMessageUsage(db,"owner@example.com",status("wamid.2","utility",true),now);
 await u.recordMessageUsage(db,"owner@example.com",status("wamid.3","service",false),now);
 const [month]=await u.listUserUsage(db,"owner@example.com",1);
 assert.equal(month.month,"2026-12");
 assert.deepEqual(month.total,{marketing:1,utility:1,authentication:0,service:1,other:0});
 assert.deepEqual(month.billable,{marketing:1,utility:1,authentication:0,service:0,other:0});
});

test("statuses without pricing and failed messages are not metered",async()=>{
 const db=new DB();
 assert.equal(await u.recordMessageUsage(db,"a@b.com",{id:"x",status:"sent"},now),false);
 assert.equal(await u.recordMessageUsage(db,"a@b.com",status("y","marketing",true,"failed"),now),false);
 assert.equal(u.normalizeCategory("authentication_international"),"authentication");
 assert.equal(u.normalizeCategory("referral_conversion"),"other");
});

test("customers are isolated and monthly admin totals include margin",async()=>{
 const db=new DB();
 for(let i=0;i<10;i++)await u.recordMessageUsage(db,"one@x.com",status("m"+i),now);
 await u.recordMessageUsage(db,"two@x.com",status("t1","authentication"),now);
 const rows=await u.listMonthUsage(db,"2026-12");
 assert.equal(rows.length,2);
 const rates={...u.DEFAULT_RATES,base:{marketing:1,utility:0.1,authentication:0.1,service:0,other:0},markupPercent:20};
 const one=u.estimateUsage(rows.find(r=>r.userId==="one@x.com"),rates);
 assert.deepEqual(one,{metaCost:10,customerCharge:12,margin:2});
 const two=u.estimateUsage(rows.find(r=>r.userId==="two@x.com"),rates);
 assert.equal(two.customerCharge,0.12);
});

test("rates are sanitized and saved by an admin",async()=>{
 const db=new DB();
 assert.deepEqual((await u.getMessageRates(db)).base,u.DEFAULT_RATES.base);
 const saved=await u.saveMessageRates(db,{base:{marketing:"0.9",utility:-5,authentication:"abc"},markupPercent:9999},"admin@x.com");
 assert.equal(saved.base.marketing,0.9);
 assert.equal(saved.base.utility,u.DEFAULT_RATES.base.utility);
 assert.equal(saved.base.authentication,u.DEFAULT_RATES.base.authentication);
 assert.equal(saved.markupPercent,500);
 assert.equal((await u.getMessageRates(db)).updatedBy,"admin@x.com");
});
