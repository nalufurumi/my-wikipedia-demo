import {readFile,writeFile,mkdir} from 'node:fs/promises';
const get=name=>readFile('web/'+name,'utf8');
const [base,css, demoCss, questions, demo, app] = await Promise.all(
  ['base.html','base.css','demo.css','questions.js','demo.js','app.js'].map(get)
);
const html=base.replace('<title>My Wikipedia · 7日間の人物事典</title>','<title>My Wikipediaの体験デモ</title>')
  .replace('/* STYLES */',()=>css+'\n'+demoCss)
  .replace('/* CLIENT */',()=>[questions,demo,app].join('\n'));
await mkdir('dist',{recursive:true});
await writeFile('dist/index.html',html);
