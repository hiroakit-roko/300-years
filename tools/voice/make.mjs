import {say,api} from './lib.mjs';import fs from 'node:fs';
const D='Say in a calm, low, matter-of-fact voice, ',H='Charon';
export const L=[
['p4',H,'','ポケットに、虫眼鏡があった。……太陽の光を、一点に集める。'],['p5',H,'','……火が、ついた。'],['p6',H,'','彼らには、不思議な力に見えたらしい。'],
['p1',H,'','胸に手を当てて、名乗ってみる。'],['p2',H,'','ワ……、タ……、ル。'],['p3','Leda','','ワ……、タ……、ル……？'],['p0',H,'','朝。気がつくと、囲まれていた。……言葉は、通じない。'],['p7',H,'','レンズで光を一点に集めると、そこだけ温度が上がる。枯れ草なら、数秒で火がつく。順番に試せば、君たちにもできる。'],
['story_meet_0',H,D+'quietly assessing the situation: ','朝。気がつくと、囲まれていた。……言葉は、通じない。'],
['story_meet_1',H,D+'briefly: ','胸に手を当てて、名乗ってみる。'],
['story_meet_2',H,D+'slowly and gently, syllable by syllable: ','ワ、タ、ル。'],
['story_meet_3','Leda','Say like a curious five-year-old child, timidly repeating an unfamiliar word as a question: ','……ワ、タ、ル？'],
['story_meet_4',H,D+'as if checking a procedure: ','ポケットに、虫眼鏡があった。太陽の光を、一点に集める。'],
['story_meet_5',H,D+'quietly relieved: ','火が、ついた。'],
['story_meet_6',H,D+'understated: ','彼らには、不思議な力に見えたらしい。'],
['story_meet_7',H,D+'like a scientist kindly explaining a mechanism to a child: ','レンズで光を一点に集めると、そこだけ温度が上がる。枯れ草なら、数秒で火がつく。順番に試せば、君たちにもできる。'],
];
if(process.argv[1].endsWith('make.mjs')){const only=process.argv.slice(2);for(const [n,v,d,t] of L){if(only.length?!only.includes(n):fs.existsSync('tts/out/'+n+'.wav'))continue;for(let k=0;k<4;k++)try{await say(d+t,v,'tts/out/'+n+'.wav');break;}catch(e){console.log(n,e.message.slice(0,120));await new Promise(r=>setTimeout(r,20000));}
const j=await api('models/gemini-3.8-flash:generateContent',{contents:[{parts:[{text:'この音声を一字一句そのまま書き起こしてください。書き起こしだけを返すこと。'},{inlineData:{mimeType:'audio/wav',data:fs.readFileSync('tts/out/'+n+'.wav').toString('base64')}}]}]}).catch(e=>({e}));console.log(n,j.e?j.e.message:j.candidates[0].content.parts.map(p=>p.text||'').join('').trim());}}
