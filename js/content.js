/* All words and numbers that are "content", not rules.
   {60} in a text is a dollar amount. It grows slowly with the day (see scaleCash in engine.js).

   Event outcome effects:
     w      weight (chance) of this outcome
     cash   dollars, scaled the same way as {n}
     debt   dollars added to / taken off the debt
     lock   no trading today
     blind  Market Instinct is off today
     odds   Market Instinct is perfect today
     peek   the System hints how loud the current THR post will be
     tip    { TICKER: real chance to rise tomorrow }
     rent   changes the next rent, 0.75 = 25% off
     later  { days, cash, text } money that arrives later
   Choice fields: need = cash it takes (short of it, the player may borrow it), noBorrow = no borrowing here, tongue = Silver Tongue level needed. */

const SG_CONTENT = {
  stocks: {
    BRD: { name: 'Breadwin Bakeries', kind: 'Steady', start: 2000 },
    ZAP: { name: 'Zapp Scooters', kind: 'Volatile', start: 1200 },
    GLM: { name: 'Glimmer Labs', kind: 'News-driven', start: 3000 },
    THR: { name: 'THR', kind: 'Follows one post', start: 0 }
  },

  /* How often each source is right. Players are meant to learn this by feel. */
  sources: [
    { name: 'The Ledger', right: 0.82, w: 4 },
    { name: 'QuikWire', right: 0.68, w: 4 },
    { name: 'Guy on a forum', right: 0.5, w: 2 }
  ],

  news: [
    { t: 'GLM', up: true, text: 'Glimmer Labs says its new lamp "mostly works".' },
    { t: 'GLM', up: true, text: 'Hospital orders 4,000 Glimmer sensors.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs wins a patent. Nobody can explain it.' },
    { t: 'GLM', up: true, text: 'Big fund seen having lunch with Glimmer Labs. Dessert included.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs passes its safety test on the first try.' },
    { t: 'GLM', up: true, text: 'Government picks Glimmer Labs to light 200 schools.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs cuts costs by turning off its own lights.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs delays launch. Blames "the moon".' },
    { t: 'GLM', up: false, text: 'Glimmer Labs lead scientist quits to open a surf shop.' },
    { t: 'GLM', up: false, text: 'Customers report Glimmer lamps humming at night.' },
    { t: 'GLM', up: false, text: 'Regulator asks Glimmer Labs for "a quick word".' },
    { t: 'GLM', up: false, text: 'Glimmer Labs recalls a lamp that blinks by itself.' },
    { t: 'GLM', up: false, text: 'Rival copies Glimmer Labs. The copy is better.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs earnings call ends in long silence.' },
    { t: 'ZAP', up: true, text: 'Bus strike announced. Zapp Scooters sells out by noon.' },
    { t: 'ZAP', up: true, text: 'Zapp Scooters lands in three new cities overnight.' },
    { t: 'ZAP', up: true, text: 'Celebrity falls off a Zapp scooter, calls it "iconic".' },
    { t: 'ZAP', up: false, text: 'City council votes to put Zapp scooters in the river.' },
    { t: 'ZAP', up: false, text: 'Zapp battery "gets warm", says man holding ice.' },
    { t: 'ZAP', up: false, text: 'Heavy rain all week. Zapp riders walk.' },
    { t: 'BRD', up: true, text: 'Breadwin invents a longer baguette. Crowds gather.' },
    { t: 'BRD', up: true, text: 'Flour prices drop. Breadwin does a small dance.' },
    { t: 'BRD', up: false, text: 'Breadwin oven breaks. Toast is briefly unavailable.' },
    { t: 'BRD', up: false, text: 'New diet bans bread again.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs lamp survives a drop from a roof. So does the roof.' },
    { t: 'GLM', up: true, text: 'Three hospitals ask for more Glimmer sensors.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs hires 200 people and one very good cook.' },
    { t: 'GLM', up: true, text: 'Airport will light its runway with Glimmer lamps.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs pays back its loan a year early.' },
    { t: 'GLM', up: true, text: 'Judge throws out the case against Glimmer Labs.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs battery now lasts a week. Testers fell asleep first.' },
    { t: 'GLM', up: true, text: 'Phone maker wants Glimmer Labs screens.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs sells out its first order in nine minutes.' },
    { t: 'GLM', up: true, text: 'A big investor doubles its share of Glimmer Labs.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs finds a cheaper way to make everything.' },
    { t: 'GLM', up: true, text: 'Hotel group orders Glimmer lamps for every room.' },
    { t: 'GLM', up: true, text: 'Glimmer Labs boss smiles in public. Experts take notes.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs factory stops. Someone unplugged it.' },
    { t: 'GLM', up: false, text: 'A big customer leaves Glimmer Labs by text message.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs asks its staff to bring their own chairs.' },
    { t: 'GLM', up: false, text: 'Glimmer lamps fail in cold weather. It is winter.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs loses the airport contract.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs needs more cash. Again.' },
    { t: 'GLM', up: false, text: 'Report: half of Glimmer Labs patents are drawings of cats.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs finance chief takes a very long holiday.' },
    { t: 'GLM', up: false, text: 'Hospital sends back 900 Glimmer sensors.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs warns that profit will be "modest, or not".' },
    { t: 'GLM', up: false, text: 'Glimmer Labs app leaks every password. Most were "lamp".' },
    { t: 'GLM', up: false, text: 'New law makes Glimmer Labs test everything twice.' },
    { t: 'GLM', up: false, text: 'Glimmer Labs moves to a smaller office. Much smaller.' },
    { t: 'ZAP', up: true, text: 'Petrol price jumps. People look at Zapp scooters again.' },
    { t: 'ZAP', up: true, text: 'Zapp Scooters gets its own lane in the city centre.' },
    { t: 'ZAP', up: true, text: 'Post office will deliver by Zapp scooter.' },
    { t: 'ZAP', up: true, text: 'Zapp makes a scooter for grandmothers. They are fast.' },
    { t: 'ZAP', up: true, text: 'University gives every student a Zapp pass.' },
    { t: 'ZAP', up: true, text: 'Zapp fixes its brakes. Riders notice at once.' },
    { t: 'ZAP', up: false, text: 'Zapp scooters start going backwards after an update.' },
    { t: 'ZAP', up: false, text: 'Hospital opens a special room for Zapp riders.' },
    { t: 'ZAP', up: false, text: 'A rival rents scooters for free this month.' },
    { t: 'ZAP', up: false, text: 'Zapp cannot find 3,000 of its scooters.' },
    { t: 'ZAP', up: false, text: 'Shopping centres ban Zapp scooters.' },
    { t: 'ZAP', up: false, text: 'Zapp raises its prices. Riders discover walking.' },
    { t: 'BRD', up: true, text: 'Breadwin opens a shop inside a train station. The queue misses its train.' },
    { t: 'BRD', up: true, text: 'Schools choose Breadwin for lunch.' },
    { t: 'BRD', up: true, text: 'Breadwin egg tart wins a prize. The judge cried.' },
    { t: 'BRD', up: true, text: 'Breadwin pays its owners a little more this year.' },
    { t: 'BRD', up: false, text: 'Butter prices rise. Breadwin spreads it thinner.' },
    { t: 'BRD', up: false, text: 'Breadwin puts raisins in everything. Customers leave.' },
    { t: 'BRD', up: false, text: 'Bakers at Breadwin want a later morning.' },
    { t: 'BRD', up: false, text: 'A mouse is seen reviewing Breadwin.' }
  ],

  events: [
    { id: 'noodle', text: 'One instant noodle left. Your roommate has zero.', choices: [
      { label: 'Share it', out: [
        { w: 6, text: 'Roommate, mouth full: "My cousin works at Zapp. Big week coming."', tip: { ZAP: 0.78 } },
        { w: 4, text: 'Roommate takes the egg. The friendship survives. Barely.' }] },
      { label: 'Sell it for ${15}', out: [{ w: 1, text: 'Profit. Your soul is down 3%.', cash: 15 }] }] },

    { id: 'cafe', text: 'The campus cafe needs cover. Right now.', choices: [
      { label: 'Work: +${65}, no trading today', out: [{ w: 1, text: 'You smell like oat milk. You are richer.', cash: 65, lock: true }] },
      { label: 'Stay on the market', out: [{ w: 1, text: 'Your charts need you.' }] },
      { label: 'Ask for phone breaks: +${50}', tongue: 2, out: [{ w: 1, text: 'You trade between lattes. Nobody notices.', cash: 50 }] }] },

    { id: 'tutor', text: 'A rich first-year wants help with compound interest.', choices: [
      { label: 'Teach properly: +${60}, no trading today', out: [{ w: 1, text: 'They get it. You finally get it too.', cash: 60, lock: true }] },
      { label: 'Speed-run it', out: [
        { w: 6, text: '"It is like a snowball." They pay.', cash: 35 },
        { w: 4, text: '"It is like a snowball." They want a refund.', cash: -15 }] }] },

    { id: 'phone', text: 'Your phone screen cracks. Half the ticker is a black line.', choices: [
      { label: 'Fix it: -${45}', need: 45, out: [{ w: 1, text: 'Good as new. Better than your bank balance.', cash: -45 }] },
      { label: 'Live with it: no trading today', out: [{ w: 1, text: 'You spend the day squinting at nothing.', lock: true }] }] },

    { id: 'leak', text: 'Your ceiling leaks. The landlord calls it "a water feature".', choices: [
      { label: 'Fix it yourself: -${20}, next rent -25%', need: 20, out: [{ w: 1, text: 'Tape. So much tape. The landlord is moved.', cash: -20, rent: 0.75 }] },
      { label: 'Complain loudly', out: [
        { w: 5, text: 'It works. Next rent is 20% lower.', rent: 0.8 },
        { w: 5, text: 'He adds an "attitude fee".', rent: 1.15 }] },
      { label: 'Quote a law that may not exist', tongue: 3, out: [{ w: 1, text: '"Section 9, paragraph... wet." Next rent is halved.', rent: 0.5 }] }] },

    { id: 'loan', text: 'An old friend needs ${60}. Promises ${105} in five days.', choices: [
      { label: 'Lend it: -${60}', need: 60, out: [
        { w: 7, text: 'They hug you. That was the contract.', cash: -60, later: { days: 5, cash: 105, text: 'Your friend paid you back. With interest. Rare.' } },
        { w: 3, text: 'They hug you. That was the contract.', cash: -60, later: { days: 5, cash: 0, text: 'Your friend sent a thumbs-up instead of money.' } }] },
      { label: 'Say no', out: [{ w: 1, text: '"No worries!" There are worries.' }] },
      { label: 'Ask for their console as collateral', tongue: 2, need: 60, out: [{ w: 1, text: 'You now have leverage and a racing game.', cash: -60, later: { days: 5, cash: 105, text: 'Your friend paid up. You return the console, slightly sad.' } }] }] },

    { id: 'guru', text: 'A man in a very shiny jacket sells "guaranteed" signals for ${35}.', choices: [
      { label: 'Buy: -${35}', need: 35, out: [
        { w: 6, text: 'It is real. Today your odds are perfect.', cash: -35, odds: true },
        { w: 4, text: 'It is a photo of a candle. The wax kind.', cash: -35 }] },
      { label: 'Walk away', out: [{ w: 1, text: 'The jacket squeaks as he turns to someone else.' }] },
      { label: 'Ask for a free trial', tongue: 1, out: [
        { w: 5, text: 'He respects the move. Today your odds are perfect.', odds: true },
        { w: 5, text: '"Nice try." It was.' }] }] },

    { id: 'wallet', text: 'You find a wallet. ${80} inside, and a photo of a very old dog.', choices: [
      { label: 'Return it', out: [
        { w: 6, text: 'The owner cries and tips you. The dog is fine.', cash: 35 },
        { w: 4, text: 'You get a handshake. A long one.' }] },
      { label: 'Keep it: +${80}', out: [
        { w: 6, text: 'Nobody saw. Except the dog.', cash: 80 },
        { w: 4, text: 'There was a camera. You give it back, plus a fine.', cash: -60 }] }] },

    { id: 'grandma', text: 'Grandma sends ${40} and a note: "Buy bread. The company, dear."', auto: { cash: 40, tip: { BRD: 0.85 } } },

    { id: 'cat', text: 'A cat walks across your keyboard. An order window opens.', choices: [
      { label: 'Let the cat cook', out: [
        { w: 5, text: 'The cat made money. It wants fish and a title.', cash: 50 },
        { w: 5, text: 'The cat lost money. It shows no regret.', cash: -35 }] },
      { label: 'Remove the cat', out: [{ w: 1, text: 'It stares at you like an investor.' }] }] },

    { id: 'exam', text: 'Finance exam today. You studied the other finance.', choices: [
      { label: 'Sit it: no trading today', out: [
        { w: 6, text: 'You pass. The department gives you a small prize. You frame nothing.', cash: 95, lock: true },
        { w: 4, text: 'Question one was your name. It went downhill.', lock: true }] },
      { label: 'Skip it: -${25} resit fee', out: [{ w: 1, text: 'Future you is furious.', cash: -25 }] }] },

    { id: 'vending', text: 'The vending machine drops two snacks. You sell one. You are a wholesaler now. +${10}', auto: { cash: 10 } },

    { id: 'group', text: 'Group project. You are the group.', choices: [
      { label: 'Do it all: +${55}, no trading today', out: [{ w: 1, text: 'They pay you in cash and in guilt.', cash: 55, lock: true }] },
      { label: 'Do nothing too', out: [
        { w: 5, text: 'The professor forgot about it. Legend.' },
        { w: 5, text: 'You buy a finished one online.', cash: -35 }] }] },

    { id: 'coin', text: 'SYSTEM: Character test. I flip a coin. You may bet.', choices: [
      { label: 'Bet: win ${75} or lose ${40}', need: 40, out: [
        { w: 5, text: 'SYSTEM: Heads. You called it. Lucky.', cash: 75 },
        { w: 5, text: 'SYSTEM: Tails. There was no coin.', cash: -40 }] },
      { label: 'Refuse: +${10}', out: [{ w: 1, text: 'SYSTEM: Boring. Correct. Boring.', cash: 10 }] }] },

    { id: 'gym', text: 'The gym has been charging you since March. You have been once.', choices: [
      { label: 'Pay the exit fee: -${30}', need: 30, out: [{ w: 1, text: 'Freedom. Your muscles feel nothing.', cash: -30 }] },
      { label: 'Argue all day: no trading', out: [{ w: 1, text: 'You win. It was the best workout yet.', lock: true }] },
      { label: 'Make them apologise: +${30}', tongue: 2, out: [{ w: 1, text: 'They refund you and call you "sir or ma\'am or champion".', cash: 30 }] }] },

    { id: 'protest', text: 'Protest outside Glimmer Labs. One sign says "IT BLINKED BACK".', choices: [
      { label: 'Buy a protester coffee: -${15}', need: 15, out: [
        { w: 5, text: '"A recall is coming. Tomorrow." Sounds bad for GLM.', cash: -15, tip: { GLM: 0.18 } },
        { w: 5, text: '"Honestly? The lamps are great." Sounds good for GLM.', cash: -15, tip: { GLM: 0.82 } }] },
      { label: 'Walk past', out: [{ w: 1, text: 'The lamp in the window blinks at you.' }] }] },

    { id: 'testride', text: 'Zapp offers ${35} to test a scooter. Helmet "sold separately".', choices: [
      { label: 'Ride it', out: [
        { w: 6, text: 'Smooth. Fast. You get it now. ZAP looks strong.', cash: 35, tip: { ZAP: 0.78 } },
        { w: 4, text: 'The brakes are a suggestion. ZAP looks weak.', cash: -40, tip: { ZAP: 0.22 } }] },
      { label: 'Decline', out: [{ w: 1, text: 'You keep all your teeth.' }] }] },

    { id: 'queue', text: 'The queue outside Breadwin goes around the block. Someone brought a tent.', auto: { tip: { BRD: 0.88 } } },

    { id: 'couch', text: 'A stranger offers ${70} to sleep on your couch.', choices: [
      { label: 'Deal: +${70}', out: [
        { w: 6, text: 'They fold the blanket. Suspiciously perfect guest.', cash: 70 },
        { w: 4, text: 'They snore like a truck. The landlord heard. Next rent +30%.', cash: 70, rent: 1.3 }] },
      { label: 'No strangers', out: [{ w: 1, text: 'The couch remains yours and lumpy.' }] }] },

    { id: 'jeans', text: 'You find ${20} in old jeans. SYSTEM: Dividend received.', auto: { cash: 20 } },

    { id: 'parcel', text: 'Text message: "Your parcel is held. Pay ${10}."', choices: [
      { label: 'Pay ${10}', need: 10, out: [
        { w: 3, text: 'It was real. Your aunt sent cash in a sock.', cash: 50 },
        { w: 7, text: 'There was no parcel. There was never a parcel.', cash: -10 }] },
      { label: 'Delete it', out: [{ w: 1, text: 'You will wonder about this forever.' }] },
      { label: 'Scam the scammer', tongue: 1, out: [
        { w: 6, text: 'You sold them a course on ethics.', cash: 40 },
        { w: 4, text: 'You are now friends. It is confusing.' }] }] },

    { id: 'collector', text: 'A calm voice on the phone asks about your debt.', choices: [
      { label: 'Pay ${80} now, they cut ${130}', need: 80, noBorrow: true, out: [{ w: 1, text: '"A pleasure." It sounds like a threat.', cash: -80, debt: -130 }] },
      { label: 'Hang up', out: [
        { w: 5, text: 'Silence. Lovely, expensive silence.' },
        { w: 5, text: 'They add a "rudeness fee" to the debt.', debt: 50 }] },
      { label: 'Negotiate: debt -${200}', tongue: 3, out: [{ w: 1, text: 'By the end, the voice is telling you its own problems.', debt: -200 }] }] },

    { id: 'update', text: 'SYSTEM: Update 2.0 is ready. Install into your brain?', choices: [
      { label: 'Install', out: [
        { w: 6, text: 'You can taste numbers. Perfect odds today.', odds: true },
        { w: 4, text: 'Installing... 99%... No trading today.', lock: true }] },
      { label: 'Remind me later', out: [{ w: 1, text: 'SYSTEM: That is what the last one said.' }] }] },

    { id: 'busstop', text: 'An old man at the bus stop is reading tomorrow\'s newspaper.', choices: [
      { label: 'Peek over his shoulder', out: [
        { w: 3, text: 'You catch one word: "ZAP SOARS".', tip: { ZAP: 0.9 } },
        { w: 3, text: 'You catch one word: "ZAP SINKS".', tip: { ZAP: 0.1 } },
        { w: 4, text: 'He folds it. "Not yet."' }] },
      { label: 'Offer ${25} for a page', need: 25, out: [
        { w: 5, text: 'Business page: "Glimmer Labs shines."', cash: -25, tip: { GLM: 0.9 } },
        { w: 5, text: 'Business page: "Glimmer Labs goes dark."', cash: -25, tip: { GLM: 0.1 } }] }] },

    { id: 'library', text: 'The library says your book is 11 years late. You are 20.', choices: [
      { label: 'Pay ${20}', need: 20, out: [{ w: 1, text: 'They stamp something. It feels final.', cash: -20 }] },
      { label: 'Return it at midnight', out: [
        { w: 6, text: 'In. Out. Ghost.' },
        { w: 4, text: 'The night librarian never sleeps.', cash: -45 }] }] },

    { id: 'follow', text: 'The THR account follows you back. For four seconds. You saw a draft.', auto: { peek: true } },

    { id: 'reply', text: 'Someone in the THR replies claims to know the numbers. They want ${20}.', choices: [
      { label: 'Pay ${20}', need: 20, out: [
        { w: 7, text: 'They send a chart. It checks out.', cash: -20, peek: true },
        { w: 3, text: 'They send a selfie. It does not check out.', cash: -20 }] },
      { label: 'Trust your gut', out: [{ w: 1, text: 'Your gut says "sandwich".' }] }] },

    { id: 'party', text: 'Party upstairs. The bass is now structural.', choices: [
      { label: 'Join in: -${20}', need: 20, out: [
        { w: 4, text: 'You meet a Glimmer intern who cannot stop smiling.', cash: -20, tip: { GLM: 0.82 } },
        { w: 4, text: 'You meet a Glimmer intern crying into the dip.', cash: -20, tip: { GLM: 0.18 } },
        { w: 2, text: 'You meet a wall. You talk for an hour.', cash: -20 }] },
      { label: 'Try to sleep', out: [{ w: 1, text: 'You dream in four-four time.' }] },
      { label: 'Write a formal complaint', tongue: 1, out: [{ w: 1, text: 'Beautiful letter. Next rent is 15% lower.', rent: 0.85 }] }] },

    { id: 'power', text: 'Power cut. The whole block goes dark.', choices: [
      { label: 'Trade on mobile data: -${15}', need: 15, out: [{ w: 1, text: 'One bar of signal. One bar of hope.', cash: -15 }] },
      { label: 'Enjoy it: no trading today', out: [{ w: 1, text: 'You meet your neighbours. They have candles and opinions.', lock: true }] }] },

    { id: 'host', text: 'A neighbour in the lift watches the same stocks. Their phone will not stop buzzing.', choices: [
      { label: 'Swap tips', out: [
        { w: 6, text: 'Fair trade. Perfect odds today.', odds: true },
        { w: 4, text: 'Their tip was a week old. You paid for the coffee.', cash: -35 }] },
      { label: 'Nod and leave', out: [{ w: 1, text: 'They nod back. You will meet again.' }] }] },

    { id: 'why', from: 12, text: 'SYSTEM: Do you want to know why I chose you?', choices: [
      { label: 'Yes', out: [{ w: 1, text: 'SYSTEM: You were the only one awake. Here, perfect odds. Do not cry.', odds: true }] },
      { label: 'No: +${45}', out: [{ w: 1, text: 'SYSTEM: Healthy. Have some money.', cash: 45 }] }] },

    { id: 'lasthost', from: 20, text: 'An old classmate paid off their debt too. Then they wanted more.', choices: [
      { label: 'Ask what happened', out: [{ w: 1, text: 'They post every day now. Look closely.', peek: true }] },
      { label: 'Do not ask: +${40}', out: [{ w: 1, text: 'Good manners. They pay back an old lunch.', cash: 40 }] }] },

    { id: 'tooth', text: 'Your tooth hurts. It has chosen today.', choices: [
      { label: 'Dentist: -${45}', need: 45, out: [{ w: 1, text: 'Fixed. The dentist asks for stock tips.', cash: -45 }] },
      { label: 'Chew on the left', out: [
        { w: 5, text: 'It stops. You learn nothing.' },
        { w: 5, text: 'It does not stop. Emergency dentist.', cash: -85 }] }] },

    { id: 'grant', text: 'Hardship grant. 14 pages. Page 9 asks for your blood type.', choices: [
      { label: 'Fill it in: no trading today', out: [
        { w: 7, text: 'Approved. You are officially in hardship.', cash: 110, lock: true },
        { w: 3, text: 'Rejected. Your pen was blue.', lock: true }] },
      { label: 'Close the tab', out: [{ w: 1, text: 'The market will provide. Probably.' }] }] },

    { id: 'suit', rich: 4, to: 80, text: 'The bank holds a dinner. Your only jacket has a noodle stain.', choices: [
      { label: 'Buy a real suit: -${30}', need: 30, out: [{ w: 6, text: 'Somebody from Research sits next to you and talks too much. Perfect odds today.', cash: -30, odds: true }, { w: 4, text: 'You look great. Nobody notices.', cash: -30 }] },
      { label: 'Wear the stain', out: [{ w: 1, text: 'Someone asks who your designer is.' }] }] },

    { id: 'tax', rich: 4, text: 'A letter from the tax office. Somebody made a mistake, and they think it is you.', choices: [
      { label: 'Just pay: -${60}', need: 60, out: [{ w: 1, text: 'Paid. They thank you with another letter.', cash: -60 }] },
      { label: 'Hire an accountant (may cost ${90})', need: 90, out: [{ w: 6, text: 'It was their mistake. You get money back.', cash: 40 }, { w: 4, text: 'It was you. Now you pay the tax and the accountant.', cash: -90 }] },
      { label: 'Go there yourself: no trading today', out: [{ w: 1, text: 'Ticket number 412. They lose your file. Problem solved.', lock: true }] }] },

    { id: 'teashop', rich: 4, to: 400, text: 'Your cousin opens a milk tea shop and wants a partner for ${100}.', choices: [
      { label: 'Join in: -${100}', need: 100, out: [{ w: 6, text: 'You are now in the pearl business. Results in five days.', cash: -100, later: { days: 5, cash: 170, text: 'The tea shop has a queue. Your share just came in.' } }, { w: 4, text: 'You are now in the pearl business. Results in five days.', cash: -100, later: { days: 5, cash: 40, text: 'The tea shop closed. You get back a little money and 900 straws.' } }] },
      { label: 'Offer to taste everything', out: [{ w: 1, text: 'Fourteen cups. You do not sleep.' }] }] },

    { id: 'gala', rich: 40, text: 'A charity dinner for homeless pigeons. One table costs ${80}.', choices: [
      { label: 'Take a table: -${80}', need: 80, out: [{ w: 7, text: 'You sit next to a fund manager who loves pigeons. Perfect odds today.', cash: -80, odds: true }, { w: 3, text: 'You win the raffle: a toaster.', cash: -80 }] },
      { label: 'Send your best wishes', out: [{ w: 1, text: 'A pigeon looks at you all morning.' }] }] },

    { id: 'painting', rich: 40, text: 'An auction house offers you a painting. It is one red dot. ${200}.', choices: [
      { label: 'Buy the dot: -${200}', need: 200, out: [{ w: 5, text: 'You own a dot. A museum will call in a week, or not.', cash: -200, later: { days: 7, cash: 340, text: 'A museum bought your red dot. They cried in front of it.' } }, { w: 5, text: 'You own a dot. A museum will call in a week, or not.', cash: -200, later: { days: 7, cash: 100, text: 'The red dot was a "sold" sticker. You sell the frame.' } }] },
      { label: 'Draw your own dot', out: [{ w: 1, text: 'Yours is rounder.' }] }] },

    { id: 'startup', rich: 40, text: 'Two students need ${120} for an app that reminds plants to drink water.', choices: [
      { label: 'Invest: -${120}', need: 120, out: [{ w: 3, text: 'They hug you. Wait a week.', cash: -120, later: { days: 7, cash: 560, text: 'Glimmer Labs bought the plant app. Nobody knows why. You get your part.' } }, { w: 7, text: 'They hug you. Wait a week.', cash: -120, later: { days: 7, cash: 0, text: 'The plant app is dead. So are the plants.' } }] },
      { label: 'Send them to the bank', out: [{ w: 1, text: 'The bank sends them to you.' }] }] },

    { id: 'slip', rich: 40, text: 'A man says he slipped outside your building. His lawyer wants ${120}.', choices: [
      { label: 'Settle it: -${120}', need: 120, out: [{ w: 1, text: 'He walks away. Very well, for an injured man.', cash: -120 }] },
      { label: 'Go to court: no trading today, ${180} if you lose', need: 180, out: [{ w: 7, text: 'The video shows him practising the fall. Case closed.', lock: true }, { w: 3, text: 'The judge slipped on the same spot this morning.', cash: -180, lock: true }] },
      { label: 'Put out a yellow sign', out: [{ w: 1, text: 'He slips on the sign. His lawyer needs a week to think.' }] }] },

    { id: 'cover', rich: 40, text: 'A business magazine wants you on the cover.', choices: [
      { label: 'Do it: no trading today', out: [{ w: 6, text: 'Readers love you. A drink brand pays for your smile.', cash: 90, lock: true }, { w: 4, text: 'Great photo. Everyone looks at your slippers.', lock: true }] },
      { label: 'Stay private', out: [{ w: 1, text: 'They put the chairman on the cover. Again.' }] }] },

    { id: 'private', rich: 40, text: 'A private banker wants to look after ${200} for a week.', choices: [
      { label: 'Hand it over: -${200}', need: 200, out: [{ w: 5, text: 'He has a very good pen. See you in a week.', cash: -200, later: { days: 7, cash: 290, text: 'The private banker did well. He is as surprised as you.' } }, { w: 5, text: 'He has a very good pen. See you in a week.', cash: -200, later: { days: 7, cash: 140, text: 'The private banker is back with less money and a new watch.' } }] },
      { label: 'Ask what his fee is', out: [{ w: 1, text: 'He remembers another meeting.' }] }] },

    { id: 'island', rich: 300, text: 'Somebody sells a small island. It is bigger at low tide. ${250}.', choices: [
      { label: 'Buy it: -${250}', need: 250, out: [{ w: 5, text: 'You own land. Sometimes.', cash: -250, later: { days: 7, cash: 430, text: 'A film crew bought your island for a pirate film.' } }, { w: 5, text: 'You own land. Sometimes.', cash: -250, later: { days: 7, cash: 150, text: 'High tide. You sell the island to a man with a submarine.' } }] },
      { label: 'Buy the postcard', out: [{ w: 1, text: 'Same view. Dry feet.' }] }] },

    { id: 'club', rich: 300, text: 'The local football club is last and has no money. ${200} makes you the owner.', choices: [
      { label: 'Save the club: -${200}', need: 200, out: [{ w: 4, text: 'The fans sing your name. They get it wrong.', cash: -200, later: { days: 7, cash: 480, text: 'Your club won three in a row. A bigger owner paid you well for it.' } }, { w: 6, text: 'The fans sing your name. They get it wrong.', cash: -200, later: { days: 7, cash: 110, text: 'Your club lost 0:7. You sold it to the goalkeeper.' } }] },
      { label: 'Buy a scarf', out: [{ w: 1, text: 'It is warm. That is more than the team can say.' }] }] },

    { id: 'copy', rich: 40, text: 'A trading firm wants to copy everything you do today. They pay ${60}.', choices: [
      { label: 'Let them watch: +${60}', out: [{ w: 1, text: 'They copy you for a day. They also copy your lunch.', cash: 60 }] },
      { label: 'Sell them yesterday: +${110}', tongue: 3, out: [{ w: 1, text: '"Very consistent," they say.', cash: 110 }] },
      { label: 'Work alone', out: [{ w: 1, text: 'They write down that you said no.' }] }] },

    { id: 'ferry', rich: 40, text: 'A retired banker sits next to you on the ferry. "Ask me one thing."', choices: [
      { label: 'Ask about Zapp', out: [{ w: 1, text: '"They just hired a very good engineer." ZAP will probably rise.', tip: { ZAP: 0.78 } }] },
      { label: 'Ask about Glimmer Labs', out: [{ w: 1, text: '"I would not be in there today." GLM will probably fall.', tip: { GLM: 0.22 } }] },
      { label: 'Ask how to be happy', out: [{ w: 1, text: 'He thinks until the last stop.' }] }] },

    // These change your credit rating (credit = points). probe: only at the bank, when your rating is low.
    { id: 'surety', rich: 4, text: 'Your cousin needs a loan. The bank wants a second name on the paper. Yours.', choices: [
      { label: 'Sign it', out: [{ w: 5, text: 'The cousin pays every month. The bank likes you both.', credit: 6 }, { w: 5, text: 'The cousin moved. The bank did not. It calls you now.', credit: -12, cash: -60 }] },
      { label: 'Say no, and buy lunch: -${10}', need: 10, out: [{ w: 1, text: 'A good lunch. Still cousins.', cash: -10 }] }] },
    { id: 'mule', rich: 4, text: 'A stranger pays ${150} if some money may "pass through" your account. Just once.', choices: [
      { label: 'Let it pass: +${150}', out: [{ w: 3, text: 'It passed. So did your sleep.', cash: 150, credit: -8 }, { w: 7, text: 'The bank noticed at once. It writes this down in red.', cash: 150, credit: -20 }] },
      { label: 'Report it to the bank', out: [{ w: 1, text: 'The bank thanks you with a pen, and a better file.', credit: 6 }] }] },
    { id: 'oldcard', rich: 4, text: 'A letter about a credit card you forgot. You owe ${12}, and seven years of letters.', choices: [
      { label: 'Pay it now: -${20}', need: 20, out: [{ w: 1, text: 'Paid. The letters stop. You almost miss them.', cash: -20, credit: 5 }] },
      { label: 'Throw it away', out: [{ w: 7, text: 'The next letter is red.', credit: -9 }, { w: 3, text: 'Nothing happens. The dustman knows, though.' }] },
      { label: 'Say it is not yours', tongue: 2, out: [{ w: 1, text: 'They believe you, and say sorry for the seven years.', credit: 2 }] }] },
    { id: 'income', rich: 4, text: 'The bank updates your file. "What do you earn? Roughly."', choices: [
      { label: 'Tell the truth', out: [{ w: 1, text: 'They look surprised. Then they stamp it.', credit: 5 }] },
      { label: 'Make it a bit bigger', out: [{ w: 5, text: 'Nobody checks. You get a better file.', credit: 8 }, { w: 5, text: 'Somebody checks. The word on your file is "fraud?"', credit: -16 }] }] },
    { id: 'sofa', rich: 4, text: 'A shop sells a sofa for ${90}. "Take it today, pay in 48 small parts."', choices: [
      { label: 'Pay it all: -${90}', need: 90, out: [{ w: 1, text: 'You own a sofa. The shop has never seen this before.', cash: -90, credit: 5 }] },
      { label: 'Take the 48 parts', out: [{ w: 5, text: 'You forget part nine. The bank does not.', credit: -7 }, { w: 5, text: 'You pay all 48 on time.', cash: -100, credit: 3 }] },
      { label: 'Stay on the floor', out: [{ w: 1, text: 'The floor needs no loan.' }] }] },
    { id: 'probe', own: true, text: 'Two people from Compliance stand at the bank\'s door. "Your rating is low. Is this fraud?"', choices: [
      { label: 'Open all your books', out: [{ w: 7, text: 'Two days of questions, no work. Then they say sorry.', credit: 10, ban: 2 }, { w: 3, text: 'They find a noodle receipt you called "research". A fine.', cash: -80, credit: 3, ban: 1 }] },
      { label: 'Pay the fine: -${150}', need: 150, out: [{ w: 1, text: 'Paid. You go back to your desk. People look.', cash: -150, credit: 4 }] },
      { label: 'Go to court (may cost ${250})', need: 250, out: [{ w: 6, text: 'You win. The judge asks for stock tips.', credit: 14 }, { w: 4, text: 'You lose. Three days without work, and a bill.', cash: -250, credit: -5, ban: 3 }] },
      { label: 'Say you never saw them', out: [{ w: 4, text: 'It works. Nobody knows how.' }, { w: 6, text: 'They have a photo of you waving. Three days without work.', credit: -10, ban: 3 }] }] }
  ],
  /* "Failed experiment": Glimmer Labs sells what went wrong. Eight things are on the box with their real chances, the ninth is a question mark.
     p adds up to 100. odd = what can hide behind the question mark. */
  // Who the memory spray works on, and what happens then
  forget: {
    probe: 'They look at their own badges. "Compliance? What is that?" They go for lunch.', guru: 'He looks at his jacket. "Why is it so shiny?" He leaves, confused.', loan: 'Your friend forgets the question. You talk about the weather instead.',
    couch: 'They pick up their bag. "Is this not the airport?" Off they go.', slip: 'He forgets which leg hurts. The lawyer forgets who he is.', private: 'The banker shakes your hand, says "happy birthday" and leaves.', surety: 'Your cousin looks at the paper, folds a boat and goes home.',
    mule: 'The stranger looks at the envelope. "Is this mine?" You close the door.', teashop: 'Your cousin forgets the shop, drinks your tea and leaves.', startup: 'The students forget the app. The plants stay thirsty.', sofa: 'The seller sits down on the sofa and forgets that it is for sale.'
  },
  lab: [
    { id: 'zap', p: 16, name: 'Energy +40' }, { id: 'joy', p: 13, name: 'Spirit +40' }, { id: 'full', p: 13, name: 'Full stomach' }, { id: 'odds', p: 12, name: 'See the real odds today' },
    { id: 'odd', p: 12, name: '???' }, { id: 'back', p: 10, name: 'Three times your money back' }, { id: 'fit', p: 10, name: 'Fitness +3' }, { id: 'sick', p: 8, name: 'Sick: energy -40' }, { id: 'bill', p: 6, name: 'Pay again: you broke it' }
  ],
  odd: [
    { id: 'bug', name: 'Butterfly', text: 'You are a butterfly for a day. You cannot press Buy with wings.', lock: true },
    { id: 'ghost', name: 'Invisible', text: 'You are fully invisible. The market cannot see your orders either. No trading today.', lock: true },
    { id: 'tiny', name: 'Ten centimetres tall', text: 'You are ten centimetres tall. One grain of rice and you are full.' },
    { id: 'glow', name: 'You glow', text: 'You glow in the dark. Everybody smiles at you. Spirit is full.' },
    { id: 'twin', name: 'Two of you', text: 'There are two of you today. The other one did all your swimming and playing. All traits +2.' }
  ],

  /* TEST DATA. Fictional posts, simulated viewers.
     lv = how well this kind of post usually does: 1 = people scroll on, 5 = everybody has an opinion, 6 = a big page picks it up.
     Luck decides the rest, see T.thrBase and nextPost. Every post has a clue; clueLine = the line that hides it. */
  /* Your own company on the exchange. up: how much it grows on a normal day. wild: how much a day can differ. */
  firms: [
    { id: 'tea', name: 'Milk tea chain', up: 0.008, wild: 0.02, text: 'Slow and steady. People are always thirsty.' },
    { id: 'robot', name: 'Delivery robots', up: 0.012, wild: 0.045, text: 'They fall down the stairs a lot. Investors like stairs.' },
    { id: 'game', name: 'Phone game studio', up: 0.016, wild: 0.08, text: 'One hit and you are rich. Until then, nothing.' }
  ],
  /* What can happen to a listed company in one night. Only numbers here; the words are in ui.js (VNEWS). kind: only for that business, none: for all.
     hit: what the price does at once, in %. idle: what happens if you do not answer. Every pick: cost in % of the company, sell: % you sell at once (prem: % over the price), back: % you buy back,
     out: [chance in %, price in %, how much closer the watchdog looks]. */
  conews: [
    { id: 'roach', kind: 'tea', hit: -15, idle: -7, picks: [{ cost: 2, out: [[100, 10]] }, { out: [[50, 5], [50, -12]] }, { out: [[35, 16], [65, -10, 20]] }] },
    { id: 'star', kind: 'tea', hit: 12, idle: -3, picks: [{ cost: 3, out: [[60, 12], [40, -8]] }, { sell: 5, prem: 5, out: [[100, -3]] }, { out: [[100, -2]] }] },
    { id: 'stairs', kind: 'robot', hit: -14, idle: -7, picks: [{ cost: 3, out: [[100, 11]] }, { out: [[40, 14], [60, -10]] }, { out: [[55, 4], [45, -9]] }] },
    { id: 'order', kind: 'robot', hit: 11, idle: -4, picks: [{ cost: 4, out: [[65, 14], [35, -10]] }, { sell: 5, prem: 5, out: [[100, -3]] }, { out: [[100, 2]] }] },
    { id: 'bug', kind: 'game', hit: -17, idle: -9, picks: [{ cost: 2, out: [[100, 11]] }, { out: [[50, 16], [50, -10]] }, { out: [[35, 9], [65, -14]] }] },
    { id: 'viral', kind: 'game', hit: 18, idle: -5, picks: [{ out: [[55, 14], [45, -15]] }, { sell: 5, prem: 8, out: [[100, -4]] }, { out: [[100, -3]] }] },
    { id: 'rumour', hit: -11, idle: -6, picks: [{ cost: 1, out: [[100, 8]] }, { back: 2, out: [[100, 5]] }, { out: [[50, 4], [50, -8]] }] },
    { id: 'poach', hit: -7, idle: -4, picks: [{ cost: 2, out: [[100, 6]] }, { out: [[40, 5], [60, -5]] }] },
    { id: 'bid', hit: 4, idle: -2, picks: [{ sell: 10, prem: 12, out: [[100, -5]] }, { out: [[50, 7], [50, -5]] }] }
  ],
  // The four on the top floor of the exchange. foe: who minds when you sit next to them
  hall: [
    { id: 'chair', name: 'Chairman of the bank', foe: 3 },
    { id: 'fund', name: 'Fund manager', foe: 2 },
    { id: 'paper', name: 'Newspaper owner', foe: 1 },
    { id: 'dog', name: 'Head watchdog', foe: 0 }
  ],
  // Who comes to buy your shares. from and to: what they offer against the price on the screen
  buyers: [
    { id: 'auntie', name: 'Auntie with a red bag', n: [1, 2], from: -0.04, to: 0.12 },
    { id: 'fund', name: 'Big fund from overseas', n: [5, 8], from: -0.12, to: 0.05 },
    { id: 'kid', name: 'Rich kid', n: [2, 5], from: -0.05, to: 0.15 },
    { id: 'pension', name: 'Teachers\' pension fund', n: [3, 6], from: -0.08, to: 0.06 },
    { id: 'rival', name: 'Your competitor', n: [4, 8], from: -0.15, to: 0.1 },
    { id: 'fan', name: 'Your first customer', n: [1, 1], from: 0, to: 0.18 }
  ],
  // What can happen to any post at night. up: far more people than it earned. down: far fewer.
  luck: {
    up: ['A singer shared it.', 'Two strangers started a fight in the replies. Everybody came to watch.', 'A teacher showed it to the whole school.', 'Somebody made a sticker of it.', 'It was translated into nine languages.', 'The app went down everywhere else tonight.', 'A cat walked over a famous keyboard and reposted it.', 'A brand replied. Badly.', 'A bus driver read it out loud at every stop.', 'It became a dance. Nobody knows how.', 'A politician quoted it by mistake.', 'A football fan held it up on a sign, on live TV.', 'Two bakeries are fighting over it.', 'Somebody printed it on a T-shirt.', 'A sleepy editor put it on the front page.', 'A whole office stopped working to answer it.'],
    down: ['Another post said the same thing two minutes earlier.', 'Big match tonight. Nobody looked.', 'The app was down for an hour.', 'Typhoon news took over the whole feed.', 'It was posted twice. People saw the wrong one.', 'A celebrity got married at the same minute.', 'The algorithm was in a mood.', 'Everybody was asleep early for once.', 'A baby panda was born tonight.', 'Half the city had a power cut.', 'The last episode of a big drama was on.', 'Free ice cream downtown. Everybody was in the queue.', 'A bigger account copied it and got all the hearts.', 'The picture loaded upside down.', 'A phone company had no signal all evening.', 'Everybody was outside looking at the moon.']
  },
  posts: [
    { lines: ['Made pasta.', 'It was fine.', 'Rate my fork.'], lv: 2, clueLine: 2, clue: 'Nobody has an opinion about a fork.' },
    { lines: ['Day 214 of posting every day.', 'My mum is still my top fan.', 'She told her whole book club about me.'], lv: 2, clueLine: 2, clue: 'The book club has nine members. Two own phones.' },
    { lines: ['I taught my dog to file taxes.', 'He owes money.', 'An old classmate with a pet page just texted "omg".'], lv: 6, clueLine: 2, clue: 'That pet page has 4 million followers. It reposts at night.' },
    { lines: ['BIG NEWS TOMORROW!!!', 'You are NOT ready.', '(it is 3:40 am, I cannot sleep)'], lv: 1, clueLine: 2, clue: '3:40 am. Almost nobody is awake to see this.' },
    { lines: ['Quick photo of the sky.', 'No filter.', 'Sent it to the weather show, like every week.'], lv: 6, clueLine: 2, clue: 'This week the weather show said yes. It airs tonight.' },
    { lines: ['Unpopular opinion:', 'cereal is a cold soup.', 'Fight me in the replies.'], lv: 5, clueLine: 1, clue: 'Half the town says yes, the other half throws a spoon. Everybody replies.' },
    { lines: ['10 things I learned from failing.', 'Number 4 is also failing.', 'Link is broken, will fix later.'], lv: 1, clueLine: 2, clue: 'A broken link. People leave. They do not come back.' },
    { lines: ['I cut my own hair.', 'Here is the before.', 'There will be no after.'], lv: 4, clueLine: 2, clue: '"No after" makes people beg for the photo. They keep coming back.' },
    { lines: ['New upload time: lunch break.', 'Hello to everyone hiding in the toilets.', 'I see you. Not literally.'], lv: 4, clueLine: 0, clue: 'Lunch break. Everyone is on their phone.' },
    { lines: ['It is raining.', 'My neighbour is playing the trumpet again.', 'He is getting worse.'], lv: 3, clueLine: 2, clue: 'He gets worse, and people get tired. Only the other neighbours read it.' },
    { lines: ['New shoes.', 'They squeak.', 'Everyone in the library knows my name now.'], lv: 3, clueLine: 1, clue: 'A squeak you cannot hear is not funny. Most people walk past.' },
    { lines: ['I ranked every bench on campus.', 'Bench 7 is a crime.', 'Part 1 of 9.'], lv: 2, clueLine: 2, clue: 'Part 1 of 9. People wait for part 9.' },
    { lines: ['Lost my keys.', 'Found them.', 'They were in my hand.'], lv: 3, clueLine: 1, clue: 'Lost and found in two lines. No time to worry, no reason to stay.' },
    { lines: ['My first video with sound.', 'Sorry about the sound.', 'The student radio asked to play it.'], lv: 4, clueLine: 2, clue: 'Student radio plays in every canteen at noon.' },
    { lines: ['Does anyone else fold socks?', 'Asking for a friend.', 'The friend is me.'], lv: 4, clueLine: 2, clue: 'A secret sock folder! Thousands of others confess tonight.' },
    { lines: ['HUGE GIVEAWAY!!!', 'The prize is a hug.', 'Terms and conditions apply.'], lv: 1, clueLine: 1, clue: 'The prize is a hug. People scroll on.' },
    { lines: ['Three-minute soup.', 'It took forty.', 'I am not sorry.'], lv: 2, clueLine: 1, clue: 'Forty minutes is too long, even to read about.' },
    { lines: ['I said "you too" to the waiter.', 'He said enjoy your meal.', 'I have moved cities.'], lv: 4, clueLine: 2, clue: 'Everybody has done this once. They all tell their own story.' },
    { lines: ['A pigeon stole my lunch.', 'I respect it.', 'A news van stopped to film the pigeon.'], lv: 6, clueLine: 2, clue: 'The news van is live tonight. The pigeon is the lead story.' },
    { lines: ['Reading a book today.', 'Page 4.', 'Still page 4.'], lv: 2, clueLine: 2, clue: 'Nothing happened between line 2 and line 3. Readers noticed.' },
    { lines: ['Things my landlord calls "charming":', 'the smell, the stairs, the second smell.', 'Tag your landlord.'], lv: 5, clueLine: 2, clue: 'Everyone has a landlord. Everyone is tagging.' },
    { lines: ['Good morning.', 'That is the post.', 'Good night.'], lv: 2, clueLine: 1, clue: 'He says it himself: that is all. People believe him.' },
    { lines: ['Tried the gym.', 'The gym won.', 'See you next year.'], lv: 3, clueLine: 2, clue: '"Next year" sounds good. People put the phone down and rest too.' },
    { lines: ['Big match tonight, so here is my cat.', 'She does not follow football.', 'Neither do I.'], lv: 1, clueLine: 0, clue: 'Big match tonight. Nobody is on their phone.' },
    { lines: ['I learned one magic trick.', 'I cannot undo it.', 'Send help and a ladder.'], lv: 4, clueLine: 2, clue: 'A ladder? Now everybody has to know where the trick went.' },
    { lines: ['My plant died.', 'It had a good week.', 'Please respect our privacy.'], lv: 3, clueLine: 2, clue: 'He asked for privacy. People are polite tonight.' },
    { lines: ['Exam week.', 'I made a study plan.', 'The plan is beautiful. I have learned nothing.'], lv: 4, clueLine: 0, clue: 'Exam week. The whole campus is avoiding work.' },
    { lines: ['Posting from the bus.', 'The Wi-Fi is one bar.', 'The photo did not load.'], lv: 1, clueLine: 2, clue: 'No photo. Just a grey box.' },
    { lines: ['I tried to whistle.', 'A dog came.', 'It is mine now, I think.'], lv: 4, clueLine: 1, clue: 'A free dog from a whistle. The whole city goes outside to try.' },
    { lines: ['Day off.', 'I did nothing.', 'I did it very well.'], lv: 3, clueLine: 1, clue: 'Nothing to see, says the post. Correct.' },
    { lines: ['Serious question.', 'Do you pour the milk or the cereal first?', 'I am about to break up with someone.'], lv: 5, clueLine: 2, clue: 'A love story depends on cereal. Both sides are fighting for it.' },
    { lines: ['Only people from here will understand:', 'the bus aircon has two settings.', 'Off, and Antarctica.'], lv: 5, clueLine: 2, clue: 'A penguin confirmed it. Everybody who takes the bus sends it on.' },
    { lines: ['Tell me your job without telling me your job.', 'I start:', '"Have you tried turning it off and on?"'], lv: 5, clueLine: 0, clue: 'An open question. Every job in the city wants its turn.' },
    { lines: ['Lift etiquette. Settle this today.', 'You hear someone running.', 'Do you hold the door or press close?'], lv: 5, clueLine: 2, clue: 'Two camps, one button. Nobody can stay out of this one.' },
    { lines: ['My colleague microwaves fish.', 'Every day. At 11:40.', 'What would you do? Wrong answers welcome.'], lv: 5, clueLine: 2, clue: '"Wrong answers welcome" opens the gate. The fish gets 900 plans.' },
    { lines: ['Update on the neighbour with the drill.', 'I knocked on his door.', 'You will not believe what he was building.'], lv: 5, clueLine: 2, clue: 'He did not say what it was. They will ask until he does.' },
    { lines: ['Is tipping the barber a thing here?', 'I gave him 20.', 'He looked at me like I proposed.'], lv: 5, clueLine: 0, clue: 'A money question. Every barber and every head has an answer.' },
    { lines: ['HELP. Flat hunting.', 'The agent says "sea view".', 'Zoom in. Tell me where the sea is.'], lv: 5, clueLine: 2, clue: 'A game! 8,000 people zoom in and look for one drop of water.' },
    { lines: ['Name a food everybody loves', 'and you secretly hate.', 'No judging. OK, a little judging.'], lv: 5, clueLine: 2, clue: '"No judging" means everybody judges. The tofu people are furious.' },
    { lines: ['He paid for dinner.', 'Then he sent me the bill split to the cent.', 'Am I the crazy one?'], lv: 5, clueLine: 1, clue: 'To the cent! People have never been so angry about 40 cents.' },
    { lines: ['What is the most useless thing', 'you learned in school', 'and still remember perfectly?'], lv: 5, clueLine: 2, clue: 'Everybody still knows one useless thing. Tonight they can finally use it.' },
    { lines: ['Egg tart people.', 'Cookie crust or flaky crust?', 'The wrong answer gets blocked.'], lv: 5, clueLine: 2, clue: 'He blocks people. So they all come to test it.' },
    { lines: ['My cat learned to open the fridge.', 'I bought a lock.', 'She is watching me type the code.'], lv: 4, clueLine: 2, clue: 'A cat who steals codes. People love a clever criminal.' },
    { lines: ['Boss: we are a family here.', 'Also boss: who took 11 minutes for lunch?', 'Dad, please.'], lv: 4, clueLine: 2, clue: 'He called the boss Dad. Offices everywhere are sending it around.' },
    { lines: ['Save-yourself recipe, 7 dollars.', 'Rice. Egg. Soy sauce. A bit of crying.', 'Serves one.'], lv: 4, clueLine: 1, clue: 'Free recipe, with crying in it. It is the end of the month. People save it.' },
    { lines: ['I waved back at someone.', 'They were waving at the person behind me.', 'So I got on their bus.'], lv: 4, clueLine: 2, clue: 'He got on the bus! Now the bus wants to meet him too.' },
    { lines: ['My mum discovered stickers.', 'I have 214 unread messages.', 'All of them say good morning with a flower.'], lv: 4, clueLine: 2, clue: 'Every mum sends the same flower. Everybody checks their phone.' },
    { lines: ['The dog at the hardware shop', 'has a staff card now.', 'It says "Manager".'], lv: 4, clueLine: 2, clue: 'A dog above the staff. People want him as their boss.' },
    { lines: ['Job interview today.', 'They asked my weakness.', 'I said "interviews". Silence. For a week.'], lv: 4, clueLine: 2, clue: 'A silence you can hear. Everybody who had an interview shares it.' },
    { lines: ['Found my school diary from age nine.', '"I will be a millionaire at 20."', 'I am 26 and I share a towel.'], lv: 4, clueLine: 2, clue: 'The nine-year-old is angry, and so are all the other nine-year-olds.' },
    { lines: ['The taxi driver gave me life advice.', 'It was better than my therapist.', 'It was also on the meter.'], lv: 4, clueLine: 2, clue: 'The meter was running! People laugh, then check their own bill.' },
    { lines: ['Things that cost more than my shoes:', 'my umbrella. I have lost six.', 'If you have them, keep them dry.'], lv: 4, clueLine: 1, clue: 'Six umbrellas. One of the thieves is reading this and feels bad.' },
    { lines: ['Gran got a new phone.', 'She rated the hospital five stars.', '"Nice soup."'], lv: 4, clueLine: 2, clue: '"Nice soup" is now what everybody writes under everything.' },
    { lines: ['My upstairs neighbour drops one marble', 'every night at 2 am.', 'Tonight he dropped two. I am scared.'], lv: 4, clueLine: 2, clue: 'Two marbles! The whole building stays up for the next one.' },
    { lines: ['Old cinema closes on Sunday.', 'The ticket man has worked there for 41 years.', 'He let me tear my own ticket.'], lv: 4, clueLine: 1, clue: '41 years. People send it to the person they went there with.' },
    { lines: ['Somebody left a note on my bike:', '"Your bell is broken. I fixed it."', 'Who ARE you?'], lv: 4, clueLine: 2, clue: 'Everybody wants to find the bell ghost. The search starts tonight.' },
    { lines: ['The noodle shop moved my table.', 'I have sat there for three years.', 'I ate outside, on principle.'], lv: 3, clueLine: 2, clue: 'He ate on principle. People respect it quietly, without a click.' },
    { lines: ['Laundry day.', 'One sock came back alone.', 'It will not talk about it.'], lv: 3, clueLine: 2, clue: 'The sock says nothing, so there is nothing to read.' },
    { lines: ['Tried to be on time.', 'Arrived an hour early.', 'Went home. Came back late.'], lv: 3, clueLine: 2, clue: 'He was late after all. So are his readers.' },
    { lines: ['New haircut.', 'The barber said "trust me".', 'I should not have.'], lv: 3, clueLine: 0, clue: 'No picture of the hair. People look for it, then leave.' },
    { lines: ['Rain again.', 'My umbrella is at the office.', 'My office is dry and happy.'], lv: 3, clueLine: 0, clue: 'It is raining on everybody. They are busy running.' },
    { lines: ['I bought a plant that "cannot die".', 'It is trying.', 'I admire the effort.'], lv: 3, clueLine: 1, clue: 'A slow story. The plant tries, the readers do not.' },
    { lines: ['Queue at the bank: 40 minutes.', 'I made two friends.', 'One of them is getting married. I am invited.'], lv: 3, clueLine: 0, clue: 'The word "queue" makes people tired before line 2.' },
    { lines: ['My phone says I walked 212 steps.', 'It asked if I am OK.', 'I turned it off.'], lv: 3, clueLine: 2, clue: 'He turned it off. Many readers did the same.' },
    { lines: ['Watched a film everyone recommended.', 'Fell asleep.', 'Ten out of ten, great sleep.'], lv: 3, clueLine: 1, clue: 'He fell asleep, and it is catching. Zzz.' },
    { lines: ['The moon looks nice.', 'I took 34 photos.', 'All of them are a street lamp.'], lv: 3, clueLine: 2, clue: '34 photos of a lamp. The moon itself has more fans.' },
    { lines: ['I told the group chat I am free on Friday.', 'Now nobody is.', 'I see.'], lv: 3, clueLine: 1, clue: 'Nobody is free on Friday. Nobody is free to read either.' },
    { lines: ['Coffee number three.', 'I can hear colours.', 'Blue is very loud.'], lv: 3, clueLine: 1, clue: 'Only people on coffee three can hear this post.' },
    { lines: ['Follow me and I follow back.', 'Promise.', 'Road to 200!'], lv: 2, clueLine: 2, clue: 'People can smell the counting. They back away slowly.' },
    { lines: ['My weekend in 14 photos.', 'Photo 1 is a chair.', 'More in the comments.'], lv: 2, clueLine: 1, clue: 'A chair. Thirteen more to go. Nobody swipes.' },
    { lines: ['Some people will know what this is about.', 'That is all.', 'I said what I said.'], lv: 2, clueLine: 0, clue: 'If you do not know, you do not care. Nobody knows.' },
    { lines: ['I have been thinking about growth.', 'Growth is a journey.', 'And a journey is also growth.'], lv: 2, clueLine: 2, clue: 'The sentence walks in a circle. People get off.' },
    { lines: ['Current mood:', '...', 'You would not understand.'], lv: 2, clueLine: 1, clue: 'Three dots. Even the dots look bored.' },
    { lines: ['Morning run done.', '5.02 km. 6:41 pace. 148 bpm.', 'Map attached.'], lv: 2, clueLine: 1, clue: 'Numbers! People fell asleep before the kilometre.' },
    { lines: ['Changed my profile picture.', 'Same face.', 'Better lamp.'], lv: 2, clueLine: 1, clue: 'The same face. People think they have seen it already.' },
    { lines: ['Happy Tuesday to everyone', 'who is having a Tuesday.', 'Stay hydrated.'], lv: 2, clueLine: 1, clue: 'Tuesday is the least shared day. It is official.' },
    { lines: ['My online course is OPEN.', 'Learn to wake up early in 12 easy modules.', 'Link in bio.'], lv: 1, clueLine: 2, clue: 'A link in the bio is where posts go to die.' },
    { lines: ['Success is not an accident.', 'It is a choice.', 'Choose it. DM me "CHOICE".'], lv: 1, clueLine: 2, clue: 'People chose. They did not choose this.' },
    { lines: ['Use my code CHAIR5', 'for 5% off a chair.', 'Not a partner. I just like the chair.'], lv: 1, clueLine: 1, clue: '5% off. The chair itself is embarrassed.' },
    { lines: ['Please read my 4,000-word essay', 'about my old essay.', 'Part two is longer.'], lv: 1, clueLine: 0, clue: '4,000 words. The average reader stays for nine.' },
    { lines: ['Posting this again', 'because nobody saw it the first time.', 'Or the second time.'], lv: 1, clueLine: 1, clue: 'Nobody saw it, and tonight they will not see it again.' },
    { lines: ['Test.', 'Test 2.', 'Ignore this.'], lv: 1, clueLine: 2, clue: 'He said ignore this. For once, people listened.' },
    { lines: ['Selling my old sofa.', 'Free to a good home.', 'There is something moving inside it.'], lv: 4, clueLine: 2, clue: 'Everybody wants to know what is moving. The replies are full of guesses.' },
    { lines: ['Lost: one blue glove.', 'Found: the other blue glove.', 'They were found by the same person, 9 years apart.'], lv: 5, clueLine: 2, clue: 'A love story in three lines. The big pages are sharing it.' },
    { lines: ['My lunch today: plain rice.', 'And a boiled egg.', 'The canteen charged me 78 for it.'], lv: 4, clueLine: 2, clue: '78 for rice and an egg. People are angry, and angry people reply.' },
    { lines: ['Which one is better, A or B?', 'Vote now!', 'I forgot to attach A and B.'], lv: 1, clueLine: 2, clue: 'A vote with nothing to vote on. People give up.' },
    { lines: ['The funniest thing just happened to me.', 'I am still shaking.', 'You had to be there.'], lv: 1, clueLine: 2, clue: 'He never says what happened. Nobody shares that.' },
    { lines: ['Is this dress blue or gold?', 'Everybody sees something else!', 'The photo is black and white.'], lv: 2, clueLine: 2, clue: 'A black and white photo. The game is over before it starts.' },
    { lines: ['A quiet evening.', 'Tea, a blanket, a book.', 'The author replied to me.'], lv: 5, clueLine: 2, clue: 'The author has 2 million readers, and they all just saw this.' },
    { lines: ['Whole city is talking about it!', 'So here are my thoughts.', 'I have not looked at what it is yet.'], lv: 2, clueLine: 2, clue: 'He does not know the topic. The replies are correcting him, then leaving.' },
    { lines: ['My gran learned to dance from videos.', 'She broke the lamp. Then the table.', 'A TV producer asked for her phone number.'], lv: 6, clueLine: 2, clue: 'That producer runs the biggest Saturday show. Gran is the opening clip.' },
    { lines: ['I built a chair out of umbrellas.', 'A museum asked if it is for sale.', 'It is not even safe.'], lv: 6, clueLine: 1, clue: 'The museum shares it tonight, with nine million people watching.' },
    { lines: ['My parrot only says one sentence.', '"We need to talk."', 'A film star just asked to borrow him.'], lv: 6, clueLine: 2, clue: 'The film star posts the parrot at nine. Millions will see it.' },
    { lines: ['A tourist page used my photo of the harbour.', 'I am in the corner of it.', 'I am eating a fish ball with my whole face.'], lv: 6, clueLine: 0, clue: 'It is the biggest travel page there is. Everybody is asking about the fish ball.' },
    { lines: ['Your partner leaves one bite of everything', 'and puts it back in the fridge.', 'Is this love or a crime?'], lv: 5, clueLine: 1, clue: 'The half-eaten dumpling divides the country. Couples are arguing now.' },
    { lines: ['A wedding invitation from someone', 'I have not spoken to in eleven years.', 'How much do I put in the envelope?'], lv: 5, clueLine: 2, clue: 'How much is the right amount? Nobody agrees, everybody answers.' },
    { lines: ['Air conditioner at 18 with a thick blanket.', 'Or 26 with no blanket.', 'Pick a side. There is no middle.'], lv: 5, clueLine: 2, clue: 'No middle, he says. Two armies are forming, one with blankets.' },
    { lines: ['The seat next to me was empty.', 'He sat on it with his bag. The bag got a seat too.', 'What do you say to a bag?'], lv: 5, clueLine: 1, clue: 'A bag with a seat. Everybody who stands on trains is furious.' },
    { lines: ['Say one thing your parents always say', 'that you now say too.', 'I will start: "Who left the light on?"'], lv: 5, clueLine: 2, clue: 'Everybody hears their father in this line. They all add one.' },
    { lines: ['Voice messages longer than two minutes', 'should come with a subtitle and a snack.', 'Agree or defend yourself.'], lv: 5, clueLine: 1, clue: 'A snack with every voice message! A new law, says half the city.' },
    { lines: ['My friend borrowed 300 in March.', 'Today she posted a photo from a hot spring.', 'Do I like the photo?'], lv: 5, clueLine: 1, clue: 'A hot spring, on borrowed money. People grab their popcorn.' },
    { lines: ['Hotpot rules.', 'You put it in, someone else takes it out.', 'Is it still your beef?'], lv: 5, clueLine: 2, clue: 'Is it still yours? Lawyers of beef have arrived.' },
    { lines: ['My boss sent a message at 11:52 pm.', 'It said "no rush".', 'He is typing again.'], lv: 5, clueLine: 2, clue: 'Every office worker in the city is reading this with a stomach ache.' },
    { lines: ['You find 500 on the floor of a lift.', 'There is one other person in it.', 'He is also looking at the floor.'], lv: 5, clueLine: 2, clue: 'Two people, one floor, 500. Everybody needs to know the ending.' },
    { lines: ['Who is the worst person in a cinema?', 'The talker, the phone, or the one with the plastic bag?', 'I sat between all three.'], lv: 5, clueLine: 1, clue: 'The plastic bag wins every time. Everybody has met that person.' },
    { lines: ['Someone on the stairs said "after you".', 'I said "no, after you".', 'It has been four minutes. Who goes?'], lv: 5, clueLine: 2, clue: 'They are still there! People bring them soup.' },
    { lines: ['Pineapple bun:', 'with butter, or without?', 'My doctor is not allowed to answer.'], lv: 5, clueLine: 1, clue: 'Butter or not. This has ended friendships and it will end more.' },
    { lines: ['I got a job offer today.', 'More money, but the office has no windows.', 'I have until six o\'clock. Help.'], lv: 5, clueLine: 1, clue: 'He wants an answer by six. People love to decide for somebody else.' },
    { lines: ['Would you tell a friend', 'that his new business idea is bad?', 'He already printed the T-shirts.'], lv: 5, clueLine: 2, clue: 'The T-shirts are printed. People order one before they answer.' },
    { lines: ['The bill came.', 'Everybody looked at the ceiling.', 'Which friend are you?'], lv: 5, clueLine: 2, clue: 'Everybody tags the friend who looks at the ceiling.' },
    { lines: ['My flatmate names his food.', 'I ate Gerald last night.', 'How do I tell him?'], lv: 5, clueLine: 1, clue: 'Gerald! The city is in mourning. Flowers at the fridge.' },
    { lines: ['Shoes off or shoes on in the house?', 'We lost two friends over this', 'and one very good carpet.'], lv: 5, clueLine: 0, clue: 'Shoes. The oldest war in the world starts again tonight.' },
    { lines: ['What was your first salary,', 'and what stupid thing did you buy?', 'Mine: a fish tank. No fish.'], lv: 5, clueLine: 1, clue: 'Everybody bought something stupid once. Tonight they are proud of it.' },
    { lines: ['He eats the pizza from the crust.', 'Today is our third date.', 'I need advice before dessert.'], lv: 5, clueLine: 0, clue: 'From the crust! 6,000 people shout "run".' },
    { lines: ['I found my old bus card.', 'It still has 4.20 on it.', 'What is the oldest thing in YOUR wallet?'], lv: 5, clueLine: 2, clue: 'Everybody opens their wallet and posts a photo of it.' },
    { lines: ['I ordered one spoon online.', 'It came in a box for a television.', 'The spoon is very proud.'], lv: 4, clueLine: 1, clue: 'A television box for one spoon. People post their own giant boxes.' },
    { lines: ['My smart watch told me to breathe.', 'I had been breathing the whole time.', 'Now I am not sure.'], lv: 4, clueLine: 2, clue: 'Now nobody is sure. The whole feed is breathing by hand.' },
    { lines: ['I told my plants about my day.', 'The cactus fell over.', 'I think it was on purpose.'], lv: 4, clueLine: 1, clue: 'The cactus has a fan club by midnight.' },
    { lines: ['Dad has a new hobby.', 'He fixes things that are not broken.', 'We no longer have a door.'], lv: 4, clueLine: 2, clue: 'No door! Everybody has a dad like this, and most have no door.' },
    { lines: ['The security guard knows my delivery orders.', 'Today he said "salad? Are you OK?"', 'I was not OK.'], lv: 4, clueLine: 1, clue: 'The guard cares. People want him for president.' },
    { lines: ['I practised a speech in the lift.', 'The lift was not empty.', 'He clapped at floor nine.'], lv: 4, clueLine: 2, clue: 'A clap at floor nine. People get into lifts to try it.' },
    { lines: ['Bought a robot vacuum.', 'It drove straight out of the front door.', 'I hope it is happy.'], lv: 4, clueLine: 1, clue: 'It ran away! Somebody saw it at the airport.' },
    { lines: ['My nephew asked how old I am.', 'He counted on his fingers.', 'Then he borrowed his sister\'s.'], lv: 4, clueLine: 2, clue: 'Borrowed fingers. People over 30 share it, crying.' },
    { lines: ['The fortune teller looked at my hand.', 'She gave me my money back.', 'She wished me luck, slowly.'], lv: 4, clueLine: 1, clue: 'Money back from a fortune teller. People want to see that hand.' },
    { lines: ['I sang in the shower.', 'My neighbour knocked on the wall.', 'He wanted the second verse.'], lv: 4, clueLine: 2, clue: 'He recorded the second verse. Half the building has already sent it on.' },
    { lines: ['My name was wrong on the coffee cup.', 'I went with it.', 'Everyone at work calls me Broom now.'], lv: 4, clueLine: 2, clue: 'Hello, Broom. Every wrong cup in town is posted tonight.' },
    { lines: ['I joined a video meeting with a potato filter.', 'I could not turn it off.', 'They gave the potato a promotion.'], lv: 4, clueLine: 2, clue: 'The potato got promoted. Three other vegetables have applied.' },
    { lines: ['The lost property office called me.', 'They found my umbrella, my hat and my lunch.', 'The lunch is from 2019.'], lv: 4, clueLine: 2, clue: 'Lunch from 2019. Scientists want to see it.' },
    { lines: ['Slept on the bus. Woke up at the depot.', 'The driver was asleep too.', 'We had breakfast.'], lv: 4, clueLine: 1, clue: 'The driver too! It is the softest story tonight.' },
    { lines: ['My uncle takes photos with his thumb in them.', 'We have 300 photos of the thumb.', 'It looks well.'], lv: 4, clueLine: 1, clue: 'The thumb is a star. It gets its own page tomorrow.' },
    { lines: ['I wrote "best regards" to my mother.', 'She wrote back "noted".', 'Dinner is going to be formal.'], lv: 4, clueLine: 1, clue: '"Noted". Mothers around the world nod.' },
    { lines: ['The tailor measured me and said "oh".', 'Just "oh".', 'I have thought about it all week.'], lv: 4, clueLine: 1, clue: 'What does "oh" mean? Tailors do not say. People panic together.' },
    { lines: ['A child on the train gave me her sticker.', 'It says "I was brave at the dentist".', 'I was not. I am wearing it anyway.'], lv: 4, clueLine: 0, clue: 'The mother saw the post and told the story from her side. People are crying.' },
    { lines: ['My phone corrected "I am sorry" to "I am soup".', 'She forgave me.', 'We had soup.'], lv: 4, clueLine: 0, clue: '"I am soup" is on everybody\'s lips now.' },
    { lines: ['Fell in love with a voice on the radio.', 'It was the traffic report.', 'He says the tunnel is blocked.'], lv: 4, clueLine: 2, clue: 'A blocked tunnel, an open heart. The radio reads it at eight.' },
    { lines: ['I put my resignation letter on his desk.', 'He corrected the spelling', 'and gave it back.'], lv: 4, clueLine: 1, clue: 'He corrected the spelling! Every boss is sent this tonight.' },
    { lines: ['The cat next door has two names.', 'We call him Milk. They call him Kevin.', 'He answers to dinner.'], lv: 4, clueLine: 1, clue: 'Two names, two dinners. People ask their own cats questions.' },
    { lines: ['I was the only guest at the yoga class.', 'The teacher also forgot to come.', 'It was very peaceful.'], lv: 4, clueLine: 1, clue: 'Nobody came, not even the teacher. Best class ever, say thousands.' },
    { lines: ['Grandad\'s shop has never had a sign.', 'I painted him one today.', 'He cried and said the price is wrong.'], lv: 4, clueLine: 1, clue: 'A painted sign and a crying grandad. The food pages are on their way.' },
    { lines: ['My alarm went off in the library.', 'It is a recording of me shouting my own name.', 'Everybody knows it is me.'], lv: 4, clueLine: 1, clue: 'Shouting your own name! People set the same alarm for tomorrow.' },
    { lines: ['Our office fish has a birthday.', 'There is a cake. There is a speech.', 'Nobody remembered mine in May.'], lv: 4, clueLine: 1, clue: 'A speech for a fish. People want to hear all of it.' },
    { lines: ['I drew a map for a tourist.', 'I met him again two hours later.', 'He gave me the map and asked for a better one.'], lv: 4, clueLine: 2, clue: 'A map with a bad review. Tourists share it, slowly, in circles.' },
    { lines: ['The gym asked why I am leaving.', 'I said I had never arrived.', 'They thanked me for six years.'], lv: 4, clueLine: 2, clue: 'Six years of thanks. Everybody has a gym like that.' },
    { lines: ['I won an argument in the shower.', 'It was from 2014.', 'I would like to call him.'], lv: 4, clueLine: 1, clue: '2014! Everybody is still winning one from years ago.' },
    { lines: ['Found a message in a bottle.', 'It said "nice beach".', 'There is a phone number on the back.'], lv: 4, clueLine: 2, clue: 'He is going to call the number tonight, live. Nobody wants to miss it.' },
    { lines: ['My dentist and I have the same ringtone.', 'We both stopped.', 'My mouth was still open.'], lv: 4, clueLine: 2, clue: 'Mouth open, phone ringing. People can feel this one.' },
    { lines: ['I asked the shop for the quiet chair.', 'They let me sit on eleven chairs.', 'Number eight told on me.'], lv: 4, clueLine: 2, clue: 'Chair eight is a traitor. People take sides against it.' },
    { lines: ['Made my bed today.', 'Looked at it.', 'Went back in.'], lv: 3, clueLine: 2, clue: 'He went back to bed. Good idea, said everybody, and left.' },
    { lines: ['The bus was early.', 'I was not.', 'We looked at each other through the window.'], lv: 3, clueLine: 1, clue: 'The bus left, and so did the readers.' },
    { lines: ['I counted the stairs to my flat.', 'There are 88.', 'Yesterday there were 87.'], lv: 3, clueLine: 0, clue: 'Counting stairs. People get tired at stair twelve.' },
    { lines: ['Bought fruit to be healthy.', 'It is watching me eat chips.', 'It is getting old.'], lv: 3, clueLine: 2, clue: 'Old fruit. People smell it from here and move on.' },
    { lines: ['My pen ran out of ink', 'in the middle of my signature.', 'Legally I am half here.'], lv: 3, clueLine: 0, clue: 'A pen story. It runs out before it starts.' },
    { lines: ['Cooked for one.', 'Made enough for nine.', 'See you all until Thursday.'], lv: 3, clueLine: 0, clue: 'One person, one pot. It is Monday food on a Friday night.' },
    { lines: ['I cleaned the window.', 'The view is another window.', 'He is cleaning his too.'], lv: 3, clueLine: 1, clue: 'A window behind a window. People close theirs.' },
    { lines: ['Found 20 in my winter coat.', 'Past me is my best friend.', 'He never says hello.'], lv: 3, clueLine: 0, clue: 'Good news for one coat. The others feel nothing.' },
    { lines: ['The lift says "maximum 12 persons".', 'I have never met 12 persons.', 'It sounds nice.'], lv: 3, clueLine: 0, clue: 'A sign in a lift. People read those only when stuck.' },
    { lines: ['Told myself: only one episode.', 'It is getting light outside.', 'The birds are judging me.'], lv: 3, clueLine: 1, clue: 'It is late. The people who would like this are asleep.' },
    { lines: ['My neighbour got a piano.', 'He knows one song.', 'He knows half of it.'], lv: 3, clueLine: 1, clue: 'One song. After four posts about it, people hum and leave.' },
    { lines: ['The instructions had nine steps.', 'I have four screws left', 'and a table that leans on me.'], lv: 3, clueLine: 0, clue: 'Instructions. Nobody reads them, not even funny ones.' },
    { lines: ['I said "good dog" on the street.', 'A man said thank you.', 'There was no dog.'], lv: 3, clueLine: 2, clue: 'There was no dog. People came for the dog.' },
    { lines: ['Drank the wrong tea at work.', 'It was not tea.', 'The flowers want it back.'], lv: 3, clueLine: 1, clue: '"It was not tea." Some stop reading to be safe.' },
    { lines: ['My weather app says "feels like 41".', 'I feel like 90.', 'We agree on nothing.'], lv: 3, clueLine: 0, clue: 'A weather app. The feed already has eleven of these today.' },
    { lines: ['Lost at chess against a child.', 'He offered me his juice.', 'It was good juice.'], lv: 3, clueLine: 0, clue: 'Chess. People move to the next post in one move.' },
    { lines: ['I went out to buy milk.', 'I came home with a lamp.', 'The coffee is black but well lit.'], lv: 3, clueLine: 0, clue: 'He went to buy milk. So does everybody. Not tonight\'s headline.' },
    { lines: ['Someone is wearing my jacket on the train.', 'It looks better on him.', 'I said nothing.'], lv: 3, clueLine: 2, clue: 'He said nothing. The replies say nothing too.' },
    { lines: ['My password must have a symbol.', 'It says this one is too weak.', 'I know how it feels.'], lv: 3, clueLine: 0, clue: 'A password post. People are busy forgetting theirs.' },
    { lines: ['Sunday plan: nothing.', 'The plan is behind schedule.', 'I answered two messages.'], lv: 3, clueLine: 0, clue: '"Nothing" is on the plan, and in the replies.' },
    { lines: ['I ate lunch at 10:15.', 'I have no lunch now.', 'It is 10:40.'], lv: 3, clueLine: 0, clue: 'Lunch is over at 10:40, and so is this post.' },
    { lines: ['My left earphone stopped working.', 'I have heard half a podcast.', 'The other half sounds important.'], lv: 3, clueLine: 1, clue: 'Half a story for half an ear. Half the people come.' },
    { lines: ['Took the long way home.', 'It was closed.', 'I took the longer way.'], lv: 3, clueLine: 1, clue: 'Closed. People turn around here.' },
    { lines: ['Tried to fold a fitted sheet.', 'It is a ball now.', 'It lives in the cupboard.'], lv: 3, clueLine: 1, clue: 'A ball of sheet. No photo of the ball. A pity.' },
    { lines: ['Monday.', 'We meet again.', 'You look the same.'], lv: 2, clueLine: 0, clue: 'The word "Monday" makes thumbs move faster.' },
    { lines: ['Water is so underrated.', 'Have you tried it?', 'It is wet.'], lv: 2, clueLine: 2, clue: 'It is wet. People knew that.' },
    { lines: ['New notebook.', 'First page is always the hardest.', 'I left it empty.'], lv: 2, clueLine: 2, clue: 'An empty page. It gets an empty reply box.' },
    { lines: ['Throwback to last Thursday.', 'What a day.', 'I think I had rice.'], lv: 2, clueLine: 2, clue: 'He is not sure about the rice, and nobody helps him remember.' },
    { lines: ['Thank you all for 63 followers.', 'I could not do it without 40 of you.', 'The rest are my cousins.'], lv: 2, clueLine: 2, clue: 'It is the cousins again. Twenty-three hearts, all family.' },
    { lines: ['I have started a list.', 'It is a list of lists.', 'List one is missing.'], lv: 2, clueLine: 1, clue: 'A list of lists. People add it to the list of things to skip.' },
    { lines: ['Clouds today: seven.', 'Yesterday: five.', 'More tomorrow, maybe.'], lv: 2, clueLine: 0, clue: 'Seven clouds. An eighth would not help.' },
    { lines: ['My desk, before and after.', 'It is the same photo.', 'I am working on it.'], lv: 2, clueLine: 1, clue: 'The same photo twice. People see it zero times.' },
    { lines: ['A poem.', 'The kettle. The kettle. The kettle.', 'Click.'], lv: 2, clueLine: 1, clue: 'Three kettles and no tea. Poetry night is on another channel.' },
    { lines: ['Beige or light beige?', 'The wall is 40 cm wide.', 'It is behind the fridge.'], lv: 2, clueLine: 0, clue: 'Beige against beige. The most boring fight in history.' },
    { lines: ['I am taking a break from social media.', 'See you in an hour.', 'Maybe less.'], lv: 2, clueLine: 0, clue: 'He says goodbye. People wave and scroll on.' },
    { lines: ['Today I learned the word "ergo".', 'I do not know how to use it.', 'Ergo.'], lv: 2, clueLine: 1, clue: 'He does not know what it means. Ergo, nobody replies.' },
    { lines: ['A big thank you to my dentist.', 'This is post 1 of 32.', 'One for each tooth.'], lv: 2, clueLine: 1, clue: '32 posts about teeth. People mute the account until it is over.' },
    { lines: ['Sandwich update.', 'It had cheese.', 'End of update.'], lv: 2, clueLine: 2, clue: 'He ended it himself. The sandwich agrees.' },
    { lines: ['I moved the sofa two centimetres.', 'The room feels different.', 'I feel different.'], lv: 2, clueLine: 0, clue: 'Two centimetres. You need a ruler to care.' },
    { lines: ['Practising my signature.', 'In case.', 'You never know.'], lv: 2, clueLine: 0, clue: 'A signature nobody asked for.' },
    { lines: ['Here is a photo of my homework.', 'Page 1 shows the title.', 'I am proud of the title.'], lv: 2, clueLine: 0, clue: 'Homework on a Friday night. Everybody scrolls away as fast as they can.' },
    { lines: ['I like numbers.', 'My favourite is 6.', 'What a number.'], lv: 2, clueLine: 1, clue: '6 is not even the favourite number of 6.' },
    { lines: ['Somebody asked for my morning routine.', 'Nobody asked.', 'I wake up. Then it is morning.'], lv: 2, clueLine: 1, clue: '"Nobody asked." He is right, and nobody comes.' },
    { lines: ['Autumn is here.', 'One leaf.', 'I will post the second one when it falls.'], lv: 2, clueLine: 1, clue: 'One leaf. People will wait for the tree.' },
    { lines: ['The printer works.', 'I just wanted to tell someone.', 'That is all from floor three.'], lv: 2, clueLine: 0, clue: 'A working printer is good news on floor three only.' },
    { lines: ['Limited offer! Only today!', 'My used candles, three for two.', 'Same offer tomorrow.'], lv: 1, clueLine: 1, clue: 'Used candles. The light goes out here.' },
    { lines: ['Share this with ten friends', 'or your phone will be slightly slower.', 'Mine already is.'], lv: 1, clueLine: 0, clue: '"Share with ten friends." Ten friends lost already.' },
    { lines: ['Wake up. Work hard. Repeat.', 'Then buy my book about it.', 'It has large letters.'], lv: 1, clueLine: 1, clue: 'He is selling a book. People wake up, work hard and scroll.' },
    { lines: ['Part 3 of my story.', 'If you missed part 1, I deleted it.', 'Part 2 is private.'], lv: 1, clueLine: 1, clue: 'Part 1 is gone, so part 3 makes no sense to anybody.' },
    { lines: ['Survey time! 48 short questions.', 'It is about staplers.', 'There is no prize.'], lv: 1, clueLine: 0, clue: '48 questions! People answer none.' },
    { lines: ['I changed my username.', 'I was "tom_88_real".', 'Now I am "tom_88_real_2".'], lv: 1, clueLine: 2, clue: 'The new name is the old name. Nobody noticed the difference.' },
    { lines: ['Join my live stream tonight!', 'I will read the manual of my washing machine.', 'Starts at 4 am.'], lv: 1, clueLine: 2, clue: '4 am, and a manual. Even his mother is asleep.' },
    { lines: ['Great leaders ask questions.', 'Do you ask questions?', 'Think about that.'], lv: 1, clueLine: 1, clue: 'He asked if you ask. Nobody asked him anything.' },
    { lines: ['Please like my other post.', 'It is about liking posts.', 'It has no likes.'], lv: 1, clueLine: 2, clue: 'No likes there, no likes here. It spreads.' },
    { lines: ['This message was sent from my fridge.', 'Milk: low.', 'Door: open.'], lv: 1, clueLine: 0, clue: 'The fridge wrote this one by itself. People think it is an advert.' },
    { lines: ['A thread about threads.', '1 of 60.', 'First, what is thread?'], lv: 1, clueLine: 1, clue: '1 of 60. People leave at 1.' },
    { lines: ['My app is finally out!', 'It tells you if your phone is on.', '2.99 a month.'], lv: 1, clueLine: 2, clue: 'It costs 2.99 to learn that your phone is on. It is on.' },
    { lines: ['Reposting my best post of last year.', 'It had eleven views.', 'Nine were me.'], lv: 1, clueLine: 2, clue: 'Nine of eleven were his own. Tonight it is ten.' },
    { lines: ['IMPORTANT, PLEASE READ:', 'text too long, tap to see 6,200 more words.', 'Thank you for reading.'], lv: 1, clueLine: 1, clue: '6,200 more words. Nobody taps.' },
    { lines: ['Three secrets of rich people.', 'Secret one is a secret.', 'So are the others.'], lv: 1, clueLine: 1, clue: 'A secret that stays secret. People guess: there is none.' },
    { lines: ['I am looking for a partner for a sure thing.', 'I cannot say what it is.', 'I also do not know yet.'], lv: 1, clueLine: 0, clue: 'A "sure thing". Everybody holds their wallet and backs away.' },
    { lines: ['Meet me at the fan meeting on Saturday!', 'Bring a pen.', 'I have not booked a place yet.'], lv: 1, clueLine: 2, clue: 'No place, no time. The fans, both of them, stay at home.' },
    { lines: ['Good content takes time.', 'This is not that.', 'Coming soon.'], lv: 1, clueLine: 1, clue: 'He warned us himself. Kind of him.' },
    { lines: ['I ironed a shirt with a rice cooker.', 'It worked.', 'The rice cooker company wants a meeting.'], lv: 6, clueLine: 2, clue: 'The company shares it with all its 9 million customers.' },
    { lines: ['My little sister drew our mayor as a turnip.', 'He put it in his office.', 'He is wearing green to work tomorrow.'], lv: 6, clueLine: 2, clue: 'A mayor dressed as a turnip. Every news channel will be there.' },
    { lines: ['The front seat of the car:', 'for the oldest person,', 'or for the one who gets sick?'], lv: 5, clueLine: 0, clue: 'One front seat, five cousins. Every family is fighting tonight.' },
    { lines: ['My friend is always 30 minutes late.', 'I started telling her the wrong time.', 'Is that a lie or a service?'], lv: 5, clueLine: 1, clue: 'The wrong time trick! Late people have just found out.' },
    { lines: ['Two people reach for the last dumpling.', 'Both say "you have it".', 'Who has to eat it?'], lv: 5, clueLine: 2, clue: 'The dumpling is getting cold. Thousands vote to save it.' },
    { lines: ['What did you believe as a child', 'for far too long?', 'I thought the moon followed our car.'], lv: 5, clueLine: 2, clue: 'The moon still follows some of them. They all confess.' },
    { lines: ['A stranger is reading your phone on the train.', 'Do you turn it away,', 'or scroll slower for him?'], lv: 5, clueLine: 2, clue: 'Scroll slower! The stranger on the train replied too.' },
    { lines: ['Guests said they would "stay a few minutes".', 'That was at four o\'clock.', 'What is the politest way to say good night?'], lv: 5, clueLine: 0, clue: '"A few minutes." Hosts of the world, unite.' },
    { lines: ['Name one smell', 'that takes you back to school.', 'Mine is wet sports shoes.'], lv: 5, clueLine: 1, clue: 'You can smell this question. Everybody goes back to class.' },
    { lines: ['My cousin is getting married in a cinema.', 'The film is not optional.', 'Which film would you make your guests watch?'], lv: 5, clueLine: 2, clue: 'Everybody has a film for their enemies. The list is long.' },
    { lines: ['You sent the message to the wrong person.', 'They saw it. They are typing.', 'What do you do in the next ten seconds?'], lv: 5, clueLine: 1, clue: 'They are typing! Hearts stop all over the city.' },
    { lines: ['My grandmother plays mahjong for buttons.', 'She has not lost since 1987.', 'She will teach anyone who brings a button.'], lv: 5, clueLine: 2, clue: 'Everybody has a button at home. They all ask for the address.' },
    { lines: ['I was a ghost in a haunted house for one day.', 'A child asked if I was OK.', 'We talked for twenty minutes.'], lv: 4, clueLine: 1, clue: 'A ghost and a kind child. People cry, then share.' },
    { lines: ['The ferry captain said good morning.', 'Then he said "wait, evening".', 'Nobody on board felt safe after that.'], lv: 4, clueLine: 1, clue: 'The captain is not sure what time it is. The ferry is full tomorrow.' },
    { lines: ['I lost my voice this morning.', 'I pointed at things all day.', 'I now own a large fish.'], lv: 4, clueLine: 2, clue: 'A large fish! It has its own chair in the comments.' },
    { lines: ['We went camping in the living room.', 'It rained.', 'The neighbour\'s bath, he says.'], lv: 4, clueLine: 2, clue: 'Bath rain. Everybody posts a photo of their ceiling.' },
    { lines: ['My first karaoke night with the new team.', 'I chose the wrong song.', 'It was the company song. I got promoted.'], lv: 4, clueLine: 2, clue: 'Promoted for singing. Karaoke rooms are booked out tonight.' },
    { lines: ['The museum guard asked me not to lean.', 'I said sorry.', 'He was talking to the statue next to me.'], lv: 4, clueLine: 2, clue: 'The statue has not said sorry yet. People demand it.' },
    { lines: ['My son sold his tooth to his brother.', 'The tooth fairy is confused.', 'There is now a price list on the fridge.'], lv: 4, clueLine: 2, clue: 'The price list is out. Front teeth cost extra.' },
    { lines: ['I got into the wrong taxi.', 'There was already a man inside.', 'We are having dinner on Friday.'], lv: 4, clueLine: 2, clue: 'Dinner on Friday! 5,000 people book a taxi, just in case.' },
    { lines: ['The hotel gave me the wedding room by mistake.', 'There were two swans on the bed.', 'I introduced myself.'], lv: 4, clueLine: 1, clue: 'Two swans. They have asked for a towel.' },
    { lines: ['Our school play had one tree too many.', 'That was me.', 'My mother filmed only the tree.'], lv: 4, clueLine: 2, clue: 'Best tree of the year. The mother sends it to everybody.' },
    { lines: ['My aunt reads the last page first.', 'She does it with cookbooks too.', 'Tonight we had cake, then soup.'], lv: 4, clueLine: 1, clue: 'A cookbook with a surprise ending. Soup people are shocked.' },
    { lines: ['A goose followed me to the office.', 'Reception gave it a visitor pass.', 'It is in my two o\'clock meeting.'], lv: 4, clueLine: 1, clue: 'The goose has a pass and you do not. People love it.' },
    { lines: ['I called the plumber.', 'My father answered.', 'He has a second life, and a van.'], lv: 4, clueLine: 2, clue: 'A secret van! Everybody follows their father tomorrow.' },
    { lines: ['The doctor said I need more sun.', 'I showed him my shift plan.', 'He wrote me a letter to the sun.'], lv: 4, clueLine: 2, clue: 'The sun wrote back. It is thinking about it.' },
    { lines: ['I found a wedding ring in a loaf of bread.', 'The baker went very quiet.', 'He is asking her again tonight, with my bread.'], lv: 4, clueLine: 2, clue: 'Everybody wants to know what she said. They come back every hour.' },
    { lines: ['I wrote my number on a paper boat.', 'I put it in the river when I was seven.', 'A fisherman rang me today. I am 34.'], lv: 4, clueLine: 2, clue: '27 years on a river. People send it to their old friends.' },
    { lines: ['I bought a hat.', 'I am not a hat person.', 'The hat knows.'], lv: 3, clueLine: 0, clue: 'A hat without a photo. The hat is relieved.' },
    { lines: ['My chair makes a sound when I sit.', 'It is not a nice sound.', 'We do not talk about it at work.'], lv: 3, clueLine: 2, clue: '"We do not talk about it." So nobody does.' },
    { lines: ['The escalator stopped.', 'We all stood there for a moment.', 'Then somebody remembered legs.'], lv: 3, clueLine: 0, clue: 'It stopped. So did the thumbs, for half a second.' },
    { lines: ['I waited for the kettle.', 'It was not switched on.', 'We had a nice time.'], lv: 3, clueLine: 0, clue: 'Waiting for water. People do not wait with him.' },
    { lines: ['I sat next to the drummer at the concert.', 'I heard the drummer.', 'I think there was a singer too.'], lv: 3, clueLine: 1, clue: 'Loud drums. People cannot hear the joke.' },
    { lines: ['Typhoon day.', 'I put tape on the windows.', 'I put it on the inside. And on my sleeve.'], lv: 3, clueLine: 0, clue: 'Everybody is taping windows. No hands left for the phone.' },
    { lines: ['My soup was too hot.', 'Then it was too cold.', 'I missed the moment.'], lv: 3, clueLine: 1, clue: 'Too cold. The post cooled down as well.' },
    { lines: ['I joined a walking club.', 'They walk very fast.', 'I am in a different club now, behind them.'], lv: 3, clueLine: 1, clue: 'Too fast. The readers are also behind.' },
    { lines: ['My jigsaw has 1,000 pieces.', 'I have 999.', 'The dog looks calm.'], lv: 3, clueLine: 0, clue: '1,000 pieces. People have time for about four.' },
    { lines: ['I said "see you tomorrow" on a Friday.', 'My colleague looked worried.', 'I think he came in.'], lv: 3, clueLine: 0, clue: 'It is Friday. Everybody has left the office and the feed.' },
    { lines: ['I took the slow lift.', 'It stopped at every floor.', 'Nobody was at any of them.'], lv: 3, clueLine: 0, clue: 'Slow. It is the wrong word for this feed.' },
    { lines: ['Tried to eat with my left hand.', 'The wall had some.', 'The wall is right-handed too.'], lv: 3, clueLine: 1, clue: 'The wall ate first. People lose their appetite a little.' },
    { lines: ['Packing for a two-day trip.', 'Eleven T-shirts.', 'Better safe than sorry.'], lv: 2, clueLine: 1, clue: 'Eleven T-shirts. People count to three and leave.' },
    { lines: ['A picture of my new passport picture.', 'I look like a witness.', 'That is normal, they said.'], lv: 2, clueLine: 1, clue: 'A witness who saw nothing. So did the readers.' },
    { lines: ['Rearranged my spices by height.', 'Salt is still first.', 'Congratulations to salt.'], lv: 2, clueLine: 1, clue: 'Salt wins again. There was no race.' },
    { lines: ['I am learning the recorder.', 'This is week 9.', 'I can now do the first half of a birthday.'], lv: 2, clueLine: 1, clue: 'Week 9 of the recorder. People block their ears.' },
    { lines: ['Update on my tea towel.', 'It is dry again.', 'More tomorrow.'], lv: 2, clueLine: 1, clue: 'Dry. Yes, the post too.' },
    { lines: ['My thoughts on doors.', 'Some open towards you.', 'Some do not.'], lv: 2, clueLine: 1, clue: 'Doors that open. Readers use one to leave.' },
    { lines: ['Went to a car park with a good view.', 'I do not have a car.', 'It was still open.'], lv: 2, clueLine: 1, clue: 'No car in a car park. Nobody parks here either.' },
    { lines: ['I timed how long the lights stay red.', '74 seconds.', 'I will check again on Thursday.'], lv: 2, clueLine: 1, clue: '74 seconds. Longer than anybody stayed.' },
    { lines: ['Behind the scenes of my breakfast.', 'Part 1: choosing the plate.', 'Parts 2 to 14 are coming.'], lv: 2, clueLine: 2, clue: 'Thirteen more parts about one breakfast. People mute him.' },
    { lines: ['My screen time is down 2 percent.', 'I took a screenshot of it.', 'Then I looked at it for a while.'], lv: 2, clueLine: 1, clue: 'A screenshot of screen time. People save theirs and go.' },
    { lines: ['Tried a new route to the shop.', 'It is the old route,', 'but on the other side of the road.'], lv: 2, clueLine: 1, clue: 'The old route. People have been here before.' },
    { lines: ['Sign up for my free newsletter!', 'It comes out every hour.', 'You cannot stop it.'], lv: 1, clueLine: 1, clue: 'Every hour! The unsubscribe button is the real star.' },
    { lines: ['I am now a certified certificate coach.', 'Ask me about certificates.', 'Certificates available.'], lv: 1, clueLine: 2, clue: 'More certificates. Zero buyers, all certified.' },
    { lines: ['Tag someone who needs a new carpet.', 'Then tag their neighbour.', 'Then buy a carpet.'], lv: 1, clueLine: 1, clue: 'The neighbour did not want to be tagged. Nor did anybody.' },
    { lines: ['My new song is out now!', 'It is eleven minutes long.', 'The first nine are me tuning the guitar.'], lv: 1, clueLine: 2, clue: 'Nine minutes of tuning. Nobody gets to the song.' },
    { lines: ['Why nobody tells you the truth about grout.', 'A thread.', 'Bring a snack.'], lv: 1, clueLine: 0, clue: 'The truth about grout. People were happy not to know.' },
    { lines: ['If I get 1,000 likes', 'I will tell you what I had for lunch.', 'If I get 2,000 I will not.'], lv: 1, clueLine: 1, clue: 'Lunch news, for 1,000 likes. It gets four.' },
    { lines: ['Dear followers, big changes are coming.', 'I moved my logo to the left.', 'Thank you for your patience.'], lv: 1, clueLine: 1, clue: 'The logo moved left. The readers left too.' },
    { lines: ['Watch me count to 10,000 live.', 'Starting now.', 'I lost count. Starting again.'], lv: 1, clueLine: 2, clue: 'He starts again every ten minutes. So nobody stays.' },
    { lines: ['My motivational quote of the day:', '"You are you."', 'Free to use. Please credit me.'], lv: 1, clueLine: 1, clue: '"You are you." People checked. It was true. They left.' },
    { lines: ['The moon followed me home.', 'It is in the garden now.', 'The space agency asked for my address, live on air.'], lv: 6, clueLine: 2, clue: 'Live on air. Every channel shows the garden tonight.' },
    { lines: ['I taught a crab to play the drums.', 'A world-famous band just fired their drummer.', 'The crab wants two tanks.'], lv: 6, clueLine: 1, clue: 'A band with 90 million fans needs a drummer. You do the sums.' },
    { lines: ['My umbrella opened and I flew to the next town.', 'It has a very nice library.', 'Three news helicopters are flying next to me.'], lv: 6, clueLine: 2, clue: 'Three helicopters with cameras. This goes round the world.' },
    { lines: ['The president\'s parrot moved in with me.', 'It knows a lot of things.', 'It talks in its sleep.'], lv: 6, clueLine: 0, clue: 'A parrot with state secrets. Nobody will sleep tonight.' },
    { lines: ['I dropped my sandwich into a volcano.', 'The volcano said thank you.', 'Scientists have cancelled their holidays.'], lv: 6, clueLine: 2, clue: 'All the scientists at once. They are writing about it in 40 languages.' },
    { lines: ['A whale swam up our river with a suitcase.', 'It asked for me by name, on every radio.', 'I have never met this whale.'], lv: 6, clueLine: 1, clue: 'On every radio. The whole country now knows the name.' },
    { lines: ['I am the only person who remembers Wednesday.', 'Everybody else goes from Tuesday to Thursday.', 'A film studio bought the rights this morning.'], lv: 6, clueLine: 2, clue: 'The studio has 200 million followers and no Wednesday.' },
    { lines: ['A football star landed in my soup.', 'He was very polite about it.', 'He finished the soup.'], lv: 6, clueLine: 0, clue: 'A football star. His fans will count the noodles.' },
    { lines: ['I woke up and my shadow had a hat.', 'I do not own a hat.', 'What is YOUR shadow wearing right now?'], lv: 5, clueLine: 2, clue: 'Everybody looks down at the floor. Then they answer.' },
    { lines: ['A door has appeared in my kitchen.', 'It has a sign: "Only one question".', 'What do you ask the door?'], lv: 5, clueLine: 2, clue: 'One question each. People will fight about the best one.' },
    { lines: ['You can swap jobs with any animal for a week.', 'The animal gets your boss.', 'Which animal, and will it be fired?'], lv: 5, clueLine: 2, clue: 'People tag their boss, then their cat. Many comments.' },
    { lines: ['Time stops for one hour, but only for you.', 'Nobody will ever know.', 'Be honest: what do you do?'], lv: 5, clueLine: 2, clue: '"Be honest" is what people cannot walk past.' },
    { lines: ['Your fridge can talk. What does it say about you?', 'Mine asked for a day off.', 'I gave it Sunday.'], lv: 5, clueLine: 0, clue: 'A question everybody can answer with one look in the kitchen.' },
    { lines: ['A pirate offers to buy your worst memory.', 'He pays in gold and does not ask twice.', 'Do you sell it?'], lv: 5, clueLine: 2, clue: 'Sell or keep. Half say yes, half say never, and all of them write.' },
    { lines: ['I found the button that ends all Mondays.', 'Should I press it?', 'It also ends all bakeries.'], lv: 5, clueLine: 1, clue: 'Mondays or bread. Every office has an opinion on this.' },
    { lines: ['A wizard turned my boss into a stapler.', 'He is much kinder now.', 'Who in your office would be which office thing?'], lv: 5, clueLine: 2, clue: 'People tag the whole office. The printer gets named twice.' },
    { lines: ['You may bring one dead person back for dinner.', 'They will be hungry and a bit confused.', 'Who, and what do you cook?'], lv: 5, clueLine: 2, clue: 'Who and what to cook: two questions, and both make people think.' },
    { lines: ['I have two noses since Tuesday.', 'One of them only smells rain.', 'Which extra body part would you take?'], lv: 5, clueLine: 2, clue: 'A silly choice with no wrong answer. They come in thousands.' },
    { lines: ['Every pigeon in the city works for one man.', 'Which one near you looks like the manager?', 'Mine wears a small tie.'], lv: 5, clueLine: 1, clue: 'People go outside to take a photo of their pigeon.' },
    { lines: ['The lift opened on a floor that does not exist.', 'There was a party.', 'Do you get out or stay in?'], lv: 5, clueLine: 2, clue: 'Out or in. The stay-in people and the get-out people do not agree.' },
    { lines: ['I sold my left sock to a museum.', 'It is called "Morning, Number Four".', 'What would the museum take from YOUR room?'], lv: 5, clueLine: 2, clue: 'Everybody looks around the room and finds something ugly.' },
    { lines: ['Aliens landed and they only want snacks.', 'What do you give them first?', 'One of them is already sick.'], lv: 5, clueLine: 1, clue: 'The snack fight. Every country thinks it has the answer.' },
    { lines: ['My clone went to work, and he was promoted.', 'I am proud and a bit angry.', 'What would your clone do better than you?'], lv: 5, clueLine: 2, clue: 'People tell on themselves, and their friends help.' },
    { lines: ['There is a dragon on our roof and he pays rent.', 'He is quiet, but the towels are never wet.', 'Would you live under the dragon?'], lv: 5, clueLine: 2, clue: 'Warm towels or no dragon. People choose a side at once.' },
    { lines: ['The king of the sea wrote me a letter.', 'It is about something I flushed in 2009.', 'What is the worst thing you ever flushed?'], lv: 5, clueLine: 2, clue: 'A shameful question. People love those with no name on them.' },
    { lines: ['If your life had a loading screen, what is the tip on it?', 'Mine says: "Try drinking water."', 'I skipped it.'], lv: 5, clueLine: 0, clue: 'One line about yourself. Easy to write, easy to share.' },
    { lines: ['My grandmother beat Death at cards.', 'He now has to do her shopping.', 'What game would you play against him?'], lv: 5, clueLine: 2, clue: 'Everybody thinks they have one game they never lose.' },
    { lines: ['A cloud came in through the window and sat down.', 'It rained on the sofa, then said sorry.', 'Would you let it stay the night?'], lv: 5, clueLine: 2, clue: 'Kind people say yes. People with a sofa say no. They argue.' },
    { lines: ['I can hear what dogs think now.', 'Which dog should I talk to first?', 'The one next door only thinks about Gary.'], lv: 5, clueLine: 1, clue: 'Everybody sends a photo of their dog and one question.' },
    { lines: ['A time traveller asked me for directions to 1987.', 'I told him to turn left at the bank.', 'Which year would you walk to?'], lv: 5, clueLine: 2, clue: 'A year is a short answer with a long story behind it.' },
    { lines: ['The devil offered me a deal for free parking.', 'Free parking, everywhere, for ever.', 'What would YOU sell your soul for?'], lv: 5, clueLine: 2, clue: 'People laugh, then answer, and the answers are very small.' },
    { lines: ['My teeth started a union.', 'What are their demands, do you think?', 'They have asked for less popcorn and a flag.'], lv: 5, clueLine: 1, clue: 'Write a demand for a tooth. Dentists join in too.' },
    { lines: ['You are invisible, but only on Thursdays.', 'Your clothes are not.', 'How do you spend your Thursday?'], lv: 5, clueLine: 2, clue: 'A free day with a catch. Everybody has a plan and a towel.' },
    { lines: ['My robot vacuum fell in love with the toaster.', 'They want a small wedding.', 'Who should cry first at the wedding?'], lv: 5, clueLine: 2, clue: 'A wedding needs guests. The whole kitchen gets a role.' },
    { lines: ['Pick one: teeth of wood or hair of grass?', 'My barber is now a gardener.', 'He is happy with both.'], lv: 5, clueLine: 0, clue: 'Two bad choices. That always starts a war.' },
    { lines: ['A bus stopped and all my old teachers were on it.', 'There was one free seat.', 'Do you get on?'], lv: 5, clueLine: 2, clue: 'Everybody has one teacher they would run from.' },
    { lines: ['My reflection left me for a better mirror.', 'I shave from memory now.', 'What would your reflection complain about?'], lv: 5, clueLine: 2, clue: 'An easy joke about yourself. People like to go first.' },
    { lines: ['I got a phone call from my own number.', 'It said: "Do not eat the fish."', 'Do you eat the fish?'], lv: 5, clueLine: 2, clue: 'Fish or no fish. Nobody trusts the other side.' },
    { lines: ['The last dinosaur works at our post office.', 'She is very good with stamps.', 'What would you ask her?'], lv: 5, clueLine: 2, clue: 'Children ask, parents type. That is two readers a post.' },
    { lines: ['I may bring one thing back from a dream.', 'What would you take out of yours?', 'Last night I got a wet horse.'], lv: 5, clueLine: 1, clue: 'Everybody had a dream. Now somebody finally asks.' },
    { lines: ['Gravity will be off on Sunday from 2 to 3.', 'Tie down the baby and the sofa.', 'What are you going to do?'], lv: 5, clueLine: 2, clue: 'One hour, one plan. The sofa people are worried.' },
    { lines: ['My house plant has written a book about me.', 'It is not a kind book.', 'What is chapter one of YOUR plant\'s book?'], lv: 5, clueLine: 2, clue: 'People look at a dry plant and feel guilty. Then they write.' },
    { lines: ['A genie gave me one wish and I sneezed.', 'I now own 400 tissues.', 'What was your most wasted chance?'], lv: 5, clueLine: 2, clue: 'A small sad story is easy to tell after a joke.' },
    { lines: ['All the clocks in town disagree since noon.', 'Mine says "soon".', 'What does yours say?'], lv: 5, clueLine: 2, clue: 'A photo of a clock takes two seconds. Everybody sends one.' },
    { lines: ['I am allowed to delete one sound from the world.', 'My finger is above the button.', 'Which sound goes?'], lv: 5, clueLine: 2, clue: 'Everybody hates one sound and thinks it is the same one.' },
    { lines: ['The sea has moved two streets closer.', 'It says it is only visiting.', 'What do you save from your flat first?'], lv: 5, clueLine: 2, clue: 'One thing to save. The answers are cats, then chargers.' },
    { lines: ['A bear is teaching my dance class.', 'Nobody has dared to miss a step.', 'Which animal would be the worst teacher?'], lv: 5, clueLine: 2, clue: 'Goose, everybody says goose. The goose people disagree.' },
    { lines: ['My name was sold by mistake.', 'I am "Kevin (used)" until Friday.', 'What name would you buy?'], lv: 5, clueLine: 2, clue: 'A new name for free. People try on five.' },
    { lines: ['You find a map of your own flat.', 'There is a room on it you have never seen.', 'Do you go and look?'], lv: 5, clueLine: 2, clue: '"No" and "I am already there" are both very good answers.' },
    { lines: ['My soup winked at me.', 'I winked back.', 'We are going to the cinema on Friday.'], lv: 4, clueLine: 1, clue: 'He winked back at a soup. People send this to a friend at once.' },
    { lines: ['The statue in the park asked me for the time.', 'I told him it was half past two.', 'He said: "Still?"'], lv: 4, clueLine: 2, clue: '"Still?" from a statue. That one word gets the laugh.' },
    { lines: ['I married a lighthouse.', 'She turns away from me every nine seconds.', 'We are working on it.'], lv: 4, clueLine: 1, clue: 'Every nine seconds. Couples send this to each other.' },
    { lines: ['A burglar broke in and cleaned my kitchen.', 'He left a note.', '"Buy a new sponge. Please."'], lv: 4, clueLine: 2, clue: 'A burglar who begs for a sponge. Everybody checks their own.' },
    { lines: ['My uncle was struck by lightning.', 'He is fine.', 'The kettle works when he holds it.'], lv: 4, clueLine: 2, clue: 'The uncle as a plug. Somebody asks for his number.' },
    { lines: ['The cows on our farm have formed a queue.', 'Nobody knows what is at the front.', 'My brother joined it.'], lv: 4, clueLine: 1, clue: 'Nobody knows what for, and people still want to join.' },
    { lines: ['I went back in time to fix one small thing.', 'I fixed it.', 'Why does everybody have a tail now?'], lv: 4, clueLine: 2, clue: 'A tail for everybody. The comments ask what colour.' },
    { lines: ['My smart fridge hired a lawyer.', 'I am not allowed near the cheese.', 'We meet in court on Monday.'], lv: 4, clueLine: 1, clue: 'Kept away from his own cheese by a fridge. It spreads on lunch breaks.' },
    { lines: ['The mountain moved during lunch.', 'It is smaller from this side.', 'It asked me not to say that.'], lv: 4, clueLine: 2, clue: 'A shy mountain. People want to be nice to it.' },
    { lines: ['I coughed and a small train came out.', 'It was on time.', 'The passengers clapped.'], lv: 4, clueLine: 2, clue: 'A train on time. That is the part nobody believes.' },
    { lines: ['My ghost flatmate moved out.', 'He said the place was too scary.', 'He meant my cooking.'], lv: 4, clueLine: 2, clue: 'A ghost afraid of dinner. People tag their flatmate.' },
    { lines: ['A bank robber stole only the pens.', 'He left the chains.', 'The bank is closed for sadness.'], lv: 4, clueLine: 1, clue: 'He left the chains. Everybody has fought one of those pens.' },
    { lines: ['I planted a light bulb.', 'It grew.', 'The neighbours asked me to turn off the tree.'], lv: 4, clueLine: 2, clue: 'Turn off the tree. That line gets sent around the building.' },
    { lines: ['My horoscope came true, word by word.', '"Today a goat will sign your contract."', 'He has nice handwriting.'], lv: 4, clueLine: 1, clue: 'A goat with a contract. Nobody scrolls past the goat.' },
    { lines: ['I was swallowed by a whale on Tuesday.', 'There is good internet in here.', 'Better than at home, to be honest.'], lv: 4, clueLine: 2, clue: 'Better than at home. Thousands agree and name their provider.' },
    { lines: ['The village clock struck thirteen.', 'So we all got one hour extra.', 'My father used his to be angry at the clock.'], lv: 4, clueLine: 1, clue: 'A free hour. Everybody wants to know which village.' },
    { lines: ['A swan delivered my parcel.', 'I had to sign with a feather.', 'He wants five stars or he comes back.'], lv: 4, clueLine: 2, clue: 'A swan that threatens you for stars. Too true to keep.' },
    { lines: ['My sister married a very tall snowman.', 'It was a short speech.', 'It was a warm day.'], lv: 4, clueLine: 2, clue: 'It was a warm day. You read it twice, then you send it.' },
    { lines: ['I opened a tin of peas and there was a king in it.', 'He is small, but he has rules.', 'I now ask before I use the spoon.'], lv: 4, clueLine: 2, clue: 'He has to ask for his own spoon. People love a small king.' },
    { lines: ['The mirror in the hotel was one minute late.', 'I saw myself come in after I left.', 'I looked tired.'], lv: 4, clueLine: 1, clue: 'He saw himself come in. People read it at night and regret it.' },
    { lines: ['A chicken crossed the road and asked me why.', 'I had no answer.', 'We have not spoken since.'], lv: 4, clueLine: 2, clue: 'The oldest joke, but now the chicken is asking.' },
    { lines: ['I found my childhood under the bed.', 'It was still playing.', 'It asked if I could come out too.'], lv: 4, clueLine: 2, clue: 'It asked if he could come out too. People need a minute.' },
    { lines: ['My tattoo went on holiday.', 'It sent me a postcard on my other arm.', 'The weather there is lovely.'], lv: 4, clueLine: 1, clue: 'A postcard on the other arm. Tattoo pages will take it.' },
    { lines: ['The volcano next door apologised for the noise.', 'It brought cake.', 'The cake was very well done.'], lv: 4, clueLine: 2, clue: 'A volcano that bakes. The joke is simple and warm.' },
    { lines: ['I beat a robot at hide and seek.', 'It is still counting.', 'It is at eleven billion.'], lv: 4, clueLine: 2, clue: 'Eleven billion and still counting. Someone will feel sorry for it.' },
    { lines: ['The dentist found a door behind my tooth.', 'He went in and has not come back.', 'I can taste his coffee.'], lv: 4, clueLine: 1, clue: 'A dentist lost inside a mouth. Nobody can stop reading.' },
    { lines: ['Our town elected a cactus.', 'It has kept every promise.', 'It made none.'], lv: 4, clueLine: 2, clue: 'It made none. People from ten countries say: ours too, please.' },
    { lines: ['I sneezed and swapped bodies with the bus driver.', 'We are both late now.', 'He drives better as me.'], lv: 4, clueLine: 1, clue: 'Both late. Everybody on a bus reads this on the bus.' },
    { lines: ['A cloud followed my boss for a whole week.', 'It rained only on his salads.', 'HR says this is allowed.'], lv: 4, clueLine: 2, clue: 'HR says it is allowed. Offices all over town share it.' },
    { lines: ['My grandfather keeps the wind in a jar.', 'He opened it once.', 'We found the shed in Portugal.'], lv: 4, clueLine: 2, clue: 'The shed in Portugal. Somebody in Portugal answers.' },
    { lines: ['The library book was angry with me.', 'It had waited nineteen years.', 'It read me out loud to the others.'], lv: 4, clueLine: 1, clue: 'Nineteen years late. Everybody has one book like that.' },
    { lines: ['I hired a knight to walk my dog.', 'He writes a report every evening.', '"The beast defeated a bin."'], lv: 4, clueLine: 2, clue: 'The beast defeated a bin. Dog people share this all night.' },
    { lines: ['My left hand got its own flat.', 'It visits on weekends.', 'It waves.'], lv: 4, clueLine: 2, clue: 'It waves. Two words, and people send it to their mother.' },
    { lines: ['The ocean returned my ring after ten years.', 'A crab was wearing it.', 'I did not have the heart to ask.'], lv: 4, clueLine: 1, clue: 'A crab wearing the ring. Everybody asks if they are happy.' },
    { lines: ['I am being haunted by a very shy ghost.', 'He opens the door, sees me, and leaves.', 'Yesterday he left biscuits.'], lv: 4, clueLine: 2, clue: 'The biscuits. Now the whole internet wants this ghost.' },
    { lines: ['The scarecrow resigned.', 'He said the birds are his friends now.', 'They carried him home.'], lv: 4, clueLine: 2, clue: 'They carried him home. Adults cry, birds clap.' },
    { lines: ['A shark joined our swimming class.', 'He is a beginner.', 'Everybody else got much faster.'], lv: 4, clueLine: 1, clue: 'A shark who is a beginner. The next line writes itself.' },
    { lines: ['I put on my grandfather\'s coat.', 'His voice came out of the pocket.', '"Take a scarf."'], lv: 4, clueLine: 2, clue: 'Take a scarf. Everybody hears their own grandfather.' },
    { lines: ['The post office lost my house.', 'They say it was not the right size.', 'I can collect it on Monday, with a form.'], lv: 4, clueLine: 2, clue: 'A form to get your house back. Everybody has met that form.' },
    { lines: ['My clone and I had an argument.', 'We both walked out of the same door.', 'We are still stuck in it.'], lv: 4, clueLine: 1, clue: 'Stuck in one door. Somebody will draw this.' },
    { lines: ['There is a tiny office in my beard.', 'They have meetings at nine.', 'One of them wants to talk about my shampoo.'], lv: 4, clueLine: 2, clue: 'A complaint about shampoo. Men with beards take it badly.' },
    { lines: ['A magician cut me in half at a party.', 'He left early.', 'My legs are having a better evening.'], lv: 4, clueLine: 2, clue: 'My legs are having a better evening. That goes on T-shirts.' },
    { lines: ['The tooth fairy sent me a bill.', 'She says I was paid too much in 1994.', 'There is interest.'], lv: 4, clueLine: 1, clue: 'A bill from the tooth fairy. Tax people laugh loudest.' },
    { lines: ['I crashed into a parallel world.', 'Everything is the same.', 'But here my mother likes my hair.'], lv: 4, clueLine: 2, clue: 'His mother likes his hair. Now everybody wants to go there.' },
    { lines: ['Our snail won the race.', 'The other runners stopped to say hello to it.', 'Everybody was very happy with this.'], lv: 4, clueLine: 2, clue: 'Everyone was happy. That is rare here, so people keep it.' },
    { lines: ['I bought a second-hand submarine.', 'There was somebody still in it.', 'He thinks it is 1962.'], lv: 4, clueLine: 1, clue: 'A man still inside. The comments want him to stay.' },
    { lines: ['The rain fell up today.', 'The fish were surprised.', 'The birds asked for an umbrella.'], lv: 4, clueLine: 2, clue: 'Birds under umbrellas. Somebody draws it within the hour.' },
    { lines: ['I had a staring contest with a painting.', 'I lost.', 'She winked and nobody believes me.'], lv: 4, clueLine: 2, clue: 'The painting winked. Half believe it, half want the address.' },
    { lines: ['My calculator refuses to do sevens.', 'It says seven knows what it did.', 'My taxes are now very strange.'], lv: 4, clueLine: 1, clue: 'Seven knows what it did. Children repeat it all day.' },
    { lines: ['A giant moved in upstairs.', 'He takes off one shoe at eleven.', 'I have waited for the other one since March.'], lv: 4, clueLine: 2, clue: 'Waiting for the other shoe since March. Anyone with neighbours sends it.' },
    { lines: ['The museum put me in a glass box.', 'I had only stood still for a moment.', 'People like me. I have a rope now.'], lv: 4, clueLine: 1, clue: 'He stood still and became art. Tired people feel seen.' },
    { lines: ['My dog read my diary.', 'He put it back exactly where it was.', 'He is extra nice to me now.'], lv: 4, clueLine: 2, clue: 'Extra nice to me now. Dog people have to sit down.' },
    { lines: ['The Loch Ness monster sold me her flat.', 'It has a lot of water damage.', 'She said I would see it in the photos. I did not.'], lv: 4, clueLine: 2, clue: 'A monster who is bad in photos. The joke needs three seconds.' },
    { lines: ['I trained an army of ducks.', 'They only know the word "left".', 'We have been going round the lake for days.'], lv: 4, clueLine: 1, clue: 'Ducks that only turn left. The video in your head is enough.' },
    { lines: ['The witch gave me a love potion.', 'I spilled it on the bus.', 'The bus waits for me now.'], lv: 4, clueLine: 2, clue: 'A bus that waits for you. The dream of every commuter.' },
    { lines: ['A tree fell in the forest.', 'I was there.', 'It said "ow", very quietly.'], lv: 4, clueLine: 2, clue: 'It said "ow". An old question finally has an answer.' },
    { lines: ['My phone and I agreed to see other people.', 'It is with a teenager now.', 'It never sleeps, but it looks happy.'], lv: 4, clueLine: 1, clue: 'It is with a teenager. Parents share this one.' },
    { lines: ['I asked the sea for a sign.', 'It gave me a road sign.', '"Slippery when wet."'], lv: 4, clueLine: 2, clue: 'Slippery when wet, says the sea. Short, silly, shared.' },
    { lines: ['A statue of me appeared in a town I never visited.', 'They would not say why.', 'They hugged me and closed the shops.'], lv: 4, clueLine: 2, clue: 'They closed the shops for him. Everybody has a theory.' },
    { lines: ['I found the end of the rainbow.', 'There is a small man there, and he is moving out.', 'The rent went up.'], lv: 4, clueLine: 1, clue: 'Even the rainbow is too expensive. Every tenant shares it.' },
    { lines: ['Our school bus is a tame rhino.', 'He knows all our names.', 'He cries on the last day of term.'], lv: 4, clueLine: 2, clue: 'He cries on the last day. Teachers send it to teachers.' },
    { lines: ['I can fly.', 'Only four centimetres.', 'And only on carpet.'], lv: 3, clueLine: 2, clue: 'Only on carpet. People looked, nodded and moved on.' },
    { lines: ['My cat is a wizard.', 'His only spell makes things slightly warm.', 'He uses it on himself.'], lv: 3, clueLine: 1, clue: 'Slightly warm. That is what a cat does anyway.' },
    { lines: ['I met the king of the spoons.', 'He has eleven spoons.', 'We talked about spoons.'], lv: 3, clueLine: 2, clue: 'A talk about spoons. The readers left before the forks.' },
    { lines: ['A portal opened in our bathroom.', 'It leads to our other bathroom.', 'It saves some time.'], lv: 3, clueLine: 1, clue: 'From bathroom to bathroom. It is useful, and that is the problem.' },
    { lines: ['I was abducted by aliens for a day.', 'They showed me their slides.', 'There were 90 slides.'], lv: 3, clueLine: 2, clue: '90 slides. Even the one who was there fell asleep.' },
    { lines: ['My hair turned into spaghetti.', 'It is overcooked.', 'My comb has given up.'], lv: 3, clueLine: 1, clue: 'Overcooked. People were a little hungry, then not.' },
    { lines: ['I found a treasure chest at the beach.', 'It was full of smaller chests.', 'I am on number six.'], lv: 3, clueLine: 2, clue: 'Number six, and still no treasure. Nobody waits for seven.' },
    { lines: ['The ghost in our house is called Brian.', 'He mostly checks if the windows are closed.', 'They are.'], lv: 3, clueLine: 1, clue: 'He checks windows. A ghost with that job is just a neighbour.' },
    { lines: ['I learned to speak with ants.', 'They only talk about work.', 'There is a lot of work.'], lv: 3, clueLine: 2, clue: 'Only work. People read this to forget about work.' },
    { lines: ['A vampire moved into flat 6B.', 'He is mostly on the phone with his bank.', 'He has a nice voice.'], lv: 3, clueLine: 1, clue: 'On the phone with his bank. Not what people want from a vampire.' },
    { lines: ['I invented a new colour.', 'You can only see it with your eyes closed.', 'I cannot post a photo.'], lv: 3, clueLine: 2, clue: 'No photo. People do not stop for a colour they cannot see.' },
    { lines: ['My sandwich is haunted.', 'It moans when I use mustard.', 'I use butter now.'], lv: 3, clueLine: 1, clue: 'He stopped using mustard. So the story stops too.' },
    { lines: ['A mermaid works at our town hall.', 'You need a number to see her.', 'Mine is 418.'], lv: 3, clueLine: 2, clue: '418 people in front. The readers did not take a number.' },
    { lines: ['My umbrella only works indoors.', 'It is very good there.', 'I bought a raincoat.'], lv: 3, clueLine: 1, clue: 'Very good indoors. The joke is over by the second line.' },
    { lines: ['I woke up as a table.', 'It was a quiet morning.', 'Someone put a cup on me.'], lv: 3, clueLine: 2, clue: 'A cup. That is the best thing that happens to a table.' },
    { lines: ['The dragon in my cellar is on a diet.', 'He eats one biscuit a day.', 'He weighs four tons.'], lv: 3, clueLine: 1, clue: 'A dragon with one biscuit. No fire, no viewers.' },
    { lines: ['I beat gravity for one second.', 'I was very high up.', 'On a chair.'], lv: 3, clueLine: 2, clue: 'On a chair. People had hoped for a roof.' },
    { lines: ['My grandmother is secretly a spy.', 'Her code name is "Grandmother".', 'I should not say more.'], lv: 3, clueLine: 1, clue: 'The code name is the same. Nobody was fooled, nobody stayed.' },
    { lines: ['A genie lives in my rice cooker.', 'He can only grant rice.', 'We have a lot of rice.'], lv: 3, clueLine: 2, clue: 'Only rice. People have rice at home already.' },
    { lines: ['I raced a snail to the shop.', 'It was close.', 'We both forgot the milk.'], lv: 3, clueLine: 1, clue: 'It was close. That says more about him than the snail.' },
    { lines: ['The moon sent me an invoice.', 'It is for light used since 2011.', 'I asked for a copy.'], lv: 3, clueLine: 2, clue: 'He asked for a copy. The most exciting letter ends in paperwork.' },
    { lines: ['My left shoe can predict the weather.', 'It is right about yesterday.', 'I still wear it.'], lv: 3, clueLine: 1, clue: 'It is right about yesterday. So is everybody.' },
    { lines: ['I have trained a fly.', 'It sits.', 'It would have done that anyway.'], lv: 3, clueLine: 2, clue: 'It would have done it anyway. The readers noticed.' },
    { lines: ['I bought a haunted lamp.', 'It turns off when I leave the room.', 'It saves power.'], lv: 3, clueLine: 1, clue: 'A ghost that saves power. Useful, not scary.' },
    { lines: ['There is a troll under our bridge.', 'He asks everybody a riddle.', 'It is always the same riddle.'], lv: 3, clueLine: 2, clue: 'Always the same riddle. The town knows it by heart.' },
    { lines: ['A cannonball landed in my garden.', 'It was from 1806, so it was late.', 'I put a flower on it.'], lv: 3, clueLine: 1, clue: 'He put a flower on it and that was all. No bang.' },
    { lines: ['I can talk to my past self on the phone.', 'He never picks up.', 'I remember that. I was busy.'], lv: 3, clueLine: 2, clue: 'He never picks up. A call with nobody has no listeners.' },
    { lines: ['The clouds spelled my name.', 'They spelled it wrong.', 'It was somebody else\'s name.'], lv: 3, clueLine: 1, clue: 'It was another name. So it was just some clouds.' },
    { lines: ['My plant learned to walk.', 'It walked to the other window.', 'It is happy there.'], lv: 3, clueLine: 2, clue: 'To the other window. The whole trip was one metre.' },
    { lines: ['I am a werewolf, but only a little.', 'My eyebrows get longer.', 'I have an appointment on full moons.'], lv: 3, clueLine: 1, clue: 'The eyebrows. Everybody has an uncle like that.' },
    { lines: ['The robot uprising started in our office.', 'It is about the chairs.', 'They do not even sit.'], lv: 3, clueLine: 2, clue: 'They want chairs and do not sit. People shrug and stand up.' },
    { lines: ['I swam with a sea monster.', 'He mostly floats.', 'So do I now.'], lv: 3, clueLine: 1, clue: 'He mostly floats. A log also does that.' },
    { lines: ['I dug a hole to the other side of the world.', 'It took six years.', 'It was raining there.'], lv: 3, clueLine: 2, clue: 'Six years for rain. People close the hole and go on.' },
    { lines: ['Our lift is alive.', 'It is very tired on Mondays.', 'We take the stairs to be kind.'], lv: 3, clueLine: 1, clue: 'A tired lift. The readers were tired as well.' },
    { lines: ['I was crowned king of a small island.', 'My people are 40 seagulls.', 'They did not come.'], lv: 3, clueLine: 2, clue: 'They did not come. Neither did the readers.' },
    { lines: ['My tea leaves showed me the future.', 'There is more tea in it.', 'I had another cup.'], lv: 3, clueLine: 1, clue: 'More tea. The future did not surprise anybody.' },
    { lines: ['A knight challenged me in the car park.', 'We could not find a space.', 'He is still driving around.'], lv: 3, clueLine: 2, clue: 'Still driving around. The fight never starts.' },
    { lines: ['I found a dinosaur egg.', 'It is a stone.', 'I keep it warm, to be safe.'], lv: 3, clueLine: 1, clue: 'It is a stone. He said it himself in line two.' },
    { lines: ['My voice left without me.', 'It went to a karaoke bar.', 'It sang one song and came home.'], lv: 3, clueLine: 2, clue: 'One song and home. The adventure was over by ten.' },
    { lines: ['The desert called me.', 'It was a wrong number.', 'We talked for a while anyway.'], lv: 3, clueLine: 1, clue: 'A wrong number. So the story is not for us either.' },
    { lines: ['I raised a wolf as a dog.', 'He now works in insurance.', 'He is good with forms.'], lv: 3, clueLine: 2, clue: 'Good with forms. There it lost the last reader.' },
    { lines: ['There is a second sun behind my house.', 'It is the garage light.', 'I turned it off.'], lv: 3, clueLine: 1, clue: 'It is the garage light. People had their sunglasses ready.' },
    { lines: ['A fairy offered me three wishes.', 'I asked for time to think.', 'She will be back in March.'], lv: 3, clueLine: 2, clue: 'Back in March. Nobody waits until March for a post.' },
    { lines: ['The famous monster of our lake has a stall.', 'He sells his own postcards.', 'They are a bit wet.'], lv: 3, clueLine: 1, clue: 'Postcards of himself. A monster who sells is only a shop.' },
    { lines: ['I had dinner with my own skeleton.', 'He did not eat much.', 'We split the bill.'], lv: 3, clueLine: 2, clue: 'They split the bill. A very normal end for a skeleton.' },
    { lines: ['My balloon took me above the clouds.', 'There is nothing there.', 'I took a photo of the nothing.'], lv: 3, clueLine: 2, clue: 'A photo of nothing. It got nothing.' },
    { lines: ['I looked at a wall for an hour.', 'The wall is white.', 'I will look at another one tomorrow.'], lv: 2, clueLine: 1, clue: 'The wall is white. The post is finished before it starts.' },
    { lines: ['I weighed all my spoons.', 'They are all 41 grams.', 'One is 42.'], lv: 2, clueLine: 2, clue: 'One gram. That was the exciting part.' },
    { lines: ['A detailed report on my left knee.', 'It bends.', 'More on Friday.'], lv: 2, clueLine: 0, clue: 'A report on a knee. Even his doctor scrolled.' },
    { lines: ['I have a time machine.', 'It goes forward at normal speed.', 'I am in it now.'], lv: 2, clueLine: 1, clue: 'Normal speed. That is called waiting.' },
    { lines: ['I made a list of all my lists.', 'There are nine.', 'Now there are ten.'], lv: 2, clueLine: 2, clue: 'Now there are ten. Nobody asks for the eleventh.' },
    { lines: ['I met a man who has seen every door in town.', 'He described them.', 'Some are brown.'], lv: 2, clueLine: 1, clue: 'He described them all. The readers used the nearest door.' },
    { lines: ['My robot can only say "maybe".', 'I asked it if it is broken.', 'You know what it said.'], lv: 2, clueLine: 2, clue: 'You know it already. So there was no reason to read it.' },
    { lines: ['Here are the results of my napkin test.', 'Napkin B is also fine.', 'Thank you to the napkins.'], lv: 2, clueLine: 0, clue: 'A napkin test. The napkins were more excited.' },
    { lines: ['I was a cloud in my last life.', 'Nothing happened.', 'It was quite long.'], lv: 2, clueLine: 1, clue: 'Nothing happened. He says it himself.' },
    { lines: ['I taught my goldfish to swim.', 'It took one second.', 'I think it knew already.'], lv: 2, clueLine: 2, clue: 'It knew already. So did the readers.' },
    { lines: ['My new hobby is waiting.', 'I am still waiting for the good part.', 'Join me.'], lv: 2, clueLine: 1, clue: 'No good part yet. He was honest, and it cost him.' },
    { lines: ['All the numbers between 6 and 8.', '7.', 'That is my post for today.'], lv: 2, clueLine: 0, clue: 'A post with one number. Many people already have a 7.' },
    { lines: ['I put a hat on a stone.', 'The stone looks good.', 'It does not know.'], lv: 2, clueLine: 2, clue: 'It does not know. Neither do the people who scrolled by.' },
    { lines: ['I invented a silent alarm clock.', 'I do not know if it works.', 'I was asleep.'], lv: 2, clueLine: 1, clue: 'Nobody knows if it works. Nobody asked either.' },
    { lines: ['The ghost of a tax officer lives here.', 'He is friendly.', 'He explained form 12 to me.'], lv: 2, clueLine: 2, clue: 'Form 12. People ran, but not from the ghost.' },
    { lines: ['I am building a boat out of soap.', 'It is getting smaller.', 'I will keep you informed.'], lv: 2, clueLine: 1, clue: 'Smaller every day, and so is the audience.' },
    { lines: ['Update number 14 on my candle.', 'It is a bit shorter.', 'The candle is fine with it.'], lv: 2, clueLine: 0, clue: 'Number 14. Nobody read the first thirteen.' },
    { lines: ['I asked a horse for advice.', 'He looked at me.', 'I will think about it.'], lv: 2, clueLine: 2, clue: 'There was no advice. People had hoped for a talking horse.' },
    { lines: ['My invisible friend has moved away.', 'I did not notice at first.', 'He sends invisible letters.'], lv: 2, clueLine: 1, clue: 'He did not notice. That is how much it matters.' },
    { lines: ['I painted my bathroom grey.', 'It was grey before.', 'It is a different grey.'], lv: 2, clueLine: 2, clue: 'A different grey. Two people can see it, and both are painters.' },
    { lines: ['My wizard hat arrived.', 'It is the wrong size.', 'I sent it back.'], lv: 2, clueLine: 1, clue: 'The wrong size. So there was no magic, only a parcel.' },
    { lines: ['Sounds my fridge made this week, part one.', '"Hmmm."', 'Part two is also "hmmm".'], lv: 2, clueLine: 0, clue: 'A fridge, part one. The word "part" was enough.' },
    { lines: ['I walked round the world in my flat.', 'It took four years.', 'The view was mostly the sofa.'], lv: 2, clueLine: 2, clue: 'The sofa, for four years. Even the sofa was bored.' },
    { lines: ['I found the world\'s second oldest biscuit.', 'The oldest one is in the same box.', 'They look alike.'], lv: 2, clueLine: 1, clue: 'They look the same. Two old biscuits are not news.' },
    { lines: ['A sorcerer turned me into myself.', 'I feel the same.', 'He has no refunds.'], lv: 2, clueLine: 2, clue: 'Nothing changed. That is the whole trick.' },
    { lines: ['Today I followed a leaf.', 'It did not go far.', 'We rested.'], lv: 2, clueLine: 1, clue: 'It did not go far. The readers went further.' },
    { lines: ['My thoughts on the letter Q.', 'It needs U.', 'That is all for now.'], lv: 2, clueLine: 0, clue: 'Thoughts on a letter. There are 25 more, and people are afraid.' },
    { lines: ['A giant squid lives in my bathtub.', 'It is asleep.', 'It has been asleep since 2018.'], lv: 2, clueLine: 2, clue: 'Asleep since 2018. Wake us up when it wakes up.' },
    { lines: ['I started a club for people who stand still.', 'We meet anywhere.', 'Nobody has arrived yet.'], lv: 2, clueLine: 1, clue: 'They meet anywhere, so nobody knows where. Nobody came.' },
    { lines: ['I counted the holes in my cheese.', 'Fourteen.', 'Yesterday it was fourteen too.'], lv: 2, clueLine: 2, clue: 'The same as yesterday. The cheese is not even trying.' },
    { lines: ['The oracle spoke to me at last.', 'She said "hello".', 'I said "hello" back.'], lv: 2, clueLine: 1, clue: '"Hello." People expected at least one war.' },
    { lines: ['My review of the number 40 bus stop.', 'It is where the bus stops.', 'Three stars.'], lv: 2, clueLine: 0, clue: 'A review of a bus stop. People only stop there for the bus.' },
    { lines: ['I climbed the smallest mountain in the world.', 'I was careful.', 'I stepped off it again.'], lv: 2, clueLine: 2, clue: 'He stepped off it. The way down was one step.' },
    { lines: ['My twin and I look exactly the same.', 'I have not met him.', 'I just think so.'], lv: 2, clueLine: 1, clue: 'He never met him. So there is nothing to see.' },
    { lines: ['I left a cup of water on the moon.', 'I mean in the moonlight.', 'The cup is fine.'], lv: 2, clueLine: 2, clue: 'The cup is fine. And the big story became a cup.' },
    { lines: ['There was a mystery in our street.', 'It was the wind.', 'Case closed.'], lv: 2, clueLine: 1, clue: 'It was the wind. The case took four words.' },
    { lines: ['A short history of my doormat.', 'It came in 2016.', 'It has not left.'], lv: 2, clueLine: 0, clue: 'The history of a doormat. People walk over it, as usual.' },
    { lines: ['I shook hands with a lobster.', 'It was formal.', 'We have nothing in common.'], lv: 2, clueLine: 2, clue: 'Nothing in common. The lobster had said it first.' },
    { lines: ['My superpower is knowing when toast is ready.', 'It pops up.', 'I am always right.'], lv: 2, clueLine: 1, clue: 'It pops up. Everybody has this power.' },
    { lines: ['I had a dream about an email.', 'I answered it.', 'It was about another email.'], lv: 2, clueLine: 2, clue: 'An email about an email. People have enough of those.' },
    { lines: ['The devil came for my soul.', 'He had left his pen at home.', 'He will try again next week.'], lv: 2, clueLine: 1, clue: 'He forgot his pen. The end of the world is late.' },
    { lines: ['Learn to breathe like a billionaire.', 'In this course you breathe in and out.', 'Early price ends in four minutes.'], lv: 1, clueLine: 2, clue: '"Ends in four minutes." It has said that since April.' },
    { lines: ['I am selling the fog.', 'You have to collect it yourself.', 'No returns.'], lv: 1, clueLine: 1, clue: 'Collect the fog yourself. The buyers could not find it.' },
    { lines: ['Follow me for daily facts about gravel.', 'Gravel is small stones.', 'Fact two is for members.'], lv: 1, clueLine: 2, clue: 'Members only, for gravel. It has no members.' },
    { lines: ['Hello, I am a prince with a problem.', 'Send me one shoe and I send you two back.', 'Any size.'], lv: 1, clueLine: 1, clue: 'One shoe now, two later. People kept their shoes.' },
    { lines: ['My band is playing tonight!', 'It is a silent band.', 'Tickets are sold by a man in a blue coat.'], lv: 1, clueLine: 2, clue: 'A man in a blue coat, somewhere. No ticket was sold.' },
    { lines: ['Vote for my lamp!', 'It is in a lamp competition, please register first.', 'Use a real email.'], lv: 1, clueLine: 1, clue: 'Please register first. For a lamp. Nobody did.' },
    { lines: ['I have written 700 songs about parking.', 'Here is number one.', 'It goes on for the length of the parking.'], lv: 1, clueLine: 2, clue: 'As long as the parking. Listeners drove away.' },
    { lines: ['SPONSORED: a stone that listens.', 'It listens to everything.', 'It has not said anything about it.'], lv: 1, clueLine: 0, clue: 'It says "sponsored". The thumb was faster than the stone.' },
    { lines: ['Join my army of positive people.', 'We smile at buildings.', 'Please bring your own building.'], lv: 1, clueLine: 2, clue: 'Bring your own building. The army is still one man.' },
    { lines: ['New video: I read the rules of a car park.', 'Part one of nine.', 'Turn on notifications.'], lv: 1, clueLine: 1, clue: 'Part one of nine. Eight more reasons to leave.' },
    { lines: ['I am giving away one free wish.', 'To win, tag 50 people.', 'And a notary.'], lv: 1, clueLine: 2, clue: '50 people and a notary. Nobody has that many friends.' },
    { lines: ['My book about nothing is out.', 'It has 900 pages.', 'There is a second book.'], lv: 1, clueLine: 1, clue: '900 pages of nothing. And then a second book.' },
    { lines: ['BREAKING NEWS from my balcony.', 'There is no news.', 'Stay with us.'], lv: 1, clueLine: 2, clue: '"Stay with us." They did not.' },
    { lines: ['Dear algorithm,', 'please show this to everybody.', 'Yours, a friend.'], lv: 1, clueLine: 0, clue: 'He wrote to the algorithm. It does not read.' },
    { lines: ['I can make you famous.', 'I have done it for one person.', 'He asked me not to say who.'], lv: 1, clueLine: 2, clue: 'One famous person and nobody may know who. Good luck.' },
    { lines: ['Magic beans for sale.', 'They are normal beans, but I believe in them.', 'Bulk only.'], lv: 1, clueLine: 1, clue: 'Normal beans. He said it before the price.' },
    { lines: ['Please welcome my 14th account.', 'The others are fine.', 'Follow all of them for the full story.'], lv: 1, clueLine: 2, clue: 'Fourteen accounts for one story. People follow zero.' },
    { lines: ['You will not believe number six!', 'Numbers one to five are not ready.', 'Come back soon.'], lv: 1, clueLine: 1, clue: 'One to five are missing. So nobody believed six.' },
    { lines: ['I am a life coach for ghosts.', 'The first session is free.', 'You must be a ghost.'], lv: 1, clueLine: 2, clue: 'You must be a ghost. That removes most of the readers.' },
    { lines: ['Rent my shadow for parties.', 'It cannot come without me.', 'I do not like parties.'], lv: 1, clueLine: 1, clue: 'It comes with him, and he hates parties. No bookings.' },
    { lines: ['Subscribe to my weekly weather of last week.', 'There was rain.', 'I was right again.'], lv: 1, clueLine: 0, clue: 'The weather of last week. It is free everywhere, it was outside.' },
    { lines: ['Exclusive interview with a potato.', 'I asked eleven questions.', 'The answers are behind a paywall.'], lv: 1, clueLine: 2, clue: 'Pay to hear a potato say nothing. People said nothing too.' },
    { lines: ['My startup delivers yesterday\'s lunch.', 'Today you order, yesterday it was warm.', 'We look for investors.'], lv: 1, clueLine: 1, clue: 'It was warm yesterday. The investors had eaten.' },
    { lines: ['Take my personality test!', 'Are you a chair or a table?', 'Everybody is a chair.'], lv: 1, clueLine: 2, clue: 'Everybody is a chair. No reason to take it.' },
    { lines: ['I will be silent for 24 hours for charity.', 'I will post every hour about it.', 'Hour one: silent.'], lv: 1, clueLine: 1, clue: 'Silent, but a post every hour. People muted the silence.' },
    { lines: ['The secret of happiness is in this video.', 'The video is 11 hours long.', 'It is near the end.'], lv: 1, clueLine: 2, clue: 'Near the end of 11 hours. People stay a little unhappy.' },
    { lines: ['Copy and paste this or the moon will fall.', 'My cousin did not do it.', 'He is fine, but still.'], lv: 1, clueLine: 0, clue: 'Copy and paste. People have let the moon fall since 2009.' },
    { lines: ['I offer flying lessons.', 'I cannot fly yet, so we learn together.', 'Bring a pillow.'], lv: 1, clueLine: 1, clue: 'The teacher cannot fly. Nobody brought a pillow.' },
    { lines: ['Our new logo took two years.', 'It is a dot.', 'The old dot is still for sale.'], lv: 1, clueLine: 2, clue: 'A new dot and an old dot. Nobody can tell which is on sale.' },
    { lines: ['Do not open this post!', 'It is about my new lamp shop.', 'Now you are here, look around.'], lv: 1, clueLine: 1, clue: 'A lamp shop. The trick worked once, for a second.' },
    { lines: ['I am 90 percent of the way to 10 followers.', 'Help me get there.', 'My mother will follow when she finds the button.'], lv: 1, clueLine: 2, clue: 'Even his mother is not there yet.' },
    { lines: ['Turn your sadness into a candle!', 'You send sadness, I send a candle.', 'Postage is on you.'], lv: 1, clueLine: 1, clue: 'Send sadness by post. The post office said no.' },
    { lines: ['Today my page is seven days old.', 'Please sing.', 'I will wait.'], lv: 1, clueLine: 2, clue: 'He waits for people to sing. It is very quiet.' }
  ],

  skills: {
    instinct: { name: 'Market Instinct', cost: [60, 160, 380, 800, 1500], what: [
      'You only see what the analysts say. They are mostly guessing.',
      'The analyst ratings go away. You see the chance each company rises tomorrow, usually within ±18%.',
      'Clearer. Usually within ±13%.',
      'Sharp. Usually within ±8%.',
      'Very sharp. Usually within ±4%.',
      'Your gut is as sharp as it gets. Odds, not certainty.'] },
    nerve: { name: 'Nerve', cost: [80, 180, 350, 800, 1500], what: [
      'Max 40% of your worth in one stock. THR: 5%.',
      'Max 55% in one stock. THR: 10%.',
      'Max 70% in one stock. THR: 20%.',
      'Max 80%, THR 30%. Unlocks SHORT: earn when a price falls.',
      'Max 90% in one stock. THR: 40%.',
      'Max 100%, THR 50%. No seatbelt.'] },
    tongue: { name: 'Silver Tongue', cost: [50, 120, 260, 500, 900], what: [
      'You pay what they ask.',
      'Rent -10%. New event choices.',
      'Rent -18%. More event choices.',
      'Rent -26%. All event choices.',
      'Rent -34%.',
      'Rent -42%. The landlord thanks you.'] }
  },

  missions: [
    { id: 'first', name: 'Buy your first share', reward: 50 },
    { id: 'p100', name: 'Make your first $100 trading profit', reward: 120 },
    { id: 'rent', name: 'Pay rent on time', reward: 100 },
    { id: 'hold', name: 'Hold a losing stock one more day', reward: 80 },
    { id: 'three', name: 'Own 3 different stocks at once', reward: 80 },
    { id: 'predict', name: 'Predict THR: up or down', reward: 150 },
    { id: 'clue', name: 'Find a clue hidden in a post', reward: 150 },
    { id: 'streak', name: 'Make a profit 3 days in a row', reward: 240 },
    { id: 'short', name: 'Profit from a short', reward: 400 },
    { id: 'debt', name: 'Clear the whole debt', reward: 0 }
  ],
  // Chapter 2. Three are open at a time, in this order.
  // ch = opens in that chapter, and the money grows with what you have built.
  missions2: [
    { id: 'plan', name: 'Make your first investment at the bank', reward: 60 },
    { id: 'pass', name: 'Pass the bank test', reward: 150 },
    { id: 'w5', name: 'Be worth $5,000', reward: 200 },
    { id: 'meal', name: 'Have food brought to your door', reward: 10, ch: 2 },
    { id: 'desk', name: 'Win 2% in one day at the bank', reward: 150 },
    { id: 'lab', name: 'Get into the research room', reward: 150 },
    { id: 'ride', name: 'Buy your first vehicle', reward: 30, ch: 2 },
    { id: 'run5', name: 'Make a profit 5 days in a row', reward: 250 },
    { id: 'key', name: 'Get the keys to your first home', reward: 300 },
    { id: 'idx', name: 'Win a bet on the whole market', reward: 30, ch: 2 },
    { id: 'chair', name: 'Meet the chairman of the bank', reward: 300 },
    { id: 'rank', name: 'Be promoted at the bank', reward: 400 },
    { id: 'box', name: 'Open a mystery box at Glimmer Labs', reward: 20, ch: 3 },
    { id: 'pal', name: 'Get the phone number of a professional', reward: 30, ch: 3 },
    { id: 'w50', name: 'Be worth $50,000', reward: 600 },
    { id: 'let', name: 'Rent out a home', reward: 40, ch: 3 },
    { id: 'eye', name: 'Hire the detective', reward: 30, ch: 4 },
    { id: 'free', name: 'Own a home with no loan left', reward: 800 },
    { id: 'fund', name: 'Put money in your own portfolio', reward: 40, ch: 3 },
    { id: 'aaa', name: 'Reach a credit grade of AAA', reward: 40, ch: 4 },
    { id: 'top1', name: 'Finish a bank day in 1st place', reward: 50, ch: 5 },
    { id: 'ten', name: 'Guess THR right 10 times', reward: 40, ch: 5 },
    { id: 'ball', name: 'Ask the crystal ball at Glimmer Labs', reward: 30, ch: 5 },
    { id: 'peak', name: 'Live on the Peak', reward: 2000 },
    { id: 'cars', name: 'Own 3 vehicles at once', reward: 40, ch: 6 },
    { id: 'night', name: 'Make $1,000,000 in one night', reward: 50, ch: 7 },
    { id: 'co1', name: 'Start your own company', reward: 40, ch: 8 },
    { id: 'hag', name: 'Talk a buyer into a higher price', reward: 30, ch: 8 },
    { id: 'gain', name: 'Get more out of a company than you put in', reward: 50, ch: 8 },
    { id: 'lets2', name: 'Rent out 2 homes at the same time', reward: 40, ch: 9 },
    { id: 'ach', name: 'Have 20 achievements', reward: 50, ch: 9 },
    { id: 'w500', name: 'Be worth $500,000,000', reward: 60, ch: 10 }
  ],

  /* Daily missions fill the list once the missions above run low. New ones every morning.
     night = checked when the day ends. Rewards grow like event money. The rules are in engine.js. */
  // Homes for sale, cheapest first. price in dollars. down = smallest down payment. Buying the first one is the goal of chapter 2.
  homes: [
    { id: 'walkup', name: 'Old walk-up', price: 30000, down: 0.1, pays: 180, has: ['cook', 'bath'], text: 'Third floor, no lift. Big window, new floor. A bit closer to work.' },
    { id: 'sea', name: 'Sea view flat', price: 120000, down: 0.2, pays: 120, has: ['cook', 'tv', 'air', 'bath'], text: 'White walls and nothing but water outside the window.' },
    { id: 'peak', name: 'Peak penthouse', price: 500000, down: 0.3, pays: 60, has: ['bar', 'tv', 'piano', 'pool', 'bath'], text: 'The whole city below you. Comes with a pool, a piano and a golden bull nobody asked for.' }
  ],
  // Achievements: no money in them. hidden = a joke or a surprise: the list only shows a lock until you have it.
  achievements: [
    { id: 'free', name: 'Debt? What debt?', text: 'Pay off all your debt.' },
    { id: 'million', name: 'Seven figures', text: 'Be worth $1,000,000.' },
    { id: 'hundred', name: 'The tax office knows your name', text: 'Be worth $100,000,000.' },
    { id: 'billion', name: 'Too many zeros', text: 'Be worth $1,000,000,000.' },
    { id: 'home', name: 'My own front door', text: 'Buy a home.' },
    { id: 'peak', name: 'Look down on everybody', text: 'Live in the Peak penthouse.' },
    { id: 'lets', name: 'You are the landlord now', text: 'Rent out two homes at the same time.' },
    { id: 'badge', name: 'Staff only? That is me', text: 'Pass the bank test.' },
    { id: 'head', name: 'Boss of the floor', text: 'Become Head trader.' },
    { id: 'first', name: 'Best of a hundred', text: 'Finish a bank shift in 1st place, with a profit.' },
    { id: 'perfect', name: 'Twelve out of twelve', text: 'Win all 12 bets in one bank shift: 3 stocks, 4 hours.' },
    { id: 'five', name: 'Five in a row', text: 'Make money trading five nights in a row.' },
    { id: 'oracle', name: 'THR whisperer', text: 'Guess THR right 10 times.' },
    { id: 'gossip', name: 'Knows everybody', text: 'Hear the numbers of all three tipsters in one day.' },
    { id: 'wheels', name: 'No more walking', text: 'Buy your first vehicle.' },
    { id: 'garage', name: 'Where do I park?', text: 'Own every vehicle at once.' },
    { id: 'wrong', name: 'Human reverse signal', text: 'You lost all 12 bets in one shift. Do the opposite and you are a genius.', hidden: true },
    { id: 'blown', name: 'It cannot go any higher', text: 'It went higher. Your short closed itself.', hidden: true },
    { id: 'penny', name: 'Rich in experience', text: 'You had less than $1 in cash.', hidden: true },
    { id: 'ouch', name: 'There goes a mansion', text: 'You lost over $1,000,000 in one night.', hidden: true },
    { id: 'hungry', name: 'Charts for dinner', text: 'You let yourself get to 0% full.', hidden: true },
    { id: 'bun', name: 'A multimillionaire orders a bun', text: 'Worth over $10,000,000, and you had the cheapest dish delivered.', hidden: true },
    { id: 'sofa', name: 'The rider knows your name', text: 'You ordered delivery 10 times. The cafe is over there.', hidden: true },
    { id: 'scoot', name: 'Penthouse, plastic scooter', text: 'You live on the Peak and ride a Zapp scooter.', hidden: true },
    { id: 'parked', name: 'Bought it, cannot feed it', text: 'You could not pay the maintenance.', hidden: true },
    { id: 'regret', name: 'Test drive', text: 'You bought a vehicle and sold it the same day, for half.', hidden: true },
    { id: 'fall', name: 'The lift also goes down', text: 'The bank demoted you.', hidden: true },
    { id: 'dark', name: 'Romantic, or broke?', text: 'You spent 3 nights in a row without electricity.', hidden: true },
    { id: 'lazy', name: 'Professional lie-down', text: 'You did no trade and no work for 7 days in a row.', hidden: true },
    { id: 'eights', name: 'Lucky number', text: 'Your cash was all 8s.', hidden: true },
    { id: 'switch', name: 'Make up your mind', text: 'You switched light and dark mode 10 times.', hidden: true }
  ],
  // Things to ride. price and fee in dollars, fee every 7 days. faster = times as fast as walking: a way that takes 10 seconds on foot takes 8 on the scooter, 1 in the gold car.
  // Clothes. Only how you look. hue: the colour it starts with, and you may change it for free. Without it the colour is fixed.
  hues: ['#ffc93b', '#e2433f', '#3a86c8', '#3fa66a', '#8a4fd0', '#f2f2ee', '#39404f', '#f28ab2'],
  wear: [
    { id: 'hoodie', slot: 'top', name: 'Hoodie', price: 0, hue: 0, text: 'The one you came in.' },
    { id: 'tee', slot: 'top', name: 'T-shirt', price: 150, hue: 5, text: 'Short sleeves. Long days.' },
    { id: 'shirt', slot: 'top', name: 'Shirt and tie', price: 1200, hue: 5, text: 'Says "I have a meeting". You have a chair.' },
    { id: 'hawaii', slot: 'top', name: 'Holiday shirt', price: 4000, hue: 1, text: 'You are not on holiday. Nobody has to know.' },
    { id: 'leather', slot: 'top', name: 'Leather jacket', price: 18000, hue: 6, text: 'Creaks when you check your phone.' },
    { id: 'suit', slot: 'top', name: 'Tailored suit', price: 75000, hue: 6, text: 'Measured three times. Paid for once.' },
    { id: 'gold', slot: 'top', name: 'Gold suit', price: 2000000, text: 'Visible from the bank. Visible from space.' },
    { id: 'cap', slot: 'hat', name: 'Cap', price: 200, hue: 1, text: 'Keeps the sun off your losses.' },
    { id: 'beanie', slot: 'hat', name: 'Wool hat', price: 450, hue: 3, text: 'Warm head, cool decisions.' },
    { id: 'straw', slot: 'hat', name: 'Straw hat', price: 2500, text: 'Goes with a boat. You have no boat.' },
    { id: 'topper', slot: 'hat', name: 'Top hat', price: 40000, text: 'For people who say "indeed".' },
    { id: 'crown', slot: 'hat', name: 'Crown', price: 5000000, text: 'No country included.' },
    { id: 'specs', slot: 'ext', name: 'Round glasses', price: 300, text: 'You look 10% smarter. You are not.' },
    { id: 'scarf', slot: 'ext', name: 'Scarf', price: 900, hue: 1, text: 'Knitted by somebody patient.' },
    { id: 'shades', slot: 'ext', name: 'Sunglasses', price: 3500, text: 'Nobody can see you check the price again.' },
    { id: 'phones', slot: 'ext', name: 'Headphones', price: 9000, text: 'They play nothing. It is quieter that way.' },
    { id: 'chain', slot: 'ext', name: 'Gold chain', price: 250000, text: 'Heavy. So was the bill.' }
  ],
  rides: [
    { id: 'zapp', kind: 'scooter', name: 'Zapp scooter', price: 800, fee: 20, faster: 10 / 8, text: 'By Zapp Scooters, the ZAP on your screen. The battery "gets warm".' },
    { id: 'moped', kind: 'motor', name: 'Delivery moped', price: 4000, fee: 80, faster: 10 / 6.5, text: 'Still smells of somebody else\'s lunch.' },
    { id: 'hatch', kind: 'car', name: 'Second-hand small car', price: 15000, fee: 300, faster: 10 / 5, text: 'One careful owner, then four others.' },
    { id: 'bike', kind: 'motor', name: 'Street motorcycle', price: 40000, fee: 800, faster: 10 / 4.5, text: 'Loud enough to wake the landlord.' },
    { id: 'sports', kind: 'car', name: 'Red sports car', price: 150000, fee: 7500, faster: 10 / 3, text: 'No roof, two seats, no room for shopping.' },
    { id: 'racer', kind: 'motor', name: 'Racing motorcycle', price: 600000, fee: 12000, faster: 10 / 2, text: 'Built for a race track. You go to the cafe on it.' },
    { id: 'hyper', kind: 'car', name: 'Gold hypercar', price: 5000000, fee: 100000, faster: 10 / 1, text: 'The bank was already close. Now it is closer.' }
  ],
  // The bank desk. start in cents. right = how often that person's tip is true.
  desk: {
    sources: [{ name: 'Research desk', right: 0.74 }, { name: 'Toby, the printer guy', right: 0.58 }, { name: "Jasper, the boss's nephew", right: 0.36 }],
    ranks: ['Trainee trader', 'Junior trader', 'Trader', 'Senior trader', 'Team lead', 'Deputy head trader', 'Head trader'],
    stocks: [
      { t: 'TEA', name: 'Iced Lemon Tea Group', start: 1880,
        up: ['Hottest week of the year. Every table orders iced lemon tea.', 'TEA will supply 300 school canteens.', 'A singer posted a cup of TEA. The queue goes around the block.'],
        down: ['Lemon prices doubled overnight.', 'TEA forgot to pay for its ice.', 'A rival sells the same tea for half.'] },
      { t: 'LIFT', name: 'Old Block Lifts', start: 6400,
        up: ['The city will pay for lifts in 2,000 old blocks.', 'LIFT won the airport contract.', 'LIFT finished a job early. Nobody can explain it.'],
        down: ['A lift stopped between floors. The chairman was inside.', 'LIFT engineers walked out. By the stairs.', 'The biggest LIFT order is late again.'] },
      { t: 'DIM', name: 'Midnight Dim Sum', start: 3250,
        up: ['DIM opens 40 shops next to night bus stops.', 'DIM frozen buns sold out in an hour.', 'A food guide gave DIM its first star.'],
        down: ['DIM made its buns smaller. People counted.', 'The big steamer broke. No buns for two days.', 'Health inspectors are eating at DIM. Slowly.'] }
    ]
  },
  // Investment plans, open once the debt is cleared. p = chance to win. win and lose = share of the money.
  // Each has its own use. Deposit: sure, and the only one you can break early. Bond: a bit more, with a small risk. Go-for-it: most, and it can hurt.
  // The portfolio pays a little less on average, but it is never locked and has no limit. was = [win, lose] of plans signed before this.
  plans: [
    { id: 'deposit', name: 'Fixed deposit', days: 7, p: 1, win: 0.1, lose: 0, was: [0.2, 0] },
    { id: 'bond', name: 'Bond fund', days: 7, p: 0.8, win: 0.2, lose: -0.08, was: [0.35, -0.1] },
    { id: 'gamble', name: 'Go-for-it fund', days: 7, p: 0.55, win: 0.9, lose: -0.4, was: [1.5, -0.4] }
  ],
  // Food. at = where you get it. price in dollars. fill = how much it fills you: 20 is one day. Dear meals show up as you get richer.
  food: [
    { id: 'noodles', at: 'cook', name: 'Instant noodles, two eggs', price: 5, fill: 30 },
    { id: 'steak', at: 'cook', name: 'Steak and red wine', price: 60, fill: 60, gain: { fit: 1 } },
    { id: 'lobster', at: 'cook', name: 'Lobster dinner for one', price: 600, fill: 90, gain: { fit: 2 } },
    { id: 'chef', at: 'cook', name: 'A private chef cooks tonight', price: 6000, fill: 130, gain: { fit: 4 } },
    { id: 'star', at: 'cook', name: 'A three-star kitchen moves in', price: 60000, fill: 180, gain: { fit: 9 } },
    { id: 'bun', at: 'cafe', name: 'Pineapple bun and milk tea', price: 6, fill: 25 },
    { id: 'egg', at: 'cafe', name: 'Luncheon meat and egg noodles', price: 9, fill: 40 },
    { id: 'pork', at: 'cafe', name: 'Roast pork rice', price: 14, fill: 60 },
    { id: 'secret', at: 'cafe', name: 'The dish that is not on the menu', price: 500, fill: 90, gain: { charm: 1 } },
    { id: 'abalone', at: 'cafe', name: 'Whole abalone set', price: 5000, fill: 130, gain: { charm: 3 } },
    { id: 'book', at: 'cafe', name: 'Book the whole cafe for your colleagues', price: 50000, fill: 180, gain: { charm: 10 } },
    { id: 'tea', at: 'bar', name: 'Iced lemon tea and peanuts', price: 8, fill: 20 },
    { id: 'mix', at: 'bar', name: 'Cocktail and a small burger', price: 80, fill: 45 },
    { id: 'whisky', at: 'bar', name: 'Old whisky and wagyu', price: 800, fill: 80, gain: { calm: 1 } },
    { id: 'wine', at: 'bar', name: 'Wine from the year you were born', price: 8000, fill: 130, gain: { calm: 3 } },
    { id: 'cellar', at: 'bar', name: 'The best bottle in the city', price: 80000, fill: 180, gain: { calm: 9 } }
  ],
  // What you become by doing things at home. by = the things that train it.
  traits: {
    fit: { name: 'Fitness', by: ['pool'] }, charm: { name: 'Elegance', by: ['piano'] }, calm: { name: 'Calm', by: ['bath', 'tv', 'air', 'bar'] }
  },
  // week = [usual, spread] of a whole week with dividends, measured from the game's own nights. The portfolio page shows it.
  // The portfolio. pays = dividend a day. move = [usual, spread] a day; index and tech follow the prices of this game.
  funds: [
    { id: 'bond', name: 'Bond ETF', text: 'Hardly moves. Pays well.', pays: 0.009, move: [0.0005, 0.003], week: [0.067, 0.008] },
    { id: 'reit', name: 'Property ETF', text: 'Flats and offices. Moves a little.', pays: 0.009, move: [0.001, 0.015], week: [0.07, 0.041] },
    { id: 'index', name: 'Market ETF', text: 'Follows the market index, and grows a little on top.', pays: 0.004, grow: 0.004, week: [0.104, 0.094] },
    { id: 'tech', name: 'Tech ETF', text: 'Half ZAP, half GLM. Grows fastest, no dividend, wild swings.', pays: 0, grow: 0.01, week: [0.197, 0.352] }
  ],
  mixes: [
    { id: 'calm', name: 'Cautious', mix: [60, 30, 10, 0] },
    { id: 'mid', name: 'Balanced', mix: [30, 30, 30, 10] },
    { id: 'bold', name: 'Aggressive', mix: [0, 10, 40, 50] }
  ],
  daily: [
    { id: 'buy', name: 'Buy any stock today', reward: 15 },
    { id: 'gain', name: 'Sell something for a gain today', reward: 25 },
    { id: 'repay', name: 'Pay back ${100} of your debt today', reward: 30 },
    { id: 'predict', name: 'Guess THR right tonight', reward: 25, night: true },
    { id: 'profit', name: 'Make a profit tonight', reward: 25, night: true },
    { id: 'three', name: 'Own 3 different stocks tonight', reward: 20, night: true },
    { id: 'safe', name: 'End the day with enough cash for rent', reward: 15, night: true },
    { id: 'calm', name: 'Do not buy or sell today', reward: 15, night: true },
    { id: 'zap', name: 'Earn money on ZAP tonight', reward: 30, night: true },
    { id: 'short', name: 'Earn money on a short tonight', reward: 35, night: true },
    // Only while you are in debt: small steps that teach the game
    { id: 'guess', name: 'Guess THR, right or wrong', reward: 15, debt: true },
    { id: 'news', name: 'Read the news and buy or short that stock', reward: 20, debt: true },
    // free = only after the debt
    { id: 'clue', name: 'Find the clue in the THR post today', reward: 20 },
    { id: 'glm', name: 'Earn money on GLM tonight', reward: 30, night: true },
    { id: 'brd', name: 'Earn money on BRD tonight', reward: 30, night: true },
    { id: 'two', name: 'Earn money on 2 different stocks tonight', reward: 30, night: true },
    { id: 'shift', name: 'End a bank shift with a profit today', reward: 25, free: true },
    { id: 'meal', name: 'Eat something you picked yourself today', reward: 10, night: true, free: true, old: true },
    { id: 'body', name: 'Relax at home today: pool, piano or bath', reward: 15, night: true, free: true, old: true },
    { id: 'bet', name: 'Earn money on a market bet tonight', reward: 30, night: true, free: true },
    { id: 'work', name: 'Take a shift at the cafe', reward: 20, debt: true },
    // life = everyday things, in three kinds. Two different kinds come every day. old = no longer given out, only in older saves
    { id: 'eat-bun', life: 'food', name: 'Cafe: eat a pineapple bun with milk tea', reward: 10, free: true },
    { id: 'eat-egg', life: 'food', name: 'Cafe: eat luncheon meat and egg noodles', reward: 10, free: true },
    { id: 'eat-pork', life: 'food', name: 'Cafe: eat roast pork rice', reward: 10, free: true },
    { id: 'eat-secret', life: 'food', name: 'Cafe: order the dish that is not on the menu', reward: 15, free: true },
    { id: 'eat-abalone', life: 'food', name: 'Cafe: eat a whole abalone set', reward: 20, free: true },
    { id: 'eat-noodles', life: 'food', name: 'Kitchen: cook noodles with two eggs', reward: 10, free: true },
    { id: 'eat-steak', life: 'food', name: 'Kitchen: have steak and red wine', reward: 10, free: true },
    { id: 'eat-lobster', life: 'food', name: 'Kitchen: have lobster for one', reward: 15, free: true },
    { id: 'eat-tea', life: 'food', name: 'Your bar: iced lemon tea and peanuts', reward: 10, free: true },
    { id: 'eat-mix', life: 'food', name: 'Your bar: a cocktail and a small burger', reward: 10, free: true },
    { id: 'order', life: 'food', name: 'Have food delivered today', reward: 10, free: true },
    { id: 'full', life: 'food', name: 'Go to bed at least 80% full', reward: 10, free: true, night: true },
    { id: 'use-pool', life: 'do', name: 'Swim in your pool', reward: 15, free: true },
    { id: 'use-piano', life: 'do', name: 'Play the piano', reward: 15, free: true },
    { id: 'use-bath', life: 'do', name: 'Take a hot bath', reward: 10, free: true },
    { id: 'use-tv', life: 'do', name: 'Watch some TV', reward: 10, free: true },
    { id: 'use-air', life: 'do', name: 'Get some air on the balcony', reward: 10, free: true },
    { id: 'spirit', life: 'do', name: 'Go to bed with 80 spirit or more', reward: 10, free: true, night: true },
    { id: 'talk-street', life: 'talk', name: 'Chat with a regular at the cafe', reward: 10, free: true },
    { id: 'talk-agent', life: 'talk', name: 'Chat with the agent at the flats shop', reward: 10, free: true },
    { id: 'talk-boss', life: 'talk', name: 'Chat with the bank manager', reward: 10, free: true },
    { id: 'talk-mate', life: 'talk', name: 'Find Toby or Jasper at the bank', reward: 15, free: true },
    { id: 'talk-chair', life: 'talk', name: 'Say hello to Mr Kwok, the chairman', reward: 15, free: true },
    { id: 'talk-glm', life: 'talk', name: 'Chat with a scientist at Glimmer Labs', reward: 10, free: true }
  ]
};

if (typeof module !== 'undefined') module.exports = SG_CONTENT;
