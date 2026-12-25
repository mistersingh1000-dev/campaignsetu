const test=require('node:test'),assert=require('node:assert/strict');
const {load,DB:BaseDB}=require('./test-helpers.cjs');
class DB extends BaseDB{ref(key){const r=super.ref(key);r.delete=async()=>{this.map.delete(key);};return r;}}
const maker=load('lib/ad-maker.ts');
const ads=load('lib/ad-store.ts');
const maps=load('lib/maps-listing.ts',{'./ad-maker':maker});
const store=load('lib/listing-store.ts',{'./ad-store':ads,'./maps-listing':maps});
const OWNER='owner@x.com';
const input={kind:'shop',name:'Sharma Traders',category:'Hardware store',address:'Shop 12, Main Bazaar',area:'Model Town',city:'Ludhiana',state:'Punjab',pincode:'141001',lat:30.901,lng:75.8573,phone:'+91 98765 43210',website:'',days:[0,1,2],opens:'09:30',closes:'20:00',description:''};
const failed=change=>maps.listingChecks(maps.cleanListing({...input,...change})).filter(c=>c.must&&!c.ok).map(c=>c.id);

test('a full shop listing is ready and an empty one is not',()=>{
 assert.deepEqual(failed({}),[]);
 assert.equal(maps.listingProgress(maps.cleanListing(null)).ready,false);
});
test('checks follow the Google listing rules',()=>{
 assert.deepEqual(failed({name:'Sharma Traders 98765 43210'}),['name_clean']);
 assert.deepEqual(failed({name:'sharmatraders.com'}),['name_clean']);
 assert.deepEqual(failed({address:'P.O. Box 44'}),['po_box']);
 assert.deepEqual(failed({pincode:'1410'}),['pincode']);
 assert.deepEqual(failed({phone:'12345'}),['phone']);
 assert.deepEqual(failed({website:'shop'}),['website']);
 assert.deepEqual(failed({days:[]}),['days']);
 assert.deepEqual(failed({kind:'visit'}),['areas'],'a business that travels must say where');
 assert.deepEqual(failed({description:'See www.shop.in for more'}),['description_links']);
 assert.deepEqual(failed({description:'We sell [products] here'}),['placeholder']);
});
test('bad values are cleaned',()=>{
 const d=maps.cleanListing({...input,kind:'x',lat:200,lng:75,days:[6,9,'1',0],opens:'25:00',description:'a'.repeat(900)});
 assert.equal(d.kind,'');assert.equal(d.lat,null);assert.equal(d.lng,null,'half a location is dropped');
 assert.deepEqual(d.days,[0,6]);assert.equal(d.opens,'10:00');assert.equal(d.description.length,750);
});
test('copy rows and links carry the customer answers',()=>{
 const d=maps.cleanListing({...input,kind:'both',serviceAreas:'Khanna'});
 const rows=Object.fromEntries(maps.listingCopyRows(d).map(r=>[r.label,r.value]));
 assert.equal(rows.Address,'Shop 12, Main Bazaar, Model Town, Ludhiana, Punjab 141001');
 assert.equal(rows.Hours,'Mon, Tue, Wed: 9:30 AM - 8:00 PM');
 assert.equal(rows['Service areas'],'Khanna');assert.equal('Website' in rows,false);
 assert.equal(maps.mapsPinUrl(d),'https://www.google.com/maps/search/?api=1&query=30.901%2C75.8573');
});
test('only Google Maps links are accepted',()=>{
 for(const ok of ['https://maps.app.goo.gl/abc','https://www.google.com/maps/place/x','https://www.google.co.in/maps?cid=1','https://share.google/abc'])assert.equal(maps.isMapsLink(ok),true,ok);
 for(const bad of ['http://maps.app.goo.gl/abc','https://google.com.evil.in/maps','https://www.google.com/search?q=x','javascript:alert(1)','https://maps.app.goo.gl/',''])assert.equal(maps.isMapsLink(bad),false,bad);
});
test('a listing moves draft, submitted, live and stays private to its owner',async()=>{
 const db=new DB();const {id}=await store.createListing(db,OWNER);
 await assert.rejects(store.updateListing(db,OWNER,id,{status:'submitted'}),e=>e.status===409);
 await store.updateListing(db,OWNER,id,{input});
 assert.equal((await store.updateListing(db,OWNER,id,{status:'submitted'})).status,'submitted');
 await assert.rejects(store.updateListing(db,OWNER,id,{status:'live',mapsUrl:'https://evil.in'}),e=>e.status===400);
 const live=await store.updateListing(db,OWNER,id,{status:'live',mapsUrl:' https://maps.app.goo.gl/abc '});
 assert.equal(live.mapsUrl,'https://maps.app.goo.gl/abc');assert.equal(live.input.name,'Sharma Traders');
 for(const work of [()=>store.getListing(db,'other@x.com',id),()=>store.updateListing(db,'other@x.com',id,{input}),()=>store.deleteListing(db,'other@x.com',id)])await assert.rejects(work,e=>e.status===404);
 assert.equal((await store.listListings(db,'other@x.com')).length,0);
 await store.deleteListing(db,OWNER,id);assert.equal((await store.listListings(db,OWNER)).length,0);
});
