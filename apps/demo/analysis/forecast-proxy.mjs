// A labelled stress, not a measured forecast. Draws a calibrated forecast f for a known outcome Y:
//   f ~ Beta(pc, (1-p)c) and Y | f ~ Bernoulli(f), so f | Y=1 ~ Beta(pc+1, (1-p)c), f | Y=0 ~ Beta(pc, (1-p)c+1).
//   Share of variance explained (R2) = 1 / (1 + c). The same noise rank is used at each lead, so the forecast sharpens.
function lgam(x){const c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,0.1208650973866179e-2,-0.5395239384953e-5];let y=x,t=x+5.5;t-=(x+0.5)*Math.log(t);let s=1.000000000190015;for(const v of c)s+=v/++y;return -t+Math.log(2.5066282746310005*s/x);}
function cf(a,b,x){let m,aa,c=1,d=1-(a+b)*x/(a+1);if(Math.abs(d)<1e-30)d=1e-30;d=1/d;let h=d;for(m=1;m<=200;m++){const m2=2*m;aa=m*(b-m)*x/((a+m2-1)*(a+m2));d=1+aa*d;if(Math.abs(d)<1e-30)d=1e-30;c=1+aa/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;h*=d*c;aa=-(a+m)*(a+b+m)*x/((a+m2)*(a+m2+1));d=1+aa*d;if(Math.abs(d)<1e-30)d=1e-30;c=1+aa/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<1e-9)break;}return h;}
export function betaCdf(a,b,x){if(x<=0)return 0;if(x>=1)return 1;const bt=Math.exp(lgam(a+b)-lgam(a)-lgam(b)+a*Math.log(x)+b*Math.log(1-x));return x<(a+1)/(a+b+2)?bt*cf(a,b,x)/a:1-bt*cf(b,a,1-x)/b;}
const cache=new Map();
export function forecastDraw(p,Y,r2,u){
  if(r2<=0)return p; if(r2>=1)return Y;
  const c=1/r2-1, pr=Math.round(Math.min(.99,Math.max(.01,p))*100), ur=Math.round(Math.min(.995,Math.max(.005,u))*200), key=pr*1e6+ur*1e3+(Y?500:0)+Math.round(r2*400);
  let v=cache.get(key); if(v!==undefined)return v;
  const P=pr/100,a=P*c+(Y?1:0),b=(1-P)*c+(Y?0:1),U=ur/200; let lo=0,hi=1;
  for(let i=0;i<30;i++){const m=(lo+hi)/2; if(betaCdf(a,b,m)<U)lo=m; else hi=m;}
  v=Math.min(.995,Math.max(.002,(lo+hi)/2)); cache.set(key,v); return v;
}
export function normCdf(z){const t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),q=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-q:q;}
export function gauss(r){let a=0,b=0;while(!a)a=r();while(!b)b=r();return Math.sqrt(-2*Math.log(a))*Math.cos(6.283185307*b);}
export const STRESS={base:null,moderate:{r15:.15,r7:.40,seasonal:.02},severe:{r15:.30,r7:.70,seasonal:.05}};
// Skill by days before the window and window length. Long windows: only 14 of d days can be forecast at once.
export function skill(st,lead,d){if(!st)return 0;const f=Math.min(1,14/d);if(lead>15)return st.seasonal;if(lead>7)return st.r15*f;return st.r7*f;}
export function bootCI(perYear,stat,B=400,rng=Math.random){const ys=Object.keys(perYear);const out=[];for(let b=0;b<B;b++){let pool=[];for(let i=0;i<ys.length;i++)pool.push(perYear[ys[Math.floor(rng()*ys.length)]]);out.push(stat(pool));}out.sort((a,b)=>a-b);return[out[Math.floor(B*.025)],out[Math.floor(B*.975)]];}
