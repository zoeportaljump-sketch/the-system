/* The two people who rent your homes: old friends from the bank. Once a day they have something to say, and you pick an answer.
   One talk: [what they say, [answer, answer], which answer they like better, what they say to the first, to the second]. Every line: English, Cantonese, Taiwan, mainland. */
const Tenants = (() => {
  const at = { en: 0, yue: 1, tw: 2, cn: 3 }[window.SG_LANG] || 0, W = a => a[at];
  const WHO = { walkup: { face: 1, look: 2, name: 'Toby' }, sea: { face: 2, look: 3, name: 'Jasper' } };
  const IDLE = {
    walkup: [['"Same time tomorrow? I will print an invitation."', '「聽日同一時間？我印張請帖俾你。」', '「明天同一時間？我印張邀請函給你。」', '「明天同一时间？我印张邀请函给你。」'], ['"The printer is resting. So am I."', '「部影印機抖緊。我都係。」', '「影印機在休息，我也是。」', '「复印机在休息，我也是。」']],
    sea: [['"Come back tomorrow. I am busy looking at the sea."', '「聽日再嚟啦，我忙緊望海。」', '「明天再來，我正忙著看海。」', '「明天再来，我正忙着看海。」'], ['"I would offer you a drink, but it is my last one."', '「想請你飲嘢㗎，不過得返一支。」', '「想請你喝一杯，可是只剩一瓶。」', '「想请你喝一杯，可是只剩一瓶。」']] };
  const TALK = {
    walkup: [
      [['"I took the office copier home. It looked lonely."', '「我將公司部影印機搬咗返屋企。佢睇落好寂寞。」', '「我把公司的影印機搬回家了，它看起來很寂寞。」', '「我把公司的复印机搬回家了，它看起来很寂寞。」'],
        [[['Does it pay rent too?', '佢有冇交租？', '它有付房租嗎？', '它有付房租吗？']], [['Bring it back.', '搬返去啦。', '搬回去吧。', '搬回去吧。']]], 0,
        ['"In copies. I have forty of today\'s rent."', '「有，用影印嘅。今日份租我有四十張。」', '「有，用影印的。今天的房租我有四十張。」', '「有，用复印的。今天的房租我有四十张。」'], ['"It heard you. Now it has a paper jam."', '「佢聽到㗎。而家卡咗紙。」', '「它聽到了，現在卡紙了。」', '「它听到了，现在卡纸了。」']],
      [['"Three floors, no lift. My legs asked for a raise."', '「三樓冇𨋢。我對腳同我講要加人工。」', '「三樓沒電梯，我的腳說要加薪。」', '「三楼没电梯，我的腿说要加薪。」'],
        [[['Tell them the market is bad.', '同佢講今年市道差。', '跟它說今年景氣差。', '跟它说今年行情差。']], [['Rest on the second floor.', '喺二樓抖下囉。', '在二樓休息一下。', '在二楼休息一下。']]], 1,
        ['"They said they will talk to my shoes."', '「佢哋話要同對鞋傾。」', '「它們說要找鞋子談。」', '「它们说要找鞋子谈。」'], ['"There is a chair there now. A neighbour brings soup. You are a genius."', '「而家嗰度有張櫈，仲有鄰居送湯。你真係天才。」', '「現在那裡有張椅子，還有鄰居送湯。你真是天才。」', '「现在那里有把椅子，还有邻居送汤。你真是天才。」']],
      [['"I read a page I was not supposed to read. It was the lunch menu."', '「我今日睇咗張唔應該睇嘅紙。原來係午餐餐牌。」', '「我今天看了一張不該看的紙，結果是午餐菜單。」', '「我今天看了一张不该看的纸，结果是午餐菜单。」'],
        [[['Was it good news?', '係咪好消息？', '是好消息嗎？', '是好消息吗？']], [['You should read less.', '你睇少啲嘢啦。', '你少看一點吧。', '你少看一点吧。']]], 0,
        ['"Fish on Friday. I bought everything on Thursday."', '「星期五有魚。我星期四已經買定晒。」', '「星期五有魚，我星期四就全買了。」', '「星期五有鱼，我星期四就全买了。」'], ['"I tried. The pages find me."', '「我試過。啲紙自己搵上門。」', '「我試過，那些紙會自己找上門。」', '「我试过，那些纸会自己找上门。」']],
      [['"I painted the wall. Then I ran out of paint."', '「我油咗道牆。油到一半冇晒油。」', '「我刷了牆，刷到一半沒漆了。」', '「我刷了墙，刷到一半没漆了。」'],
        [[['Half a wall is half the rent?', '油一半，租都收一半？', '刷一半，房租也算一半？', '刷一半，房租也算一半？']], [['I like it. Very modern.', '幾靚喎，好現代。', '很好看，很現代。', '很好看，很现代。']]], 1,
        ['"Please do not say that. I will paint faster."', '「唔好咁講啦，我油快啲。」', '「別這樣說，我刷快一點。」', '「别这样说，我刷快一点。」'], ['"Finally. Somebody who understands art. And me."', '「終於有人識藝術。又識我。」', '「終於有人懂藝術，也懂我。」', '「终于有人懂艺术，也懂我。」']],
      [['"My plant died. It was plastic."', '「我盆植物死咗。佢係膠嘅。」', '「我的盆栽死了。它是塑膠的。」', '「我的盆栽死了。它是塑料的。」'],
        [[['How do you know it died?', '你點知佢死咗？', '你怎麼知道它死了？', '你怎么知道它死了？']], [['Sorry for your loss.', '節哀順變。', '節哀順變。', '节哀顺变。']]], 0,
        ['"It stopped looking happy. I print it a new one every week now."', '「佢個樣唔開心咗。而家我每星期印盆新嘅。」', '「它看起來不開心了。現在我每週印一盆新的。」', '「它看起来不开心了。现在我每周打印一盆新的。」'], ['"Thank you. It was a good plant. Very quiet."', '「多謝。佢係一盆好植物，好靜。」', '「謝謝。它是盆好植物，很安靜。」', '「谢谢。它是盆好植物，很安静。」']],
      [['"I bought the stock the printer told me to buy. The printer was testing."', '「影印機叫我買嗰隻股，我買咗。原來佢試機。」', '「影印機叫我買的那檔股票我買了，結果它只是在試印。」', '「复印机叫我买的那只股票我买了，结果它只是在试印。」'],
        [[['Buy what you understand.', '買啲你明嘅嘢啦。', '買你懂的東西吧。', '买你懂的东西吧。']], [['What does it say today?', '佢今日講乜？', '它今天說什麼？', '它今天说什么？']]], 0,
        ['"I understand paper. Is there a paper stock?"', '「我淨係明紙。有冇紙股？」', '「我只懂紙。有紙的股票嗎？」', '「我只懂纸。有纸的股票吗？」'], ['"Low ink. I think that means sell."', '「墨水不足。我覺得即係叫我沽。」', '「墨水不足。我想這是叫我賣。」', '「墨水不足。我想这是叫我卖。」']],
      [['"The boss asked who jammed the machine. I said the wind."', '「老細問邊個整卡部機。我話係風。」', '「老闆問是誰把機器弄卡紙的，我說是風。」', '「老板问是谁把机器弄卡纸的，我说是风。」'],
        [[['Always tell the truth.', '做人要講真話。', '做人要說實話。', '做人要说实话。']], [['Strong wind. I felt it too.', '好大風，我都感覺到。', '風很大，我也感覺到了。', '风很大，我也感觉到了。']]], 1,
        ['"I did. The next day. To the wind."', '「我有講。第二日，同啲風講。」', '「我說了。隔天，對著風說的。」', '「我说了。第二天，对着风说的。」'], ['"That is why you own the flat and I rent it."', '「所以你係業主，我係租客。」', '「所以你是房東，我是房客。」', '「所以你是房东，我是租客。」']],
      [['"I made you a key. I made forty. I may have pressed the wrong button."', '「我幫你配咗條鎖匙。一配配咗四十條，可能撳錯掣。」', '「我幫你打了鑰匙，一打就四十把，可能按錯鍵了。」', '「我帮你配了钥匙，一配就四十把，可能按错键了。」'],
        [[['Who has the other 39?', '其餘 39 條喺邊？', '另外 39 把在哪？', '另外 39 把在哪？']], [['Great, I lose keys a lot.', '好嘢，我成日唔見鎖匙。', '太好了，我常弄丟鑰匙。', '太好了，我常弄丢钥匙。']]], 1,
        ['"The neighbours. We have a very friendly building now."', '「啲鄰居囉。而家成棟樓好和諧。」', '「鄰居。現在整棟樓很和睦。」', '「邻居。现在整栋楼很和睦。」'], ['"You see? A plan. I always had a plan."', '「係咪呢，我一早計劃好㗎。」', '「看吧，我早就計劃好了。」', '「看吧，我早就计划好了。」']]
    ],
    sea: [
      [['"I got the sunglasses for the sea view. The sea cannot see me now."', '「我為咗海景戴黑超。而家個海睇唔到我。」', '「我為了海景戴墨鏡，現在大海看不到我了。」', '「我为了海景戴墨镜，现在大海看不到我了。」'],
        [[['Take them off once.', '除低睇一次啦。', '拿下來看一次吧。', '摘下来看一次吧。']], [['Very smart.', '好聰明。', '真聰明。', '真聪明。']]], 0,
        ['"Wow. It is blue. Nobody told me it was blue."', '「嘩，原來係藍色。冇人同我講過。」', '「哇，原來是藍色的，沒人跟我說。」', '「哇，原来是蓝色的，没人跟我说。」'], ['"I know. My uncle says so too, but slower."', '「我知。我阿叔都係咁講，不過講得好慢。」', '「我知道。我叔叔也這麼說，只是說得很慢。」', '「我知道。我叔叔也这么说，只是说得很慢。」']],
      [['"I bought a surfboard. I cannot swim."', '「我買咗塊滑浪板。我唔識游水。」', '「我買了衝浪板。我不會游泳。」', '「我买了冲浪板。我不会游泳。」'],
        [[['Big bet. I respect it.', '落注夠大，我服你。', '下注夠大，我服你。', '下注够大，我服你。']], [['Sell it.', '賣返佢啦。', '賣掉吧。', '卖掉吧。']]], 0,
        ['"Exactly! You buy first, and learn on the way down."', '「係囉！買咗先，跌緊嗰陣再學。」', '「就是！先買，往下掉的時候再學。」', '「就是！先买，往下掉的时候再学。」'], ['"I tried. The buyer cannot swim either."', '「我試過。個買家都唔識游水。」', '「我試過，買家也不會游泳。」', '「我试过，买家也不会游泳。」']],
      [['"My uncle asked what I do all day. I showed him the view."', '「阿叔問我成日做乜。我帶佢睇個海景。」', '「叔叔問我整天在做什麼，我帶他看海景。」', '「叔叔问我整天在做什么，我带他看海景。」'],
        [[['And your work?', '咁你份工呢？', '那你的工作呢？', '那你的工作呢？']], [['What did he say?', '佢講咩？', '他說什麼？', '他说什么？']]], 1,
        ['"It is going very well without me."', '「冇咗我，佢做得好好。」', '「沒有我，它做得很好。」', '「没有我，它做得很好。」'], ['"He stayed four hours. Now he has a chair here."', '「佢坐咗四個鐘。而家佢喺度有張專用櫈。」', '「他坐了四個小時，現在這裡有他的專用椅。」', '「他坐了四个小时，现在这里有他的专用椅。」']],
      [['"I put everything on one stock. And one pizza."', '「我成副身家買咗一隻股票。同一個薄餅。」', '「我把全部身家買了一檔股票，和一個披薩。」', '「我把全部身家买了一只股票，和一个披萨。」'],
        [[['How is the stock?', '隻股票點呀？', '股票怎麼樣？', '股票怎么样？']], [['How is the pizza?', '個薄餅點呀？', '披薩怎麼樣？', '披萨怎么样？']]], 1,
        ['"Let us talk about the pizza."', '「不如講下個薄餅。」', '「我們來聊聊披薩吧。」', '「我们来聊聊披萨吧。」'], ['"Best thing I own. It only went down once, on the floor."', '「係我最好嘅資產。淨係跌過一次，跌落地。」', '「是我最好的資產，只跌過一次，跌到地上。」', '「是我最好的资产，只跌过一次，跌到地上。」']],
      [['"Can I pay the rent in confidence?"', '「我可唔可以用自信交租？」', '「我可以用自信付房租嗎？」', '「我可以用自信付房租吗？」'],
        [[['Only in cash.', '淨係收現金。', '只收現金。', '只收现金。']], [['How much do you have?', '你有幾多先？', '你有多少？', '你有多少？']]], 1,
        ['"Cold. Professional. You should run my uncle\'s bank."', '「好冷酷，好專業。你應該去管我阿叔間銀行。」', '「冷酷又專業，你該去管我叔叔的銀行。」', '「冷酷又专业，你该去管我叔叔的银行。」'], ['"Enough for the whole building. I will pay cash too, do not worry."', '「夠交成棟樓。放心，現金我都有交。」', '「夠付整棟樓。放心，現金我也會付。」', '「够付整栋楼。放心，现金我也会付。」']],
      [['"A seagull stole my lunch. I admire that."', '「隻海鷗搶咗我個午餐。我好欣賞佢。」', '「海鷗搶了我的午餐，我很欣賞牠。」', '「海鸥抢了我的午餐，我很欣赏它。」'],
        [[['Quick, brave, no fees.', '夠快、夠膽、唔收手續費。', '夠快、夠膽、不收手續費。', '够快、够胆、不收手续费。']], [['Close the window.', '閂窗啦。', '把窗關上。', '把窗关上。']]], 0,
        ['"I offered him a job. He starts Monday."', '「我請咗佢返工，星期一開始。」', '「我請牠來上班，星期一開始。」', '「我请它来上班，星期一开始。」'], ['"Then how would he get to work?"', '「咁佢點入嚟返工？」', '「那牠怎麼進來上班？」', '「那它怎么进来上班？」']],
      [['"I was wrong eleven times today. Tomorrow I must be right."', '「我今日錯咗十一次。聽日一定啱。」', '「我今天錯了十一次，明天一定對。」', '「我今天错了十一次，明天一定对。」'],
        [[['It does not work like that.', '唔係咁計㗎。', '不是這樣算的。', '不是这样算的。']], [['Twelve is a nice number.', '十二次都幾吉利。', '十二次也很吉利。', '十二次也挺吉利。']]], 0,
        ['"Really? You are the first person to tell me. Thank you."', '「真㗎？你係第一個話我知。多謝。」', '「真的？你是第一個告訴我的人，謝謝。」', '「真的？你是第一个告诉我的人，谢谢。」'], ['"I bet on it. Now it is twelve."', '「我買咗會。而家十二次。」', '「我押了會，現在十二次了。」', '「我押了会，现在十二次了。」']],
      [['"I threw a party. Nobody came. Best party ever."', '「我開咗個派對。冇人嚟。係最好嗰次。」', '「我辦了派對，沒人來，是最棒的一次。」', '「我办了派对，没人来，是最棒的一次。」'],
        [[['Next time, call me.', '下次叫埋我。', '下次叫上我。', '下次叫上我。']], [['No mess at least.', '起碼唔使執嘢。', '至少不用收拾。', '至少不用收拾。']]], 0,
        ['"You would come? I need a minute. It is the sunglasses."', '「你會嚟？等我一陣。係副黑超整到我流眼水。」', '「你會來？等我一下，是墨鏡讓我流眼淚。」', '「你会来？等我一下，是墨镜让我流眼泪。」'], ['"There was one seagull. It was a lot."', '「有隻海鷗嚟過。佢一隻已經好亂。」', '「來了一隻海鷗，牠一隻就很亂了。」', '「来了一只海鸥，它一只就很乱了。」']]
    ] };
  const talk = (id, n) => { const [say, [a, b], best, x, y] = TALK[id][n % TALK[id].length]; return { say: W(say), answers: [W(a[0]), W(b[0])], best, back: [W(x), W(y)] }; };
  return { WHO, talk, idle: (id, day) => W(IDLE[id][day % IDLE[id].length]), TALK };
})();
