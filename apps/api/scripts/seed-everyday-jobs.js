import {connectDb} from '../src/db.js';
// Fictional sample records only. Existing records are never overwritten.
const categories=[
 ['Agriculture',['Farm harvesting helper','Field irrigation assistant','Sowing and nursery helper','Tractor driver for field work','Vegetable picking helper','Farm equipment cleaning']],
 ['Dairy',['Dairy farm helper','Cattle feeding assistant','Milk collection helper','Animal shed cleaning']],
 ['Construction',['Mason for brickwork','Construction site helper','House painting helper','Tile fitting assistant','Cement mixing helper','Roof repair assistant']],
 ['Household',['Cooking helper for home','Household laundry helper','Grocery shopping helper','Utensil washing helper','Home moving helper']],
 ['Cleaning',['Home cleaning helper','Shop cleaning helper','Water tank cleaning assistance','Street and compound cleaning']],
 ['Plumbing',['Plumber for leaking tap','Bathroom fitting helper','Water pipe repair helper','Hand pump repair helper']],
 ['Electrical',['Electrician for fan repair','Switchboard repair electrician','Solar panel installation helper','Motor and pump electrician']],
 ['Delivery',['Gas cylinder delivery helper','Grocery delivery rider','Parcel delivery assistant','Milk delivery helper','Local goods transport helper']],
 ['Care',['Elder care companion','Child care helper','Patient attendant','Disability support companion']],
 ['Teaching',['Primary school home tutor','Computer basics trainer','Spoken English tutor','Maths tutor']],
 ['Retail',['General store assistant','Vegetable shop helper','Retail billing assistant','Warehouse stock helper']],
 ['Food',['Tea stall helper','Restaurant kitchen helper','Roti maker','Catering event helper']],
 ['Transport',['Local driver','Auto driver','Goods loading helper','Vehicle washing assistant']],
 ['Repair',['Bicycle repair helper','Two wheeler mechanic','Mobile phone repair assistant','Carpenter for furniture repair']],
 ['Digital',['Data entry assistant','Website support developer','Graphic designer','Online form filling assistant']],
 ['Tailoring',['Tailor for alterations','Clothing stitching assistant','Embroidery helper']],
 ['Events',['Wedding decoration helper','Event setup assistant','Tent house helper']],
 ['Gardening',['Garden maintenance helper','Plant nursery assistant','Tree planting helper']],
 ['Waste management',['Waste collection helper','Recycling sorting helper']],
 ['Security',['Night watchman','Shop security guard']]
];
const places=['Lucknow','Barabanki','Kanpur','Unnao','Varanasi','Jaunpur','Delhi','Gurugram','Noida','Pune','Nashik','Patna','Gaya','Jaipur','Ajmer','Indore','Bhopal','Bengaluru'];
const {db,client}=await connectDb();
try{const owner=await db.collection('users').findOne({id:'ks-demo-user-1',is_demo:true});if(!owner)throw Error('Run npm run seed:demo first to create demo users.');const posts=[];let i=0;for(const [category,titles] of categories)for(const title of titles){i++;const city=places[(i-1)%places.length];posts.push({id:`ks-daily-demo-post-${i}`,user_id:`ks-demo-user-${(i%20)+1}`,title,category,city,description:`Sample opportunity for ${title.toLowerCase()} in ${city}. Discuss duties, timing and payment before accepting. This is demonstration data, not a real opening.`,budget:[500,700,900,1200,1500][i%5],work_type:'daily',headcount:1,status:'published',created_at:new Date(Date.now()-i*1000).toISOString(),is_demo:true})}const result=await db.collection('posts').bulkWrite(posts.map(doc=>({updateOne:{filter:{id:doc.id,is_demo:true},update:{$setOnInsert:doc},upsert:true}})));console.log(`${result.upsertedCount} sample jobs added; ${result.matchedCount} already existed across ${categories.length} categories.`)}finally{await client.close()}
