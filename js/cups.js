/* More achievements, added to the first 31 in content.js. One line each:
   id, group, goal (0 = marked where it happens in engine.js), how far you are (s, h) => number, 1 = money, then name and what to do, each in English, Cantonese, Taiwan and mainland words.
   h: what the engine lends, see REACHED there. Groups: money, stock, market, fund, home, life, hide */
const SG_CUPS = (function () {
  const M = 1e8, sum = (l, f) => (l || []).reduce((n, x) => n + f(x), 0), run = s => { let n = 0, best = 0; for (const r of s.xch && s.xch.r || []) { n = r.mv > 0 ? n + 1 : 0; best = Math.max(best, n); } return best; }, kinds = s => ['instinct', 'nerve', 'tongue'].map(k => s.skills[k]);
  const held = s => ['BRD', 'ZAP', 'GLM', 'HOM', 'AUR'].filter(t => s.pos[t] && s.pos[t].qty > 0).length, co = s => s.co || {}, px = (s, h) => s.co && s.co.st === 'live' ? h.fundPx(s.co) : 0, times = s => co(s).n || 0;
  const list = [
    ['w10m', 'money', 10 * M, (s, h) => h.worth(s), 1, 'Eight figures', '八位數', '八位數', '八位数', 'Be worth $10,000,000.', '身家去到 $10,000,000。', '身家達到 $10,000,000。', '身家达到 $10,000,000。'],
    ['w500m', 'money', 500 * M, (s, h) => h.worth(s), 1, 'Half way to a billion', '半個十億富翁', '半個十億富翁', '半个十亿富翁', 'Be worth $500,000,000.', '身家去到 $500,000,000。', '身家達到 $500,000,000。', '身家达到 $500,000,000。'],
    ['w5b', 'money', 5000 * M, (s, h) => h.worth(s), 1, 'Own a small country', '夠買個小國', '買得起一個小國', '买得起一个小国', 'Be worth $5,000,000,000.', '身家去到 $5,000,000,000。', '身家達到 $5,000,000,000。', '身家达到 $5,000,000,000。'],
    ['w10b', 'money', 1e4 * M, (s, h) => h.worth(s), 1, 'They name a street after you', '有條街跟你姓', '有條街用你的名字', '有条街用你的名字', 'Be worth $10,000,000,000.', '身家去到 $10,000,000,000。', '身家達到 $10,000,000,000。', '身家达到 $10,000,000,000。'],
    ['w100b', 'money', 1e5 * M, (s, h) => h.worth(s), 1, 'The richest in the galaxy', '銀河系首富', '銀河系首富', '银河系首富', 'Be worth $100,000,000,000.', '身家去到 $100,000,000,000。', '身家達到 $100,000,000,000。', '身家达到 $100,000,000,000。'],
    ['cash10m', 'money', 10 * M, s => s.cash, 1, 'Mattress full of money', '床褥底塞滿錢', '床墊下塞滿錢', '床垫下塞满钱', 'Hold $10,000,000 in cash.', '手上有 $10,000,000 現金。', '手上有 $10,000,000 現金。', '手上有 $10,000,000 现金。'],
    ['cash100m', 'money', 100 * M, s => s.cash, 1, 'The bank borrows from you', '銀行要問你借錢', '銀行要跟你借錢', '银行要跟你借钱', 'Hold $100,000,000 in cash.', '手上有 $100,000,000 現金。', '手上有 $100,000,000 現金。', '手上有 $100,000,000 现金。'],
    ['taxman', 'money', M, s => sum(s.weeks, w => Math.max(0, -(+(w.k || {}).tax || 0))), 1, 'Model taxpayer', '模範納稅人', '模範納稅人', '模范纳税人', 'Pay $1,000,000 of wealth tax in all.', '總共交咗 $1,000,000 富豪稅。', '總共繳了 $1,000,000 富豪稅。', '总共交了 $1,000,000 富豪税。'],
    ['aaa', 'money', 1, (s, h) => +(h.grade(s) === 'AAA'), 0, 'Triple A', '三條 A', '三個 A', '三个 A', 'Reach credit rating AAA.', '信貸評級去到 AAA。', '信用評級達到 AAA。', '信用评级达到 AAA。'],
    ['day30', 'money', 30, s => s.day, 0, 'One month alive', '捱過一個月', '撐過一個月', '撑过一个月', 'Reach day 30.', '玩到第 30 日。', '玩到第 30 天。', '玩到第 30 天。'],
    ['day100', 'money', 100, s => s.day, 0, 'A hundred sleeps', '瞓咗一百晚', '睡了一百晚', '睡了一百晚', 'Reach day 100.', '玩到第 100 日。', '玩到第 100 天。', '玩到第 100 天。'],
    ['day200', 'money', 200, s => s.day, 0, 'Part of the furniture', '老街坊', '老鄰居', '老街坊', 'Reach day 200.', '玩到第 200 日。', '玩到第 200 天。', '玩到第 200 天。'],
    ['day365', 'money', 365, s => s.day, 0, 'Happy anniversary', '一週年快樂', '一週年快樂', '一周年快乐', 'Reach day 365.', '玩到第 365 日。', '玩到第 365 天。', '玩到第 365 天。'],

    ['buy1', 'stock', 1, s => +!!s.did.first, 0, 'Now you are an investor', '由今日起係股民', '從今天起是股民', '从今天起是股民', 'Buy your first shares.', '第一次買股票。', '第一次買股票。', '第一次买股票。'],
    ['short1', 'stock', 1, s => +!!s.did.short, 0, 'Happy when it falls', '跌都咁開心', '跌了還這麼開心', '跌了还这么开心', 'Make money with a short.', '沽空賺到錢。', '放空賺到錢。', '做空赚到钱。'],
    ['held3', 'stock', 3, held, 0, 'Three baskets', '三個籃', '三個籃子', '三个篮子', 'Hold 3 companies at once.', '同時揸住 3 間公司。', '同時持有 3 家公司。', '同时持有 3 家公司。'],
    ['held5', 'stock', 5, held, 0, 'One of everything, please', '每樣嚟一份', '每樣來一份', '每样来一份', 'Hold all 5 companies at once.', '同時揸住全部 5 間公司。', '同時持有全部 5 家公司。', '同时持有全部 5 家公司。'],
    ['n100k', 'stock', M / 10, s => Math.max(0, s.stats.best), 1, 'Paid while asleep', '瞓覺都有錢收', '睡覺也賺錢', '睡觉也赚钱', 'Win $100,000 in one night.', '一晚賺 $100,000。', '一晚賺 $100,000。', '一晚赚 $100,000。'],
    ['n1m', 'stock', M, s => Math.max(0, s.stats.best), 1, 'One night, one million', '一晚一百萬', '一晚一百萬', '一晚一百万', 'Win $1,000,000 in one night.', '一晚賺 $1,000,000。', '一晚賺 $1,000,000。', '一晚赚 $1,000,000。'],
    ['n10m', 'stock', 10 * M, s => Math.max(0, s.stats.best), 1, 'Too excited to sleep', '興奮到瞓唔著', '興奮到睡不著', '兴奋到睡不着', 'Win $10,000,000 in one night.', '一晚賺 $10,000,000。', '一晚賺 $10,000,000。', '一晚赚 $10,000,000。'],
    ['n100m', 'stock', 100 * M, s => Math.max(0, s.stats.best), 1, 'The night of the century', '世紀一夜', '世紀一夜', '世纪一夜', 'Win $100,000,000 in one night.', '一晚賺 $100,000,000。', '一晚賺 $100,000,000。', '一晚赚 $100,000,000。'],
    ['run10', 'stock', 10, s => s.stats.streak, 0, 'Ten in a row', '十連勝', '十連勝', '十连胜', 'Make money trading ten nights in a row.', '連續十晚買賣賺錢。', '連續十晚買賣賺錢。', '连续十晚买卖赚钱。'],
    ['index', 'stock', 1, s => +!!s.did.idxwin, 0, 'Ride the whole city', '成個城市幫你賺', '整座城市幫你賺', '整座城市帮你赚', 'Make money with the market index.', '買大市指數賺到錢。', '買大盤指數賺到錢。', '买大盘指数赚到钱。'],
    ['lend', 'stock', 0, null, 0, 'With somebody else’s money', '用人哋啲錢', '用別人的錢', '用别人的钱', 'Buy shares with money borrowed from the bank.', '用孖展買一次股票。', '用融資買一次股票。', '用融资买一次股票。'],
    ['lend2', 'stock', 0, null, 0, 'Double or nothing', '注碼加倍', '加倍下注', '加倍下注', 'Buy shares for twice your own money.', '用 2 倍或以上孖展買股票。', '用 2 倍以上融資買股票。', '用 2 倍以上融资买股票。'],
    ['pays', 'stock', 0, null, 0, 'Bricks that pay', '磚頭出糧', '磚頭發薪水', '砖头发工资', 'Get a weekly payout from HOM.', '收到一次 HOM 每星期派息。', '收到一次 HOM 每週配息。', '收到一次 HOM 每周派息。'],
    ['etf1m', 'stock', M, s => s.fund ? s.fund.v : 0, 1, 'Slow and rich', '細水長流', '細水長流', '细水长流', 'Have $1,000,000 in your portfolio.', '投資組合去到 $1,000,000。', '投資組合達到 $1,000,000。', '投资组合达到 $1,000,000。'],

    ['mk1', 'market', 1, s => s.mk ? s.mk.buys.length : 0, 0, 'I believe in you', '我信你', '我相信你', '我相信你', 'Buy the fund of a real player.', '買一隻真人玩家嘅基金。', '買一檔真人玩家的基金。', '买一只真人玩家的基金。'],
    ['mk3', 'market', 3, s => new Set((s.mk ? s.mk.buys : []).map(b => b.shop)).size, 0, 'Friends with everybody', '個個都係朋友', '每個都是朋友', '每个都是朋友', 'Hold 3 funds of real players at once.', '同時揸住 3 隻真人基金。', '同時持有 3 檔真人基金。', '同时持有 3 只真人基金。'],
    ['mkv1m', 'market', M, (s, h) => h.mkValue(s), 1, 'Serious shareholder', '認真股東', '認真的股東', '认真的股东', 'Hold $1,000,000 of funds of real players.', '揸住 $1,000,000 真人基金。', '持有 $1,000,000 真人基金。', '持有 $1,000,000 真人基金。'],
    ['mkv100m', 'market', 100 * M, (s, h) => h.mkValue(s), 1, 'The whale', '大鱷', '大戶', '大户', 'Hold $100,000,000 of funds of real players.', '揸住 $100,000,000 真人基金。', '持有 $100,000,000 真人基金。', '持有 $100,000,000 真人基金。'],
    ['mkw1m', 'market', 0, null, 0, 'Thank you, CEO', '多謝晒 CEO', '謝謝 CEO', '谢谢 CEO', 'Win $1,000,000 by selling a fund once.', '賣一次真人基金賺 $1,000,000。', '賣一次真人基金賺 $1,000,000。', '卖一次真人基金赚 $1,000,000。'],
    ['mkw10m', 'market', 0, null, 0, 'The CEO buys you dinner', 'CEO 要請你食飯', 'CEO 該請你吃飯', 'CEO 该请你吃饭', 'Win $10,000,000 by selling a fund once.', '賣一次真人基金賺 $10,000,000。', '賣一次真人基金賺 $10,000,000。', '卖一次真人基金赚 $10,000,000。'],
    ['mkx2', 'market', 0, null, 0, 'In early, out late', '識買又識賣', '會買又會賣', '会买又会卖', 'Sell a fund for double of what you paid.', '用雙倍價錢賣走一隻真人基金。', '用兩倍價錢賣掉一檔真人基金。', '用两倍价钱卖掉一只真人基金。'],
    ['opt1', 'market', 0, null, 0, 'I have options', '我有得揀', '我有選擇', '我有选择', 'Buy your first option.', '第一次買期權。', '第一次買選擇權。', '第一次买期权。'],
    ['optwin', 'market', 0, null, 0, 'Called it', '估中咗', '猜對了', '猜对了', 'Make money with an option.', '買期權賺到錢。', '買選擇權賺到錢。', '买期权赚到钱。'],
    ['optx5', 'market', 0, null, 0, 'Small ticket, big show', '以小博大', '以小搏大', '以小博大', 'Get five times your money from one option.', '一張期權收返 5 倍或以上。', '一張選擇權收回 5 倍以上。', '一张期权收回 5 倍以上。'],
    ['dt1', 'market', 0, null, 0, 'Fresh today', '今日新鮮', '今日新鮮', '今日新鲜', 'Make your first day trade.', '第一次買即日鮮。', '第一次做當沖。', '第一次做日内交易。'],
    ['dtwin', 'market', 0, null, 0, 'Twenty percent on top', '再加兩成', '再加兩成', '再加两成', 'Win the day trade bonus.', '攞到即日鮮獎金。', '拿到當沖獎金。', '拿到日内奖金。'],
    ['lot1', 'market', 0, null, 0, 'It could be you', '有買有希望', '有買有希望', '有买有希望', 'Buy a lottery ticket.', '買一張彩票。', '買一張彩票。', '买一张彩票。'],
    ['lotwin', 'market', 0, null, 0, 'It was you', '真係你', '真的是你', '真的是你', 'Win the lottery.', '中彩票。', '中彩票。', '中彩票。'],

    ['co1', 'fund', 1, s => +!!s.co, 0, 'Call me CEO', '叫我 CEO', '叫我 CEO', '叫我 CEO', 'Start your own fund.', '開自己嘅基金。', '開自己的基金。', '开自己的基金。'],
    ['listed', 'fund', 1, s => +!!s.did.listed, 0, 'Ring the bell', '上市敲鐘', '上市敲鐘', '上市敲钟', 'Put your fund on the market.', '基金上市。', '基金上市。', '基金上市。'],
    ['s10', 'fund', 10, times, 0, 'Warming up', '熱身完畢', '熱身完畢', '热身完毕', 'Run 10 sessions of your fund.', '自己基金開市 10 次。', '自己的基金開盤 10 次。', '自己的基金开盘 10 次。'],
    ['s50', 'fund', 50, times, 0, 'Fast fingers', '手指靈活', '手指靈活', '手指灵活', 'Run 50 sessions of your fund.', '自己基金開市 50 次。', '自己的基金開盤 50 次。', '自己的基金开盘 50 次。'],
    ['s200', 'fund', 200, times, 0, 'Married to the market', '嫁咗俾個市', '嫁給了股市', '嫁给了股市', 'Run 200 sessions of your fund.', '自己基金開市 200 次。', '自己的基金開盤 200 次。', '自己的基金开盘 200 次。'],
    ['px200', 'fund', 200, px, 0, 'First double', '第一次翻倍', '第一次翻倍', '第一次翻倍', 'Bring your share price to $200.', '自己股價去到 $200。', '自己的股價到 $200。', '自己的股价到 $200。'],
    ['px500', 'fund', 500, px, 0, 'Blue blood', '藍血貴族', '藍血貴族', '蓝血贵族', 'Bring your share price to $500.', '自己股價去到 $500。', '自己的股價到 $500。', '自己的股价到 $500。'],
    ['px1000', 'fund', 1000, px, 0, 'King of the board', '報價板之王', '報價板之王', '报价板之王', 'Bring your share price to $1,000.', '自己股價去到 $1,000。', '自己的股價到 $1,000。', '自己的股价到 $1,000。'],
    ['px5000', 'fund', 5000, px, 0, 'Out of the chart', '個圖都裝唔落', '圖表都裝不下', '图表都装不下', 'Bring your share price to $5,000.', '自己股價去到 $5,000。', '自己的股價到 $5,000。', '自己的股价到 $5,000。'],
    ['up10', 'fund', 0, null, 0, 'Sixty golden seconds', '黃金六十秒', '黃金六十秒', '黄金六十秒', 'Lift your share price 10% in one session.', '一次開市，股價升 10%。', '一次開盤，股價漲 10%。', '一次开盘，股价涨 10%。'],
    ['upfive', 'fund', 5, run, 0, 'Five green candles', '五支綠燭', '五根上漲 K 棒', '五根上涨 K 线', 'End 5 sessions in a row higher.', '連續 5 次開市都升。', '連續 5 次開盤都漲。', '连续 5 次开盘都涨。'],
    ['upten', 'fund', 10, run, 0, 'They think you cheat', '人哋以為你出貓', '別人以為你作弊', '别人以为你作弊', 'End 10 sessions in a row higher.', '連續 10 次開市都升。', '連續 10 次開盤都漲。', '连续 10 次开盘都涨。'],
    ['fee1m', 'fund', M, s => co(s).fees || 0, 1, 'Paid for being good', '有料到先有分', '有實力才有得分', '有实力才有得分', 'Earn $1,000,000 of CEO bonus.', 'CEO 獎金總共 $1,000,000。', 'CEO 獎金總共 $1,000,000。', 'CEO 奖金总共 $1,000,000。'],
    ['fee50m', 'fund', 50 * M, s => co(s).fees || 0, 1, 'Everybody’s favourite CEO', '全城最愛 CEO', '全城最愛的 CEO', '全城最爱的 CEO', 'Earn $50,000,000 of CEO bonus.', 'CEO 獎金總共 $50,000,000。', 'CEO 獎金總共 $50,000,000。', 'CEO 奖金总共 $50,000,000。'],
    ['held10m', 'fund', 10 * M, s => co(s).held || 0, 1, 'Trusted with millions', '人哋放心俾錢你', '別人放心把錢給你', '别人放心把钱给你', 'Manage $10,000,000 of other players.', '幫其他玩家管 $10,000,000。', '幫其他玩家管理 $10,000,000。', '帮其他玩家管理 $10,000,000。'],
    ['held500m', 'fund', 500 * M, s => co(s).held || 0, 1, 'The city’s piggy bank', '全城嘅豬仔錢罌', '全城的小豬撲滿', '全城的小猪存钱罐', 'Manage $500,000,000 of other players.', '幫其他玩家管 $500,000,000。', '幫其他玩家管理 $500,000,000。', '帮其他玩家管理 $500,000,000。'],
    ['v100m', 'fund', 100 * M, s => co(s).v || 0, 1, 'Big company, small office', '大公司，細寫字樓', '大公司，小辦公室', '大公司，小办公室', 'Own a company worth $100,000,000.', '公司市值去到 $100,000,000。', '公司市值達到 $100,000,000。', '公司市值达到 $100,000,000。'],

    ['estate', 'home', 1, s => +!!s.did.estate, 0, 'One for every mood', '每種心情一間屋', '每種心情一間房', '每种心情一套房', 'Own every home.', '擁有全部屋。', '擁有所有房子。', '拥有所有房子。'],
    ['rides3', 'home', 3, s => s.rides.own.length, 0, 'Which keys today?', '今日揸邊架？', '今天開哪一輛？', '今天开哪一辆？', 'Own 3 vehicles.', '擁有 3 架車。', '擁有 3 輛車。', '拥有 3 辆车。'],
    ['gold', 'home', 1, s => +s.rides.own.includes('hyper'), 0, 'Subtle', '低調', '低調', '低调', 'Buy the gold hypercar.', '買黃金超跑。', '買黃金超跑。', '买黄金超跑。'],
    ['wear5', 'home', 5, s => s.wear.own.filter(x => x !== 'hoodie').length, 0, 'New look', '換個形象', '換個造型', '换个造型', 'Buy 5 things to wear.', '買 5 件衫或者配件。', '買 5 件衣服或配件。', '买 5 件衣服或配件。'],
    ['wear20', 'home', 20, s => s.wear.own.filter(x => x !== 'hoodie').length, 0, 'Need a bigger wardrobe', '衣櫃唔夠大', '衣櫃不夠大', '衣柜不够大', 'Buy 20 things to wear.', '買 20 件衫或者配件。', '買 20 件衣服或配件。', '买 20 件衣服或配件。'],
    ['wear50', 'home', 50, s => s.wear.own.filter(x => x !== 'hoodie').length, 0, 'Fashion week, every week', '日日時裝週', '天天時裝週', '天天时装周', 'Buy 50 things to wear.', '買 50 件衫或者配件。', '買 50 件衣服或配件。', '买 50 件衣服或配件。'],
    ['portal', 'home', 1, s => +!!s.gear.portal, 0, 'Walking is for other people', '行路係人哋嘅事', '走路是別人的事', '走路是别人的事', 'Buy the portal.', '買傳送門。', '買傳送門。', '买传送门。'],
    ['ten5', 'home', 5, s => Math.max(0, ...['walkup', 'sea'].map(k => s.ten && s.ten[k] ? s.ten[k].n : 0)), 0, 'Best landlord in town', '全城最好業主', '全城最好的房東', '全城最好的房东', 'Earn 5 ability points from one tenant.', '由同一個租客攞到 5 點能力點。', '從同一位房客拿到 5 點能力點。', '从同一位租客拿到 5 点能力点。'],
    ['lab10', 'home', 10, s => s.lab.length, 0, 'Museum of failure', '失敗博物館', '失敗博物館', '失败博物馆', 'Collect 10 failed experiments.', '儲齊 10 件失敗品。', '收集 10 件失敗品。', '收集 10 件失败品。'],

    ['brd10', 'life', 10, s => s.brd, 0, 'Smells like toast', '成身多士味', '全身吐司味', '全身吐司味', 'Work 10 shifts at the cafe.', '喺茶餐廳返 10 更。', '在茶餐廳上 10 次班。', '在茶餐厅上 10 次班。'],
    ['brd50', 'life', 50, s => s.brd, 0, 'Milk tea in your veins', '血管流住奶茶', '血管裡流著奶茶', '血管里流着奶茶', 'Work 50 shifts at the cafe.', '喺茶餐廳返 50 更。', '在茶餐廳上 50 次班。', '在茶餐厅上 50 次班。'],
    ['pals5', 'life', 5, s => s.pals.length, 0, 'Full phone book', '電話簿爆滿', '電話簿滿了', '电话簿满了', 'Know 5 people from the cafe.', '識到 5 個茶餐廳嘅人。', '認識 5 位茶餐廳的人。', '认识 5 位茶餐厅的人。'],
    ['order50', 'life', 50, s => s.tally.order || 0, 0, 'Kitchen? What kitchen?', '廚房？咩廚房？', '廚房？什麼廚房？', '厨房？什么厨房？', 'Order delivery 50 times.', '叫 50 次外賣。', '叫 50 次外送。', '叫 50 次外卖。'],
    ['sk10', 'life', 10, s => Math.max(...kinds(s)), 0, 'Talented', '有天份', '有天分', '有天分', 'Bring one ability to level 10.', '一個能力去到 10 級。', '一項能力到 10 級。', '一项能力到 10 级。'],
    ['sk25', 'life', 25, s => Math.max(...kinds(s)), 0, 'Better than the textbook', '勁過本書', '比課本還強', '比课本还强', 'Bring one ability to level 25.', '一個能力去到 25 級。', '一項能力到 25 級。', '一项能力到 25 级。'],
    ['sk50', 'life', 50, s => Math.max(...kinds(s)), 0, 'Living legend', '活傳奇', '活傳奇', '活传奇', 'Bring one ability to level 50.', '一個能力去到 50 級。', '一項能力到 50 級。', '一项能力到 50 级。'],
    ['all20', 'life', 20, s => Math.min(...kinds(s)), 0, 'No weak side', '冇弱點', '沒有弱點', '没有弱点', 'Bring all three abilities to level 20.', '三個能力都去到 20 級。', '三項能力都到 20 級。', '三项能力都到 20 级。'],
    ['done15', 'life', 15, s => s.done.length, 0, 'To-do list, done', '樣樣做完', '樣樣完成', '样样完成', 'Finish 15 missions.', '完成 15 個任務。', '完成 15 個任務。', '完成 15 个任务。'],
    ['done28', 'life', 28, s => s.done.length, 0, 'Nothing left to do', '冇嘢好做', '沒事可做了', '没事可做了', 'Finish 28 missions.', '完成 28 個任務。', '完成 28 個任務。', '完成 28 个任务。'],

    ['called', 'hide', 0, null, 0, 'The bank wants a word', '銀行搵你', '銀行找你', '银行找你', 'The bank sold your borrowed shares.', '銀行強制賣咗你啲孖展貨。', '銀行強制賣掉你的融資股票。', '银行强制卖掉你的融资股票。'],
    ['opt0', 'hide', 0, null, 0, 'Expensive piece of paper', '張紙好貴', '好貴的一張紙', '好贵的一张纸', 'Your option ended worth nothing.', '期權到期，一蚊都冇。', '選擇權到期，一毛都沒有。', '期权到期，一毛都没有。'],
    ['wreck', 'hide', 0, null, 0, 'Do not look down', '唔好望落去', '不要往下看', '不要往下看', 'Your fund lost 30% in one session.', '一次開市，基金蝕咗 30%。', '一次開盤，基金虧了 30%。', '一次开盘，基金亏了 30%。'],
    ['idle', 'hide', 0, null, 0, 'The CEO fell asleep', 'CEO 瞓著咗', 'CEO 睡著了', 'CEO 睡着了', 'You ran a whole session and never bought anything.', '成個時段乜都冇買過。', '整個時段什麼都沒買。', '整个时段什么都没买。'],
    ['px20', 'hide', 1, (s, h) => +(times(s) > 0 && px(s, h) > 0 && px(s, h) < 20), 0, 'Penny stock', '仙股老細', '雞蛋水餃股老闆', '仙股老板', 'Your share price fell under $20.', '自己股價跌穿 $20。', '自己的股價跌破 $20。', '自己的股价跌破 $20。'],
    ['richbun', 'hide', 0, null, 0, 'Just for the feeling', '返工為興趣', '上班為興趣', '上班为兴趣', 'Worth over $100,000,000, and you worked at the cafe.', '身家過 $100,000,000，仲喺茶餐廳返工。', '身家超過 $100,000,000，還在茶餐廳上班。', '身家超过 $100,000,000，还在茶餐厅上班。'],
    ['poorrich', 'hide', 1, (s, h) => +(s.cash < 1e5 && h.worth(s) >= 100 * M), 0, 'Rich, but cannot pay for lunch', '有身家，冇飯錢', '有身家，沒飯錢', '有身家，没饭钱', 'Worth over $100,000,000 with less than $1,000 in cash.', '身家過 $100,000,000，現金唔夠 $1,000。', '身家超過 $100,000,000，現金不到 $1,000。', '身家超过 $100,000,000，现金不到 $1,000。'],
    ['lotall', 'hide', 0, null, 0, 'That is not how luck works', '運氣唔係咁玩', '運氣不是這樣玩的', '运气不是这样玩的', 'You bought all 1,000 tickets one player may have.', '買晒一個人最多嘅 1,000 張彩票。', '買滿一個人最多的 1,000 張彩票。', '买满一个人最多的 1,000 张彩票。'],
    ['owl', 'hide', 0, null, 0, 'The market is asleep. You are not', '個市都瞓咗喇', '股市都睡了', '股市都睡了', 'You played between 4 and 5 in the morning.', '你喺凌晨 4 點到 5 點仲玩緊。', '你在凌晨 4 點到 5 點還在玩。', '你在凌晨 4 点到 5 点还在玩。'],
    ['row', 'hide', 1, s => +/^1?2345678?9?$/.test(String(Math.floor(s.cash / 100))), 0, 'One, two, three', '一二三四五', '一二三四五', '一二三四五', 'Your cash was a row like 12345.', '你啲現金係 12345 咁樣順住排。', '你的現金像 12345 一樣照順序排。', '你的现金像 12345 一样按顺序排。']
  ].map(([id, g, goal, far, money, name, y, t, c, text, y2, t2, c2]) => ({ id, g, goal, far, money: !!money, name, text, hidden: g === 'hide', words: { yue: [y, y2], tw: [t, t2], cn: [c, c2] } }));
  // The first 31, by group. The rest of them is hidden
  const OLD = { free: 'money', million: 'money', hundred: 'money', billion: 'money', home: 'home', peak: 'home', lets: 'home', badge: 'life', head: 'life', first: 'life', perfect: 'life', five: 'stock', boss: 'life', gossip: 'life', wheels: 'home', garage: 'home' };
  const FAR = { million: [M, (s, h) => h.worth(s), true], hundred: [100 * M, (s, h) => h.worth(s), true], billion: [1000 * M, (s, h) => h.worth(s), true], lets: [2, s => s.lets.length], garage: [7, s => s.rides.own.length] };
  return { list, OLD, FAR };
})();
if (typeof module !== 'undefined') module.exports = SG_CUPS;
