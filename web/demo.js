const sampleName = '朝倉 紬（架空）';
const sample = [
  ['2026年12月','友人と近所の商店街で短編映画を撮った。','知らない人が立ち止まって話してくれたのが嬉しかった。'],
  ['2012年ごろ','図書室で読んだ本の終わりを、ノートに描き足していた。','物語の続きが気になると、今も自分で書いてみたくなる。'],
  ['2024年4月','小さな喫茶店で、友人と月に一度の読書会を始めた。','同じ本を読んでも、全然違うところで立ち止まるのが面白い。'],
  ['2025年11月','友人と駅前の空き店舗で一晩だけの上映会を開いた。','上映後に観客同士が話し始めたことで、場をつくること自体に興味を持った。'],
  ['2023年9月','撮影の手伝いを引き受け、初めて制作の輪に入った。','準備ができてから参加するより、参加しながら覚える方が自分に合っていた。'],
  ['2026年10月','読書会で、全員が話せるように一人ずつ話す時間をとった。','急いで結論を出すより、一人ずつの言葉を拾いたかった。'],
  ['2027年6月ごろ','友人と一緒に、商店街で撮った映画を上映する。','上映の前後に、街の人の話も聞きたい。']
];
function exampleAnswers(day) {
  const [when,what,note] = sample[day-1];
  const set = questionsFor(day);
  const responses = Array(set.length).fill('');
  responses[0] = set[0][1].split('｜')[0];
  responses[1] = what;
  responses[2] = when;
  responses[19] = note;
  return responses;
}
function exampleArticle(day) {
  const responses = exampleAnswers(day);
  return {day,responses,what:responses[1],when:responses[2],note:responses[19]};
}
function makeDemo(mode) {
  const dayCount = mode==='finished'?7:mode==='friends'?3:0;
  return {
    profile:{name:sampleName,sns:''},unlocked:7,drafts:[],links:[],
    answers:Array.from({length:dayCount},(_,i)=>exampleArticle(i+1)),
    friends:mode==='finished'?[{question:'私らしいと思った具体的な場面を一つ教えて。',note:'上映が終わってから、初対面のお客さん同士を自然に紹介してくれたのを覚えている。'}]:[]
  };
}
let demoData = makeDemo('first');
let demoLinkNumber = 0;
function putDemoRow(list, row) {
  return [...list.filter(item=>item.day!==row.day),row].sort((left,right)=>left.day-right.day);
}
async function api(path, body) {
  if (path==='state') return structuredClone(demoData);
  if (path==='quiz') {
    const {day,cursor,finish,responses}=body;
    if (!finish) demoData.drafts=putDemoRow(demoData.drafts,{day,cursor,responses});
    else {
      if (!responses[1]) throw new Error('出来事を一文で入力してください。');
      const existing=demoData.answers.find(answer=>answer.day===day)??{};
      demoData.answers=putDemoRow(demoData.answers,{...existing,day,responses,what:responses[1],when:responses[2],note:responses[19]||responses[17]});
      demoData.drafts=demoData.drafts.filter(draft=>draft.day!==day);
    }
  } else if (path==='answer') {
    demoData.answers=putDemoRow(demoData.answers,body);
  } else if (path==='links') {
    const kind=body.kind;
    if(kind==='share'&&!body.items.length) throw new Error('文章を1つ以上選んでください。');
    const card=kind==='share'?{items:[...body.items]}:{question:questions[body.question]};
    demoData.links.unshift({id:String(++demoLinkNumber),kind,body:{...card,label:body.includeName?demoData.profile.name:''}});
  } else if (path==='revoke') {
    demoData.links=demoData.links.filter(link=>link.id!==body.id);
    demoData.friends=demoData.friends.filter(friend=>friend.linkId!==body.id);
  } else if (path==='sns') {
    demoData.profile.sns=JSON.stringify(body);
  } else if (path==='delete') {
    demoData=makeDemo('first');
  }
  return {ok:true};
}
function demoTools() {
  return `<section class="demo-tools" aria-label="デモの操作">
    <div class="demo-intro"><strong>体験デモ</strong><p>7日分を今すぐ試せます。入力はこのタブの中にだけ残ります。</p></div>
    <div class="demo-actions">
      ${button('demo-first','Day 1から試す')}
      ${button('demo-friend','Day 4を試す')}
      ${button('demo-finished','完成例を見る')}
      ${button('demo-logic','回答の反映ルール')}
    </div>
  </section>`;
}
function logicDialog() {
  modal.innerHTML='<h2>答えた内容はどこに入る？</h2><dl class="demo-mapping"><dt>出来事の一文（2問目）</dt><dd>人物事典の本文と年表に同じ出来事を載せます。</dd><dt>出来事の時期（3問目）</dt><dd>記事と年表に表示します。空欄の時期は「時期未入力」になります。</dd><dt>最後の一言（20問目）</dt><dd>「本人による振り返り」として記事に添えます。空欄なら18問目を使います。</dd><dt>ほかの回答</dt><dd>回答記録に残り、本人が見返したり共有カードに選んだりできます。</dd><dt>友人の回答</dt><dd>本人の記録と区別して、友人の言葉として表示します。</dd><dt>アバター</dt><dd>出来事の文章で色が決まり、記録した章ごとに星が一つ増えます。</dd></dl><form method="dialog"><button class="primary">閉じる</button></form>';
  modal.showModal();
}
async function handleDemoAction(action, control) {
  if(action==='demo-logic'||action==='terms') { logicDialog();return true; }
  if(action==='demo-first'||action==='demo-friend'||action==='demo-finished') {
    if ((demoData.drafts.length || demoData.answers.some(answer=>!sample.some(entry=>entry[1]===answer.what))) &&
        !confirm('このタブの入力を消して、別のサンプルを開きますか？')) return true;
    demoData=makeDemo(action==='demo-finished'?'finished':action==='demo-friend'?'friends':'first');
    active=action==='demo-friend'?4:action==='demo-finished'?7:1;
    view=action==='demo-finished'?'wiki':'today';
    quiz=null;
    selected=[];
    await reload();
    render();
    return true;
  }
  if(action==='demo-example') {
    const textarea=document.querySelector('[name=response]');
    textarea.value=exampleAnswers(active)[quiz.cursor]||'その日のことを、友人と話しながら思い出した。';
    textarea.focus();
    return true;
  }
  if(action==='demo-preview'||action==='demo-simulate') {
    const link=demoData.links.find(item=>item.id===control.dataset.id);
    if(!link) return true;
    if(link.kind==='share') {
      modal.innerHTML='<h2>共有カードの見本</h2>'+(link.body.label?'<p>'+e(link.body.label)+'</p>':'')+'<ul class="quotes">'+link.body.items.map(text=>'<li>'+e(text)+'</li>').join('')+'</ul><form method="dialog"><button>閉じる</button></form>';
    } else {
      modal.innerHTML='<h2>友人として答える</h2><p>'+e(link.body.question)+'</p><form data-form="demo-friend-reply" data-id="'+link.id+'"><label>友人の回答<textarea name="note" required maxlength="500">上映が終わってから、初対面のお客さん同士を自然に紹介してくれたのを覚えている。</textarea></label><button class="primary">サンプル回答を反映</button></form>';
    }
    modal.showModal();
    return true;
  }
  return false;
}
function saveDemoFriend(form, note) {
  const link=demoData.links.find(item=>item.id===form.dataset.id);
  demoData.friends=demoData.friends.filter(friend=>friend.linkId!==link.id);
  demoData.friends.push({linkId:link.id,question:link.body.question,note});
  modal.close();
}
