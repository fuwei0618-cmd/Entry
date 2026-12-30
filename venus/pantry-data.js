/* 食物庫的資料：食物庫頁（pantry.html）和飲食管理（food.html）共用。
   key：origina.venus.pantry.v1 ＝ {items:[...], alts:[...], preps:[...]}
   item：{id, n 名稱, c 分類 pro/veg/carb/drink/fat/snack, s 狀態 buy 常買/try 想試/tried 試過/no 不買,
          f 多久買 w 每週/m 每月/'' 不固定, o 可網購固定買, ice 放冷凍, where 在哪買, price 價格, star 0~3, note 心得, d 日期}
   常買＋每週／每月的東西，會自動出現在飲食管理每餐公式下面的採買兩排。 */
(function(){
const K="origina.venus.pantry.v1";
const CATS=[["pro","蛋白質","一掌"],["veg","蔬菜","一拳"],["carb","澱粉","一拳"],["drink","飲品","一杯"],["fat","好油・加一點","一小把"],["snack","點心","補不夠的"]];
const ST=[["buy","常買"],["try","想試"],["tried","試過・再想想"],["no","不買了"]];
let n=0;const it=(name,c,s,f,o,ice,extra)=>Object.assign({id:"s"+(++n),n:name,c,s,f:f||"",o:!!o,ice:!!ice,where:"",price:"",star:0,note:"",d:""},extra||{});
const SEED={items:[
 it("雞蛋 一盒","pro","buy","w"),it("希臘優格 一大盒","pro","buy","w"),it("新鮮肉 500 克","pro","buy","w"),
 it("鮭魚・鯖魚 8 片","pro","buy","m",0,1),it("肉 一餐一包","pro","buy","m",0,1),
 it("青菜 2～3 把","veg","buy","w"),it("綜合蔬菜 2～3 包","veg","buy","m",0,1),
 it("燕麥 1 公斤","carb","buy","m",1),it("地瓜 2～3 公斤","carb","buy","m"),
 it("保久無糖豆漿 一箱","drink","buy","m",1),
 it("水果・莓果","fat","buy","w"),it("橄欖油・薑黃","fat","buy","m",1),it("南瓜籽・黑芝麻・核桃","fat","buy","m",1),it("莓果","fat","buy","m",0,1),
 it("高蛋白餅乾","snack","try","",0,0,{note:"還沒吃過。看標示：每 100 大卡有 10 克蛋白質以上；拆咬合板前先別吃硬的"})
],alts:[
 {id:"a1",w:"奶茶",a:"無糖豆漿＋紅茶包"},
 {id:"a2",w:"餅乾、零食",a:"高蛋白餅乾（想試）"},
 {id:"a3",w:"甜點",a:"希臘優格＋莓果"},
 {id:"a4",w:"鹹酥雞、炸雞",a:"氣炸雞腿＋一串菜"},
 {id:"a5",w:"洋芋片",a:"烤海苔、毛豆"},
 {id:"a6",w:"手搖飲",a:"無糖綠茶，丟幾片水果"}
],preps:[]};
function load(){let D=null;try{D=JSON.parse(localStorage.getItem(K)||"null");}catch(e){}
  if(!D||!Array.isArray(D.items))D=JSON.parse(JSON.stringify(SEED));
  D.alts=D.alts||[];D.preps=D.preps||[];return D;}
function save(D){try{localStorage.setItem(K,JSON.stringify(D));localStorage.setItem("origina-sync-meta:pantry",JSON.stringify({dirty:true,localAt:Date.now()}));}catch(e){}}
window.PANTRY={K,CATS,ST,load,save};
})();
