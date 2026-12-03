/* Pure learning/game rules, shared by browser and Node tests. */
export const PRIMES=Object.freeze([2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97]);
export const TRICKY=Object.freeze([21,27,33,39,49,51,57,77,87,91,93,99]);
export const LEVELS={easy:{name:'質數新手',max:30,seconds:10,min:8,speed:9},normal:{name:'質數高手',max:100,seconds:8.5,min:7,speed:11},hard:{name:'質數大師',max:100,seconds:7.5,min:6,speed:13}};
export function isPrime(n){if(!Number.isInteger(n)||n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true;}
export function factors(n){const a=[];for(let d=2;d*d<=n;d++)while(n%d===0){a.push(d);n/=d;}if(n>1)a.push(n);return a;}
export function explain(n){if(n===1)return '1 只有一個因數（1），所以 1 不是質數，也不是合成數。';if(isPrime(n))return `${n} 只有 1 和 ${n} 兩個因數，所以 ${n} 是質數。`;return `${n} = ${factors(n).join(' × ')}，所以 ${n} 不是質數。`;}
export function shuffle(a,rng=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function blankData(){return {version:1,best:0,coins:0,total:0,correct:0,stats:{},records:[],unlocks:['mint','city'],skin:'mint',track:'city',sound:true};}
export function normalizeData(d){const b=blankData();if(!d||d.version!==1)return b;for(const k of ['best','coins','total','correct'])b[k]=Number.isFinite(d[k])&&d[k]>=0?Math.floor(d[k]):0;b.sound=d.sound!==false;
for(let n=1;n<=100;n++){const s=d.stats?.[n];if(s)b.stats[n]={seen:Math.max(0,s.seen|0),correct:Math.max(0,s.correct|0),wrong:Math.max(0,s.wrong|0),pending:Math.max(0,s.pending|0)};}
b.records=Array.isArray(d.records)?d.records.filter(r=>Number.isFinite(r.score)&&Number.isFinite(r.total)).slice(0,20):[];b.unlocks=['mint','city'];if(b.total>=15)b.unlocks.push('coral');if(b.total>=30)b.unlocks.push('sunset');if(b.total>=50)b.unlocks.push('gold');b.skin=b.unlocks.includes(d.skin)?d.skin:'mint';b.track=b.unlocks.includes(d.track)?d.track:'city';return b;}
export function reviewNumbers(data,max=100){return Object.keys(data.stats).map(Number).filter(n=>n<=max&&data.stats[n].pending>0);}
function weighted(pool,data,rng){const weights=pool.map(n=>1+Math.min(6,(data.stats[n]?.pending||0)*2));let v=rng()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<pool.length;i++){v-=weights[i];if(v<0)return pool[i];}return pool.at(-1);}
export class QuestionDeck{
constructor(level='normal',data=blankData(),mode='run',rng=Math.random){this.cfg=LEVELS[level];this.level=level;this.data=data;this.mode=mode;this.rng=rng;this.bag=shuffle(PRIMES.filter(p=>p<=this.cfg.max),rng);this.review=shuffle(reviewNumbers(data,this.cfg.max),rng);this.index=0;this.last='';this.composites=Array.from({length:this.cfg.max},(_,i)=>i+1).filter(n=>!isPrime(n));}
next(){const {rng,data}=this;let target=this.mode==='review'&&this.review.length?this.review.shift():null;let p;
if(target&&isPrime(target)){p=target;this.bag=this.bag.filter(n=>n!==p);}else p=this.bag.length?this.bag.pop():weighted(PRIMES.filter(n=>n<=this.cfg.max),data,rng);
let pool=this.composites;let preferred=this.level==='easy'?pool.filter(n=>n===1||n%2===0||n%5===0):pool.filter(n=>TRICKY.includes(n)||n===1);
if(this.level==='hard'){const near=pool.filter(n=>n%2===1&&Math.abs(n-p)<=12);if(near.length>=2)preferred=near;}
const wrong=[];
if(target&&!isPrime(target))wrong.push(target);
if(this.index===0&&!wrong.includes(1))wrong.push(1);
while(wrong.length<2){const available=(rng()<(this.level==='easy'?.7:.85)?preferred:pool).filter(n=>!wrong.includes(n));wrong.push(weighted(available.length?available:pool.filter(n=>!wrong.includes(n)),data,rng));}
let values=[...wrong.slice(0,2)];const lane=Math.floor(rng()*3);values.splice(lane,0,p);
if([...values].sort((a,b)=>a-b).join(',')===this.last){const replacement=pool.filter(n=>!values.includes(n));values[(lane+1)%3]=weighted(replacement,data,rng);}
this.last=[...values].sort((a,b)=>a-b).join(',');this.index++;return {values,prime:p,lane,id:this.index,target};}
}
export class Session{
constructor(level='normal',mode='run',data=blankData(),rng=Math.random){this.level=level;this.mode=mode;this.data=data;this.rng=rng;this.deck=new QuestionDeck(level,data,mode,rng);this.score=0;this.coins=0;this.combo=0;this.maxCombo=0;this.hearts=3;this.total=0;this.correct=0;this.mistakes=[];this.seen=new Set();this.limit=mode==='run'?Infinity:mode==='practice'?10:Math.max(10,this.deck.review.length);this.question=this.deck.next();this.answered=false;this.saved=false;}
get seconds(){const c=LEVELS[this.level];return this.mode==='practice'?c.seconds:Math.max(c.min,c.seconds-this.total*.07);}
answer(lane){if(this.answered||!Number.isInteger(lane)||lane<0||lane>2)return null;this.answered=true;const q=this.question;const n=q.values[lane];const ok=isPrime(n);this.total++;this.data.total++;q.values.forEach(v=>{this.seen.add(v);const s=this.data.stats[v]??={seen:0,correct:0,wrong:0,pending:0};s.seen++;if(ok){s.correct++;s.pending=Math.max(0,s.pending-1);}});let bonus=0,chest=0;
if(ok){this.correct++;this.data.correct++;this.combo++;this.maxCombo=Math.max(this.maxCombo,this.combo);bonus=this.combo%5===0?50:0;this.score+=100+bonus;this.coins+=10;if(this.rng()<.12){chest=10+Math.floor(this.rng()*4)*5;this.coins+=chest;}}
else{this.hearts--;this.combo=0;for(const v of [n,q.prime]){this.data.stats[v].wrong++;this.data.stats[v].pending++;}this.mistakes.push({number:n,prime:q.prime,explanation:explain(n)});}
this.data.best=Math.max(this.data.best,this.score);this.refreshUnlocks();return {ok,number:n,prime:q.prime,bonus,chest,explanation:explain(n),gold:ok&&this.combo%10===0};}
refreshUnlocks(){for(const [threshold,key]of [[15,'coral'],[30,'sunset'],[50,'gold']])if(this.data.total>=threshold&&!this.data.unlocks.includes(key))this.data.unlocks.push(key);}
next(){if(this.over)return null;this.question=this.deck.next();this.answered=false;return this.question;}
get over(){return this.hearts<=0||this.total>=this.limit;}
finish(){if(this.saved)return;this.saved=true;this.data.coins+=this.coins;this.data.records.unshift({date:new Date().toISOString(),level:this.level,mode:this.mode,score:this.score,total:this.total,correct:this.correct,combo:this.maxCombo});this.data.records=this.data.records.slice(0,20);}
}
export function crossedGate(previousZ,nextZ,runnerZ=3){return previousZ<runnerZ&&nextZ>=runnerZ;}
export function laneFromX(x,width=3.4){return Math.max(0,Math.min(2,Math.round(x/width)+1));}
