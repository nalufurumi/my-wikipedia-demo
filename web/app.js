const days = ['いまの私','原点','居場所','友人から見た私','転機','価値観','これから'];
const questions = ['私らしいと思った具体的な場面を一つ教えて。','私が自分では気づいていなさそうな一面は？ そう思った場面も教えて。','私のことを初めて知る人に、どんなエピソードを紹介したい？'];
const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const modal = document.querySelector('#modal');
const notice = document.querySelector('#notice');
const page = /^\/(friend|share)\/([0-9a-f-]{36})$/.exec(location.pathname);
const e = value => String(value ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
let state, linked, view = 'today', active = 1, quiz = null, quizPending = false, selected = [], timer;
const button = (action, title, cls = '') => '<button type="button" class="'+cls+'" data-action="'+action+'">'+title+'</button>';
const plainQuestion = text => text.replaceAll('~', '');
const phrases = text => text.split('~').map(part => '<span class="phrase">'+e(part)+'</span>').join('<wbr>');
const heading = (label, title) => '<p class="kicker">'+label+'</p><h1>'+title+'</h1>';
function tell(message) { notice.textContent = message; clearTimeout(timer); timer = setTimeout(() => { notice.textContent = ''; }, 5500); }
async function reload() { state = await api('state'); }
const consent = '<label class="check"><input type="checkbox" name="consent" required>利用規約とデータの扱いに同意します</label>';
function terms() {
  modal.innerHTML = '<h2>利用規約・データの扱い</h2><p>限定βの運営は古見成生です。参加者は自分が記録・共有する権利のある文章を使い、他の人の連絡先や機微な情報は、本人の了解がない限り入力しないでください。</p><p>表示名、回答、出来事の時期、任意のSNSプロフィール、友人のコメント、共有設定と同意記録を、人物事典・アバターの作成、共有機能の提供、質問の答えやすさと継続率の改善に使います。回答やコメントは保存され、運営者が運用・改善に必要な範囲で参照する場合があります。</p><p>人物事典は本人用です。共有カードは選んだ文章を許可された閲覧者に表示します。Xに転記した文章の削除はXで行ってください。友人のコメントは依頼した参加者に届きます。</p><p>参加者は設定から記録を取得・削除し、共有リンクを停止できます。利用や削除に関する問い合わせは、βの招待元を通じて運営者に連絡してください。</p><form method="dialog"><button>閉じる</button></form>';
  modal.showModal();
}
function sprite(answers) {
  const text = answers.map(a => a.what).join('');
  const seed = [...text].reduce((n,c) => (n*31+c.codePointAt(0)) >>> 0, 13);
  const tone = answers.length ? seed % 360 : 260;
  const palettes = ['#f2b883','#e99eb8','#9ccfbd','#e6bf72','#a9abed','#c2a2d8','#a9c9ea'];
  const motifs = [[30,42],[151,29],[167,80],[24,107],[125,17],[51,17],[147,119]];
  return `<div class="avatar"><svg class="sprite" viewBox="0 0 190 164" aria-hidden="true">
    <ellipse cx="94" cy="147" rx="57" ry="9" fill="#573686" opacity=".16"/>
    <path d="M57 117l-9 22 27 2 10-19m25 0 11 19 25-4-13-23" fill="hsl(${tone} 39% 38%)"/>
    <path d="M50 85 29 104l15 14 22-15m67-16 23 18-13 14-23-16" fill="hsl(${tone} 44% 54%)"/>
    <path d="M54 43 92 21l43 24 13 45-25 35-52 2-28-33z" fill="hsl(${tone} 55% 58%)"/>
    <path d="m54 43 38-22 43 24-36 14z" fill="hsl(${tone} 64% 77%)"/>
    <path d="m99 59 36-14 13 45-25 35-23-16z" fill="hsl(${tone} 49% 47%)"/>
    <path d="m66 60 13 5 3 14-10 10-14-7-2-13m31 5 13 3 3 15-11 9-13-7 1-13" fill="#fff9ee"/>
    <path d="M69 72v4m21 5v4" stroke="#382a43" stroke-linecap="round" stroke-width="4"/>
    <path d="m72 99 6 5 7-3" fill="none" stroke="#382a43" stroke-linecap="round" stroke-width="3"/>
    ${answers.map((answer,i) => {
      const [x,y]=motifs[i];
      const color=palettes[(answer.day+seed)%palettes.length];
      return `<path d="M${x} ${y-7}l3 5 5 2-5 3-3 5-2-5-5-3 5-2z" fill="${color}"/>`;
    }).join('')}
    </svg></div>`;
}
const demo = [{day:1,what:'映画を撮る'},{day:2,what:'絵を描く'},{day:3,what:'友人と演劇をする'}];
function welcome() {
  return `<div class="hero">
    <section class="hero-copy">
      ${heading('年末年始の7日間',phrases('この冬、~自分の~人物事典をつくる。'))}
      <p>毎日20問。一問ずつ答えると、人物事典とアバターが育ちます。4日目は友人にも一問。</p>
      <form data-form="start"><label>表示名<input name="name" required maxlength="40" placeholder="ニックネームでも"></label>${consent}<p class="help">回答は保存され、限定βの運用と質問の改善に使われます。共有する文章は自分で選べます。 ${button('terms','利用規約・データの扱い','plain')}</p><button class="primary">Day 1を始める</button></form>
    </section>
    <aside class="hero-avatar">
      ${sprite(demo)}
      <div class="avatar-tag"><strong>3 / 7</strong><span>回答したアバターの例</span></div>
    </aside>
  </div>`;
}
function progress() {
  const steps = days.map((day, i) => {
    const number = i+1;
    const completed = state.answers.some(answer => answer.day === number);
    const locked = number > state.unlocked;
    return `<button type="button" data-action="day" data-day="${number}" ${active===number?'aria-current="step"':''} ${locked?'disabled':''} aria-label="Day ${number} ${day}${completed?' 回答済み':locked?' 準備中':''}"><span>${completed&&active!==number?'✓':number}</span><small>${number===4?'友人':day}</small></button>`;
  }).join('');
  return `<div class="steps" aria-label="7日間の進み具合">${steps}</div>`;
}
function loadQuiz(edit = false) {
  const saved = state.answers.find(row => row.day === active);
  const draft = state.drafts?.find(row => row.day === active);
  const responses = draft?.responses ?? saved?.responses ?? Array(20).fill('');
  quiz = { day: active, cursor: draft?.cursor ?? 0, responses: [...responses], finished: !!saved && !draft && !edit };
  if (saved && !saved.responses && !draft) {
    quiz.responses[1] = saved.what;
    quiz.responses[2] = saved.when;
    quiz.responses[19] = saved.note;
  }
}
function friendCallout() {
  if (active !== 4) return '';
  return '<div class="chapter friend-callout"><h3>友人にも聞いてみる</h3><p>あなたとの思い出を、友人に聞けます。</p>'+button('view-friend','友人への質問を選ぶ')+'</div>';
}
function quizQuestion() {
  const questions = questionsFor(active);
  const [prompt, choices] = questions[quiz.cursor];
  const answer = quiz.responses[quiz.cursor];
  const final = quiz.cursor === questions.length-1;
  const factual = quiz.cursor === 1;
  const labels = choices?.split('｜') ?? [];
  const optionWidth = Math.max(5, ...labels.map(label => Array.from(label).length));
  const options = labels.map(choice => `<button type="button" data-action="quiz-choice" data-value="${e(choice)}" aria-pressed="${choice===answer}">${e(choice)}</button>`).join('');
  return `<h1 id="quiz-heading" class="question-title" tabindex="-1" aria-label="${e(plainQuestion(prompt))}">${phrases(prompt)}</h1>
    <form data-form="quiz">
      ${choices ? `<div class="quiz-choices" role="group" aria-labelledby="quiz-heading" style="--option-characters:${optionWidth}">${options}</div>` : `<label>回答${factual?'':'（任意）'}<textarea name="response" maxlength="${quiz.cursor===2?70:500}" ${factual?'required':''} placeholder="${factual?(active===7?'例　短編映画を完成させる':'例　友人と短編映画を撮った'):'短く書いてみる'}">${e(answer)}</textarea></label>`}
      ${factual?`<p class="help answer-help">${phrases('人物事典に載る一文です。~あとで編集できます。')}</p>`:''}
      <p class="quiz-error" role="alert" hidden></p>
      <div class="quiz-actions">
        <div class="quiz-secondary">${quiz.cursor ? button('quiz-back','戻る','plain') : ''}${!factual&&!final ? button('quiz-skip','スキップ','plain') : ''}${choices?'':button('demo-example','回答例を入れる','plain')}</div>
        ${choices ? '' : `<button class="primary">${final?'人物事典に記録する':'次へ'}</button>`}
      </div>
    </form>`;
}
function today() {
  if (quiz?.day !== active) loadQuiz();
  const title = days[active-1];
  const content = quiz.finished ? `<h1 id="quiz-heading" tabindex="-1">Day ${active}の記録ができました</h1><p>あなたが書いた出来事が、人物事典に加わりました。</p><div class="actions">${button('view-wiki','人物事典を見る','primary')}${button('quiz-edit','回答を見直す')}</div>` : quizQuestion();
  return `${progress()}<div class="grid question-grid"><section class="panel question" data-theme="${active}">
    <div class="question-meta"><p class="kicker">${title}</p>${quiz.finished?'':`<p class="quiz-count">質問 <strong>${quiz.cursor+1}</strong><span> / 20</span></p>`}</div>
    ${quiz.finished?'':`<progress class="quiz-progress" value="${quiz.cursor+1}" max="20" aria-label="今日の質問の進み具合"></progress>`}
    ${content}${friendCallout()}
    </section><aside class="panel growth"><h2>あなたのアバター</h2>${sprite(state.answers)}<div class="growth-label"><strong>育った章</strong><span>${state.answers.length} / 7</span></div><progress value="${state.answers.length}" max="7" aria-label="育った章"></progress><p class="help">${active===7?'7日分の記録を、いつでも見返せます。':'デモでは次の章もすぐに試せます。'}</p>${button('view-wiki','人物事典を見る')}</aside></div>`;
}
function showQuizError(message) {
  const error = document.querySelector('.quiz-error');
  if (!error) return tell(message);
  error.hidden = false;
  error.textContent = message;
}
async function moveQuiz(direction, value) {
  if (quizPending) return;
  const old = quiz;
  const responses = [...old.responses];
  if (typeof value === 'string') responses[old.cursor] = value.trim();
  if (direction > 0 && old.cursor === 1 && !responses[1]) {
    showQuizError('出来事を一文で入力してください。');
    return;
  }
  const final = direction > 0 && old.cursor===responses.length-1;
  const cursor = Math.max(0, Math.min(old.cursor+direction,responses.length-1));
  const form = document.querySelector('[data-form=quiz]');
  const buttons = [...form.querySelectorAll('button')];
  buttons.forEach(control => { control.disabled = true; });
  quizPending = true;
  try {
    await api('quiz',{day:active,cursor,finish:final,responses});
    if (final) {
      await reload();
      loadQuiz();
      tell('人物事典を更新しました。');
    } else {
      state.drafts = [...(state.drafts || []).filter(row => row.day !== active), { day:active,cursor,responses }];
      quiz = { day:active,cursor,responses,finished:false };
    }
    render();
    const heading = document.querySelector('#quiz-heading');
    heading?.focus({preventScroll:true});
    if (heading && heading.getBoundingClientRect().top < 16) heading.scrollIntoView({block:'center'});
  } catch (failure) {
    showQuizError(failure.message);
  } finally {
    quizPending = false;
    buttons.forEach(control => { control.disabled = false; });
  }
}
const wikiSentence = a => a.chapter || (a.when ? a.when+'、' : '') + a.what;
function questionRecord(answer) {
  if (!answer.responses) return '';
  const rows = questionsFor(answer.day).flatMap(([question], index) => {
    const text = answer.responses[index];
    return text ? [`<dt>${e(plainQuestion(question))}</dt><dd>${e(text)}</dd>`] : [];
  });
  return '<details class="record"><summary>答えた質問を見返す</summary><dl>'+rows.join('')+'</dl></details>';
}
function wiki() {
  return '<article class="panel shrunk wiki"><div class="result-hero"><div>'+heading('あなたの人物事典',e(state.profile.name))+'<p>記録した章 '+state.answers.length+' / 7</p></div>'+sprite(state.answers)+'</div>'+
    (state.answers.map(a=>'<section class="chapter"><h3>'+days[a.day-1]+'</h3><p>'+e(wikiSentence(a))+'</p>'+(a.note?'<p><small>本人による振り返り</small><br>'+e(a.note)+'</p>':'')+'<details><summary>記事の本文を編集</summary><form data-form="chapter" data-day="'+a.day+'"><label>記事の本文<textarea name="chapter" maxlength="800">'+e(wikiSentence(a))+'</textarea></label><button>記事を保存</button></form></details>'+questionRecord(a)+'</section>').join('')||'<p>回答すると、ここに記事が加わります。</p>')+
    (state.friends.length?'<section class="chapter"><h3>友人による証言</h3><ul class="quotes">'+state.friends.map(f=>'<li>'+e(f.note)+'</li>').join('')+'</ul></section>':'')+
    '<section class="chapter"><h3>年表</h3>'+timeline()+'</section></article>';
}
function timeline() {
  const dated = state.answers.filter(a=>a.when).sort((a,b)=>a.when.localeCompare(b.when,'ja',{numeric:true}));
  const unknown = state.answers.filter(a=>!a.when);
  return '<div class="stack">'+[...dated,...unknown].map(a=>'<div><small class="time">'+e(a.when||'時期未入力')+(a.day===7?' · 予定':'')+'</small><div class="prose">'+e(a.what)+'</div></div>').join('')+'</div>' || '<p>まだ出来事がありません。</p>';
}
function friend() {
  return '<div class="panel shrunk">'+heading('DAY 4','友人に聞いてみる')+(state.unlocked<4?'<p>4日目に、自分らしい場面について友人に聞けます。</p>':'<form data-form="friend"><label>質問<select name="question">'+questions.map((q,i)=>'<option value="'+i+'">'+e(q)+'</option>').join('')+'</select></label><label class="check"><input type="checkbox" name="includeName">リンクに表示名を載せる</label><button class="primary">友人に聞く質問を作る</button></form>')+linkList('friend')+(state.friends.length?'<h3>届いた回答</h3><ul class="quotes">'+state.friends.map(f=>'<li>'+e(f.question)+'<br>'+e(f.note)+'</li>').join('')+'</ul>':'')+'</div>';
}
const shareText = items => '年末年始の7日間で、自分の人物事典をつくる。\n\n'+items.join('\n\n');
function saveImage() {
  if (!selected.length) return tell('共有する文章を選んでください。');
  const canvas = document.createElement('canvas');
  const graphics = canvas.getContext('2d');
  const width = 1080;
  const margin = 76;
  function wrap(text) {
    return text.split('\n').flatMap(paragraph => {
      const lines = [];
      let line = '';
      for (const char of paragraph) {
        if (line && graphics.measureText(line+char).width > width-margin*2-50) {
          lines.push(line);
          line = '';
        }
        line += char;
      }
      return [...lines,line];
    });
  }
  graphics.font = '30px sans-serif';
  const excerpts = selected.map(wrap);
  canvas.width = width;
  canvas.height = Math.max(650, 285+excerpts.reduce((total,lines)=>total+lines.length*45+31,0));
  graphics.fillStyle='#f5ecff';graphics.fillRect(0,0,canvas.width,canvas.height);
  graphics.fillStyle='#6340a2';graphics.font='24px sans-serif';graphics.fillText('年末年始の7日間',margin,84);
  graphics.fillStyle='#302344';graphics.font='58px Georgia';graphics.fillText('My Wikipedia',margin,157);
  const includeName = document.querySelector('[data-form=share] [name=includeName]')?.checked;
  if (includeName) {
    graphics.font='26px sans-serif';
    graphics.fillText(state.profile.name,margin,202,width-margin*2);
  }
  let y=260;
  graphics.font='30px sans-serif';
  for(const lines of excerpts) {
    graphics.fillStyle='#9d71ca';graphics.fillRect(margin,y-27,3,lines.length*45-5);
    graphics.fillStyle='#302344';
    for(const text of lines) { graphics.fillText(text,margin+24,y);y+=45; }
    y+=31;
  }
  const download=document.createElement('a');
  download.download='my-wikipedia-card.png';download.href=canvas.toDataURL('image/png');download.click();
}
function xLink(text) { return 'https://x.com/intent/post?text='+encodeURIComponent(text); }
function linkList(kind) {
  return state.links.filter(link=>link.kind===kind).map(link=>{
    const action=kind==='friend'?'demo-simulate':'demo-preview';
    const label=kind==='friend'?'友人として回答':'カードを見る';
    return '<div class="chapter"><p class="prose">'+e(link.body.question||link.body.items.join('\n'))+'</p><div class="actions"><button data-action="'+action+'" data-id="'+link.id+'">'+label+'</button><button data-action="revoke" data-id="'+link.id+'">取り消す</button></div></div>';
  }).join('');
}
function share() {
  const sources = [...new Set(state.answers.flatMap(a=>[a.what,a.note,a.chapter,...(a.responses||[])].filter(Boolean)))];
  return '<div class="grid"><section class="panel">'+heading('共有カード','見せたい言葉を選ぶ')+'<p>文章を選択して「切り取る」。回答をまたいで8件まで選べます。</p>'+(sources.map(s=>'<div class="source"><textarea readonly aria-label="切り取る回答">'+e(s)+'</textarea><div class="actions">'+button('excerpt','切り取る')+button('whole','全文を追加')+'</div></div>').join('')||'<p>回答を保存すると選べます。</p>')+'</section><aside class="panel"><h2>共有内容の確認</h2><div id="selection"></div><form data-form="share"><label class="check"><input type="checkbox" name="includeName">カードに表示名を載せる</label><button class="primary">デモカードを作る</button></form><div class="chapter"><p>選んだ抜粋で画像を作れます。</p>'+button('image','カード画像を保存')+'</div>'+linkList('share')+'</aside></div>';
}
function refreshSelection() {
  const box = document.querySelector('#selection');
  if (!box) return;
  box.innerHTML = selected.length ? '<ul class="quotes">'+selected.map((s,i)=>'<li><div class="row"><div>'+e(s)+'</div><button type="button" data-action="remove" data-i="'+i+'" aria-label="この文章を外す">×</button></div></li>').join('')+'</ul>' : '<p>まだ選んでいません。</p>';

}
function settings() {
  const sns = JSON.parse(state.profile.sns || '{}');
  const themes = [...new Set((sns.bio||'').split(/[、。\s、／/|｜・\n]+/).filter(t=>t.length>=2))].slice(0,7);
  return '<section class="panel shrunk">'+heading('設定','自分の記録')+'<form data-form="sns"><h2>SNSプロフィール</h2><p>自分の公開プロフィールのURLと自己紹介文を貼ると、自己紹介にある言葉を振り返れます。</p><label>プロフィールURL<input name="url" type="url" value="'+e(sns.url)+'" placeholder="https://"></label><label>自己紹介文<textarea name="bio" maxlength="1200">'+e(sns.bio)+'</textarea></label><button>保存して言葉を拾う</button></form>'+(themes.length?'<p>自己紹介に出てくる言葉</p><p>'+themes.map(t=>'<span class="pill">'+e(t)+'</span>').join(' ')+'</p>':'')+'<div class="actions">'+button('export','記録をJSONで取得')+button('delete','自分の記録を削除','danger')+'</div></section>';
}
function linkedView() {
  if(page[1]==='share') return '<section class="panel shrunk">'+heading('MY WIKIPEDIA',e(linked.label||'人物事典の断片'))+'<ul class="quotes">'+linked.items.map(t=>'<li>'+e(t)+'</li>').join('')+'</ul><a class="button primary" href="/">自分の人物事典をつくる</a></section>';
  return '<section class="panel shrunk">'+heading('DAY 4','友人からの一問')+(linked.label?'<p>'+e(linked.label)+'さんから</p>':'')+'<h2>'+e(linked.question)+'</h2>'+(linked.own?'<p>これはあなたが発行した質問です。</p>':linked.replied?'<p>回答を送りました。</p>'+button('withdraw','送った回答を取り消す'):'<form data-form="reply"><label>あなたが覚えていること<textarea name="note" required maxlength="1400"></textarea></label><p>回答はこの質問を送った人に表示されます。</p>'+consent+'<p>'+button('terms','利用規約・データの扱い','plain')+'</p><button class="primary">回答を送る</button></form>')+'</section>';
}
function render() {
  const tabs = [['today','質問','今日の質問'],['wiki','事典','人物事典'],['friend','友人','友人'],['share','共有','共有'],['settings','設定','設定']];
  nav.innerHTML = !page&&state?.profile ? tabs.map(([id,label,accessible])=>'<button data-action="view-'+id+'" aria-current="'+(id===view)+'" aria-label="'+accessible+'">'+label+'</button>').join('') : '';
  app.innerHTML = demoTools() + ({today,wiki,friend,share,settings})[view]();
  app.removeAttribute('aria-busy');
  refreshSelection();
}
document.addEventListener('click', async event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const {action} = control.dataset;
  try {
    if (quizPending) return;
    if (await handleDemoAction(action,control)) return;
    if (action.startsWith('view-')) { view=action.slice(5);render();return; }
    if (action==='day') { active=Number(control.dataset.day);loadQuiz();render();return; }
    if (action==='quiz-edit') { loadQuiz(true);render();document.querySelector('#quiz-heading')?.focus();return; }
    if (action==='quiz-choice') { await moveQuiz(1,control.dataset.value);return; }
    if (action==='quiz-skip') { await moveQuiz(1,'');return; }
    if (action==='quiz-back') { await moveQuiz(-1,document.querySelector('[name=response]')?.value);return; }
    if (action==='whole'||action==='excerpt') {
      const area=control.closest('.source').querySelector('textarea');
      const text=(action==='whole'?area.value:area.value.slice(area.selectionStart,area.selectionEnd)).trim();
      if(!text) return tell('文章を選択してから切り取ってください。');
      if(text.length>240) return tell('一つの抜粋は240文字までです。短く選んでください。');
      if(selected.includes(text)) return tell('すでに追加済みです。');
      if(selected.length===8) return tell('抜粋は8件までです。');
      selected.push(text);refreshSelection();return;
    }
    if (action==='image') return saveImage();
    if (action==='remove') { selected.splice(Number(control.dataset.i),1);refreshSelection();return; }
    if (action==='copy') { await navigator.clipboard.writeText(control.dataset.value);tell('リンクをコピーしました。');return; }
    if (action==='withdraw') { await api('friend/'+page[2],{withdraw:true});linked.replied=false;render();tell('回答を取り消しました。');return; }
    if (action==='revoke') { await api('revoke',{id:control.dataset.id});await reload();render();tell('共有を停止しました。');return; }
    if (action==='export') {
      const anchor=document.createElement('a');
      anchor.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
      anchor.download='my-wikipedia.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),1000);return;
    }
    if (action==='delete'&&confirm('自分の回答、発行したリンク、関連する友人回答を削除します。よろしいですか？')) {
      await api('delete',{});view='today';active=1;quiz=null;selected=[];await reload();render();tell('記録を削除しました。');
    }
  } catch(failure) { tell(failure.message); }
});
document.addEventListener('submit', async event => {
  const form=event.target;
  if(!form.dataset.form) return;
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form));
  const submit=form.querySelector('button:not([type=button])');
  if(submit) submit.disabled=true;
  try {
    const kind=form.dataset.form;
    if(kind==='demo-friend-reply') { saveDemoFriend(form,values.note);await reload();render();tell('友人の回答を反映しました。');return; }
    if(kind==='start') await api('start',{name:values.name,consent:values.consent==='on'});
    if(kind==='quiz') { await moveQuiz(1,values.response);return; }
    if(kind==='chapter') {
      const a=state.answers.find(a=>a.day===Number(form.dataset.day));
      await api('answer',{...a,chapter:values.chapter});
    }
    if(kind==='sns') await api('sns',values);
    if(kind==='friend'||kind==='share') await api('links',{kind,question:Number(values.question),items:selected,includeName:values.includeName==='on'});
    if(kind==='reply') {
      await api('friend/'+page[2],{note:values.note,consent:values.consent==='on'});linked.replied=true;render();tell('回答を送りました。');return;
    }
    await reload();render();tell(kind==='friend'?'友人への質問を用意しました。':kind==='share'?'デモカードを作りました。':'保存しました。');
  } catch(failure) { tell(failure.message); }
  finally { if(submit) submit.disabled=false; }
});
(async()=> {
  try {
    if(page) linked=await api(page[1]+'/'+page[2]);
    else { await reload();active=1; }
    render();
  } catch(failure) {
    app.removeAttribute('aria-busy');
    app.innerHTML='<section class="panel shrunk"><h2>'+e(failure.message)+'</h2><a class="button" target="_top" href="/signin-with-chatgpt?return_to='+encodeURIComponent(location.pathname)+'">ChatGPTでログイン</a> <a class="button" href="/">トップへ</a></section>';
  }
})();
