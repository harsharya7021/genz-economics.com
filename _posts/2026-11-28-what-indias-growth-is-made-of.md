---
layout: post
title: "What India's Growth Is Made Of"
dek: "India grows at about 6% a year, and most of that is new capital. That part looks safe for another ten years, the professor says. What is missing is productivity, and without it he doesn't see India growing at 9% for a generation, as China did."
date: 2026-11-28
session: 22
stream_id: e56fb514af4b0957f232e2d1353b67b1
tags: [growth, productivity, investment, fdi, india]
excerpt_override: "Session 22 — growth taken apart into four pieces, with India beside China, Korea and Japan in their best years. Why 6% looks safe, why 9% doesn't, and what he would ask of companies in return for protection. Two models, and our fact-checks in boxes of their own."
authors:
  - harsh
editors: []
description: "What Prof. Tantri said in class on India's growth model: growth accounting for India, China, Korea and Japan, why investment makes 6% look safe, and why only productivity can lift it. Fact-checks are marked and kept separate."
---

<div class="ednote">
  <p class="ed-meta">How to read this page</p>
  <p>The text reports what was said in class on 28 November 2026. The figures in the two tables are from the professor's slides. Boxes marked <strong>Fact-check</strong> were added afterwards, and nothing in them was said in class. The two models are ours too.</p>
</div>

The quarterly GDP figure was due two days after this class, and with it the usual debate about whether the number is right. Before that, the professor wanted everyone to have some sense of what India's growth is made of, how it compares with the countries that grew fastest, and what is good and bad about it.

He started with an argument he keeps hearing.

## Why stop at double?

Next year, he said, government employees are in for a big pay revision. Basic pay is likely to go up to 2.2 or 2.3 times what it is now, which he said is what has been recommended. A lot of people think this will be a great boost to the economy. A government employee spends more, that becomes somebody else's income, that person spends more, and so on.

He calls this ridiculous, because it leaves out where the money comes from. There are only two possibilities. The government can cut something else, and then whoever would have had that money spends less. Or it can run a bigger deficit. Then it has to borrow, interest rates go up, and investment comes down.

If paying people more made a country grow, he said, why only two times? Give five times the salary. Give ten.

A student offered a better argument. Doctors are badly underpaid, and higher pay might stop some of them leaving. That one he accepts. If people work better because they are paid better, the country does produce more. But most government employees aren't specialists, he said, and you could always pay the specialists separately.

<div class="wa-aside">
  <p class="wa-meta">Prof. Tantri, in class</p>
  <p>"That argument I will buy. But this argument that government employee will spend and buy more cars, that's ridiculous."</p>
</div>

<div class="ednote">
  <p class="ed-meta">Fact-check, not said in class · the pay revision</p>
  <p><strong>No figure has been recommended yet.</strong> The Eighth Pay Commission has <a href="https://www.pmindia.gov.in/?p=16722621">18 months from its constitution</a> to report, which runs to about May 2027. <a href="https://www.psuconnect.in/news/8th-pay-commission-latest-update-december-2026-when-will-the-report-come-and-salary-hike-begin/68928">As of December 2026</a> it has announced no multiplier.</p>
  <p><strong>2.3 times the basic is not 2.3 times the pay.</strong> The new basic takes in the dearness allowance, which is now 63% of the old one. By our arithmetic, a multiplier of 2.3 would raise the two together by about 41%.</p>
</div>

## Growth, taken apart

The professor's table splits each country's growth into four pieces that add up.

<div style="overflow-x:auto" markdown="0">
<table class="tight">
  <thead><tr><th>Percentage points a year</th><th>Growth</th><th>Capital</th><th>Labour</th><th>Human capital</th><th>Productivity</th></tr></thead>
  <tbody>
    <tr><td>India, <span style="white-space:nowrap">2009–23</span></td><td>5.9</td><td>3.4</td><td>1.4</td><td>0.6</td><td><strong>0.5</strong></td></tr>
    <tr><td>China, <span style="white-space:nowrap">1978–2011</span></td><td>9.5</td><td>4.3</td><td>1.0</td><td>0.7</td><td><strong>3.6</strong></td></tr>
    <tr><td>Korea, <span style="white-space:nowrap">1965–90</span></td><td>9.4</td><td>4.5</td><td>1.4</td><td>0.9</td><td><strong>2.6</strong></td></tr>
    <tr><td>Japan, <span style="white-space:nowrap">1955–73</span></td><td>8.8</td><td>5.3</td><td>1.0</td><td>0.4</td><td><strong>2.2</strong></td></tr>
  </tbody>
