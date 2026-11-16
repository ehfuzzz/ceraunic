import { HAZARDS } from '../../apps/demo/engine.js';
import fs from 'fs';
fs.writeFileSync(new URL('./hazards.json', import.meta.url), JSON.stringify(HAZARDS.map(({id,field,agg,op,defaultWindowDays,min,max,step,defaultThreshold})=>({id,field,agg,op,days:defaultWindowDays,min,max,step,def:defaultThreshold}))));
