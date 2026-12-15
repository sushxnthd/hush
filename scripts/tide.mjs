// Geometry for the public site. All samples are fictional and run on this page.
export const art=(p,key,cls='')=>`<img class="${cls}" src="${p}assets/tide/${key}.svg" alt="" loading="lazy" width="300" height="300">`;
const scenes=[
 ['Keep','Private note','I’m visiting Kyoto for a conference. My hotel is near the station. I prefer quiet museums.','Only you see this note in the workspace.'],
 ['Approve','Memory proposal','I prefer quiet museums.','Approve this preference to make it available for future prompts.'],
 ['Review','Selected context','Plan a morning in Kyoto. I prefer quiet museums.','The hotel and conference details stay in the private note.'],
 ['Share','Clipboard preview','Plan a morning in Kyoto. I prefer quiet museums.','Approve the copy, then decide where to paste it. Hush sends nothing to an AI.']
];
export const walkthrough=p=>`<figure class="walk" data-walk aria-label="From private note to shared prompt">
<div class="walk-head"><span>01 — 04 &nbsp; / &nbsp; Example</span><button class="loop-motion" aria-pressed="false" type="button">Play steps ▷</button></div>
<div class="walk-tabs">${scenes.map(([name],i)=>`<button data-loop-step="${i}" aria-pressed="${i===0}">${name}</button>`).join('')}</div>
${scenes.map(([name,label,copy,caption],i)=>`<div class="walk-step">${art(p,['fold','select','review','send'][i])}<div><small>${label}</small><strong>${copy}</strong><p>${caption}</p></div></div>`).join('')}
</figure>`;
export const lab=p=>`<div class="offer-lab"><div class="lab-bar"><strong>Private choice</strong><small>Interactive example</small></div>
<div class="lab-body"><div><label for="budget">Your limit <output id="cap" for="budget">250</output></label><input id="budget" type="range" min="100" max="400" value="250" step="1">
<ol>${[320,220,150].map((price,i)=>`<li data-price="${price}"><span>Option ${i+1}</span><b>${price}</b></li>`).join('')}</ol></div>
<div class="lab-result"><small>What you can copy</small><strong id="answer" aria-live="polite">I choose option 2.</strong><p id="inferred">Someone who knows the prices and order could infer a limit of 220 to 319.99.</p></div></div>
<p>Move the slider to pick the first offer within your limit. These are example prices. <a href="${p}app/#sample">Try your own comparison ↗</a></p></div>`;