</table>
</div>

- **Capital** is growth you get because you invested more.
- **Labour** is more people at work. In India that has lately meant more women, and he thinks it has some way to go.
- **Human capital** is how much schooling those people have had. Labour is quantity, he said, and human capital is quality.
- **Productivity** is whatever is left over: science, technology, innovation. Economists call it total factor productivity.

India's row says something simple. Most of the growth comes from investing more, and very little from getting better at things. On labour and schooling India is close to the other three. On capital it is a little behind. **On productivity it isn't close.**

(If you want to look up any country, use the RBI's KLEMS database for India and the Penn World Table for the rest. Tell your AI to use them too, he said, or it will pull numbers from everywhere.)

<div class="widget" id="s22-mix">
  <p class="w-head">Model №1 — India, with somebody else's productivity</p>
  <div class="w-toggle" role="group" aria-label="Whose productivity growth?" style="flex-wrap: wrap">
    <button type="button" data-v="0.5" aria-pressed="true">India's</button>
    <button type="button" data-v="2.2" aria-pressed="false">Japan's</button>
    <button type="button" data-v="2.6" aria-pressed="false">Korea's</button>
    <button type="button" data-v="3.6" aria-pressed="false">China's</button>
  </div>
  <div class="w-row"><label for="s22-tfp">Productivity, points a year</label><input type="range" id="s22-tfp" data-tfp min="0" max="4" step="0.1" value="0.5"><output data-tfp-l></output></div>
  <div class="w-bars" data-rows></div>
  <p class="w-big" data-verdict></p>
  <p class="w-note" data-note></p>
</div>

## How rare this is

These are the only cases in recorded history, he said, where countries grew at 8 or 9% for a long time: China, Korea, Japan, Taiwan, Hong Kong and Singapore. Add Germany if you like, and it is seven. Indonesia and others stopped much sooner. Most countries, rich or poor, grow at 1, 2 or 3%. That is how Britain and America got rich, slowly, over centuries. Being poor doesn't make a country grow. Bangladesh was held up as a model. It kept its currency artificially strong and is now in a crisis. (We are trying the same thing now, he added, very sadly.)

None of the six was a democracy while it was growing fast, he said. Once a country gets a little richer, voters ask for some of it to be shared out, and growth gets harder. So 6% for twenty years, in a democracy, with perhaps ten more to come, would be historic. He called it a miracle.

Could productivity pick up, a student asked, since India is still early in its run? He can't rule it out. But India has been growing at about 6% since 2003, which isn't early. And it has had false starts. Productivity rose in 2006–07, again around 2015–17, and again after COVID, and each time it fell back.

<div class="ednote">
  <p class="ed-meta">Fact-check, not said in class · how rare</p>
  <p><strong>Rare, but not only six.</strong> The Growth Commission found <a href="https://www.imf.org/external/Pubs/FT/fandd/2008/12/picture.htm">13 economies</a> that grew at 7% or more for at least 25 years after 1950. His six are all on the list. So are <a href="https://www.brettonwoodsproject.org/2008/06/everything-old-is-new-again-growth-commission-rediscovers-the-state/">Botswana, Brazil, Indonesia, Malaysia, Malta, Oman and Thailand</a>. Germany isn't.</p>
  <p><strong>At least two were democracies.</strong> Japan <a href="https://link.springer.com/chapter/10.1007/978-981-97-4375-9_12">has been one since 1952</a>, before the years in his table. Botswana has held <a href="https://democracyweb.org/node/52">free elections since independence in 1966</a>. In both, one party won for decades.</p>
</div>

## What the others did

Within about ten years of taking off, he said, each of these countries had companies that won abroad. Japan had Toyota and Mitsubishi. Korea had Samsung and Hyundai. They sold on merit, and selling abroad matters because that is where the competition is.

Their governments did steer industry, which has failed in most countries that tried it. These cases worked, in his telling, for two reasons. **Companies had to compete with each other at home, and they had to meet export targets.** Korea didn't name Samsung the winner in advance.

India's schemes leave out both. We are happy if Apple comes here, makes phones and exports them, he said. Korea would have wanted a Korean company to learn the whole business and take on Apple. The question to ask any company that gets a subsidy or a tax break is what it has learnt, and how it is doing outside India.

Being big works against India here. Korea's companies couldn't live off Korea, so they had to go abroad. In India, if even a tenth of the population gets rich, that is enough to keep a protected company profitable. So companies lobby for protection and don't deliver much innovation for it. Cars have been protected for 30 or 40 years, he said, and there is no Indian Toyota. In return for protection he would ask for innovation, exports and winning outside. Asking companies to hire more people or raise wages is good politics, he said, and changes nothing.

Two students asked whether the answer is manufacturing or services. That is out of syllabus, he told them. He has no idea which will work. What he can say is what happened in services, where India has had 40 years:

<div class="wa-aside">
  <p class="wa-meta">Prof. Tantri, in class</p>
  <p>"We did not produce any company that could beat US companies in the US. Not one."</p>
</div>

Korea, he said, went from 9% of American income per head in 1970 to 90% by 2019.

None of them grew on foreign money, either. Even when they let foreign firms in, they wanted the technology more than the money. In India, he said, we somehow think foreign investors drive growth. Last year Indians invested about $1.2 trillion at home. Net foreign direct investment was $7 billion.

He did give the government and the RBI credit for one thing. When foreign investors pulled out, and they pulled out in droves, nobody changed the rules to stop them. That will help when they think about coming back.

<div class="ednote">
  <p class="ed-meta">Fact-check, not said in class · Korea and foreign money</p>
  <p><strong>Korea caught up a long way, but not to 90%.</strong> On the Penn World Table, which he recommends, its income per head went from <a href="https://fred.stlouisfed.org/data/PGDPUSKRA621NUPN">13% of America's in 1970 to 62% in 2010</a>, the last year in that edition.</p>
  <p><strong>The $7 billion</strong> is right for 2025–26. On the <a href="https://rbi.org.in/Scripts/BS_ViewBulletin.aspx?Id=24487">RBI's September figures</a>, $97 billion came in, foreign investors took $54 billion back, and Indian companies invested $36 billion abroad. That leaves $6.7 billion. The current year is running well ahead: $13.4 billion from April to July alone.</p>
</div>

## The part that looks safe

Then the good news, which he called India's secret sauce.

Every year a country's roads, machines and buildings wear out a little, and some of what it invests only goes into keeping them running. In most countries, rich and poor, that takes 80 or 90% of the total. In India it takes less than half.

<div style="overflow-x:auto" markdown="0">
<table class="tight">
  <thead><tr><th>₹ lakh crore</th><th>Invested</th><th>Wear and tear</th><th>New capital</th></tr></thead>
  <tbody>
    <tr><td>2022–23</td><td>84.54</td><td>36.82</td><td>47.7</td></tr>
    <tr><td>2023–24</td><td>92.46</td><td>39.47</td><td>53.0</td></tr>
    <tr><td>2024–25</td><td>100.65</td><td>42.54</td><td>58.1</td></tr>
  </tbody>
</table>
</div>

You usually need 3 to 3.5 units of capital to produce one unit of output, he said. So new capital on this scale is worth about ₹15 lakh crore of extra output a year, or 4 to 4.5% growth, straight away. Add a little from labour and a little from productivity, and even a bad case comes to 5 or 5.5%, unless the government really makes a mess of things.

<div class="widget" id="s22-net">
  <p class="w-head">Model №2 — what is left after wear and tear</p>
  <div class="w-toggle" role="group" aria-label="Which country?" style="flex-wrap: wrap">
    <button type="button" data-v="42" aria-pressed="true">India, 2024–25</button>
    <button type="button" data-v="80" aria-pressed="false">Most countries, he said</button>
    <button type="button" data-v="90" aria-pressed="false">The US, he said</button>
  </div>
  <div class="w-row"><label for="s22-wear">Share lost to wear and tear</label><input type="range" id="s22-wear" data-wear min="20" max="100" step="1" value="42"><output data-wear-l></output></div>
  <div class="w-bars" data-rows></div>
  <p class="w-big" data-verdict></p>
  <p class="w-note" data-note></p>
</div>

There are two reasons the gap is so wide. Indians save a lot, 30 to 35% of GDP. And India doesn't have much capital yet. It is worth about three times GDP, where rich countries have five, six or seven times, because until the 1990s hardly anyone except the government invested.

Couldn't it mean we just aren't looking after what we have, a student asked. He couldn't rule that out. He hasn't modelled it, but he is reasonably sure the main reason is that there is less to look after.

He asked for this chart to be made for Bangladesh, Nigeria, or any rich country. You won't find one as good as India's right now, he said.

<div class="ednote">
  <p class="ed-meta">Fact-check, not said in class · wear and tear</p>
  <p>These are the figures on his slide, which cites the new national accounts. Speaking, he once gave the last one as 48. The slide has 42.54, and only that leaves the ₹58 lakh crore he went on to use.</p>
</div>

## What runs out, and what doesn't

A student said the young population would keep adding to labour. It will help, the professor said, and women joining can carry it further even as the population ages. About 55% of adults are in the labour force, and 30-odd per cent of women. You can't take that to 90%.

Capital runs out too. The more you have, the more of your investment goes into upkeep, until there is nothing left over. That is where rich countries are. He has seen projections of a $30 or $40 trillion economy in which wear and tear stays at a quarter of investment for ever. In a proper projection it goes up.

<div class="wa-aside">
  <p class="wa-meta">Prof. Tantri, in class</p>
  <p>"The only thing that'll keep going is productivity."</p>
</div>

So will India be a rich country by 2047? He expects 6 to 7%, perhaps 7.5%, for some years. At that pace you might get to $10,000 or $12,000 a head. For $25,000 or more, you need productivity. If it did join in, he said, 10, 11 or even 12% for ten or fifteen years would be easy, and that is why he won't rule it out.

<div class="wa-aside">
  <p class="wa-meta">Prof. Tantri, in class</p>
  <p>"I see a narrow path that we do very well, but I also see a very narrow path that we do very badly."</p>
</div>

A student who works with start-ups was more hopeful. You are on the ground, the professor said, and if you are optimistic, that's great. He named two places where things are going well himself, defence technology and oil refining. A little tension in the world may even help India, he thinks, because then its size and stability count for more. What he is waiting for is scale: a science company worth ₹3 or 5 lakh crore. What has grown big so far, he said, is delivery, food and fashion, for customers at home.

<div class="ednote">
  <p class="ed-meta">Fact-check, not said in class · people at work</p>
  <p>His figures hold. In <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2349810">November 2026</a>, 56.3% of people aged 15 and over were in the labour force, and 36.1% of women, up from 35.0% a month earlier.</p>
</div>

## Who does the investing

Asked who is behind the ₹100 lakh crore, he gave a breakdown from memory, without the data in front of him:

- **Government**, about ₹16–17 lakh crore, most of it the Centre.
- **Housing**, ₹15–20 lakh crore.
- **Small businesses** that aren't companies, ₹12–15 lakh crore. He called this one of the very positive things happening. Ten years ago they put 2.3 or 2.4% of GDP into machinery and equipment, he said, and it is now 4.5%.
- **Gold**, about ₹2.5 lakh crore.
- **Large companies**, the rest.

## What to take from it

**Watch productivity.** He will be watching the number carefully, he said. If it starts to climb, his view changes.

**Ask what was learnt.** When a foreign company sets up here, he said, the question isn't only how much it exported. It is what our own companies learnt from it.

**Read *Red Dawn Over China*** by Frank Dikötter, he said, and you'll see that China started out far worse off than India.

Next time: savings, and what they are made of.

## Sources

- Prof. Tantri, Session 22 (28 November 2026): the class and his slides, "Growth accounting across high-growth episodes" and "Fixed investment exceeds capital consumption". Quotes were checked against the meeting transcript and a second machine transcription of the audio.
- Pay: [terms of the Eighth Pay Commission](https://www.pmindia.gov.in/?p=16722621), Prime Minister's Office · [its status in December 2026](https://www.psuconnect.in/news/8th-pay-commission-latest-update-december-2026-when-will-the-report-come-and-salary-hike-begin/68928), PSU Connect.
- Growth: ["The Ingredients of Sustained High Growth"](https://www.imf.org/external/Pubs/FT/fandd/2008/12/picture.htm), IMF *Finance & Development*, 2008 · [the Growth Commission's 13](https://www.brettonwoodsproject.org/2008/06/everything-old-is-new-again-growth-commission-rediscovers-the-state/) · [Korea's income against America's](https://fred.stlouisfed.org/data/PGDPUSKRA621NUPN), Penn World Table 7.1 via the St. Louis Fed.
- Elections: [Asia since the war](https://link.springer.com/chapter/10.1007/978-981-97-4375-9_12), Springer · [Botswana](https://democracyweb.org/node/52), Democracy Web.
- India: [foreign investment](https://rbi.org.in/Scripts/BS_ViewBulletin.aspx?Id=24487), RBI Bulletin, September 2026 · [labour force, November 2026](https://pib.gov.in/PressReleasePage.aspx?PRID=2349810), PIB.
- Earlier sessions: [real exchange rates and productivity]({% post_url 2025-12-04-real-exchange-rates-and-productivity %}) · [reading India's balance of payments]({% post_url 2026-06-21-reading-indias-balance-of-payments %}).

<script src="{{ '/assets/js/s22-machines.js' | relative_url }}" defer></script>
