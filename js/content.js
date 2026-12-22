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
      { label: 'Ask how to be happy', out: [{ w: 1, text: 'He thinks until the last stop.' }] }] }
  ],

  /* TEST DATA. Fictional posts, simulated viewers.
     low/high = viewer range. clueLine = which line hides the clue (null = none).
     vibe = what a normal reader would guess. Used only by the balance simulation. */
  posts: [
    { lines: ['Made pasta.', 'It was fine.', 'Rate my fork.'], low: 60, high: 150, vibe: 'low', clueLine: null },
    { lines: ['Day 214 of posting every day.', 'My mum is still my top fan.', 'She told her whole book club about me.'], low: 90, high: 190, vibe: 'mid', clueLine: 2, clue: 'The book club has nine members. Two own phones.' },
    { lines: ['I taught my dog to file taxes.', 'He owes money.', 'An old classmate with a pet page just texted "omg".'], low: 9000, high: 20000, viral: true, vibe: 'high', clueLine: 2, clue: 'That pet page has 4 million followers. It reposts at night.' },
    { lines: ['BIG NEWS TOMORROW!!!', 'You are NOT ready.', '(it is 3:40 am, I cannot sleep)'], low: 50, high: 110, vibe: 'high', clueLine: 2, clue: '3:40 am. Almost nobody is awake to see this.' },
    { lines: ['Quick photo of the sky.', 'No filter.', 'Sent it to the weather show, like every week.'], low: 3000, high: 7000, viral: true, vibe: 'low', clueLine: 2, clue: 'This week the weather show said yes. It airs tonight.' },
    { lines: ['Unpopular opinion:', 'cereal is a cold soup.', 'Fight me in the replies.'], low: 320, high: 500, vibe: 'high', clueLine: null },
    { lines: ['10 things I learned from failing.', 'Number 4 is also failing.', 'Link is broken, will fix later.'], low: 70, high: 160, vibe: 'high', clueLine: 2, clue: 'A broken link. People leave. They do not come back.' },
    { lines: ['I cut my own hair.', 'Here is the before.', 'There will be no after.'], low: 280, high: 480, vibe: 'high', clueLine: null },
    { lines: ['New upload time: lunch break.', 'Hello to everyone hiding in the toilets.', 'I see you. Not literally.'], low: 250, high: 420, vibe: 'mid', clueLine: 0, clue: 'Lunch break. Everyone is on their phone.' },
    { lines: ['It is raining.', 'My neighbour is playing the trumpet again.', 'He is getting worse.'], low: 130, high: 260, vibe: 'mid', clueLine: null },
    { lines: ['New shoes.', 'They squeak.', 'Everyone in the library knows my name now.'], low: 100, high: 220, vibe: 'mid', clueLine: null },
    { lines: ['I ranked every bench on campus.', 'Bench 7 is a crime.', 'Part 1 of 9.'], low: 80, high: 170, vibe: 'high', clueLine: 2, clue: 'Part 1 of 9. People wait for part 9.' },
    { lines: ['Lost my keys.', 'Found them.', 'They were in my hand.'], low: 140, high: 300, vibe: 'mid', clueLine: null },
    { lines: ['My first video with sound.', 'Sorry about the sound.', 'The student radio asked to play it.'], low: 330, high: 500, vibe: 'mid', clueLine: 2, clue: 'Student radio plays in every canteen at noon.' },
    { lines: ['Does anyone else fold socks?', 'Asking for a friend.', 'The friend is me.'], low: 150, high: 320, vibe: 'mid', clueLine: null },
    { lines: ['HUGE GIVEAWAY!!!', 'The prize is a hug.', 'Terms and conditions apply.'], low: 60, high: 140, vibe: 'high', clueLine: 1, clue: 'The prize is a hug. People scroll on.' },
    { lines: ['Three-minute soup.', 'It took forty.', 'I am not sorry.'], low: 70, high: 160, vibe: 'low', clueLine: null },
    { lines: ['I said "you too" to the waiter.', 'He said enjoy your meal.', 'I have moved cities.'], low: 300, high: 480, vibe: 'high', clueLine: null },
    { lines: ['A pigeon stole my lunch.', 'I respect it.', 'A news van stopped to film the pigeon.'], low: 4000, high: 11000, viral: true, vibe: 'mid', clueLine: 2, clue: 'The news van is live tonight. The pigeon is the lead story.' },
    { lines: ['Reading a book today.', 'Page 4.', 'Still page 4.'], low: 55, high: 130, vibe: 'low', clueLine: null },
    { lines: ['Things my landlord calls "charming":', 'the smell, the stairs, the second smell.', 'Tag your landlord.'], low: 340, high: 500, vibe: 'high', clueLine: 2, clue: 'Everyone has a landlord. Everyone is tagging.' },
    { lines: ['Good morning.', 'That is the post.', 'Good night.'], low: 90, high: 200, vibe: 'low', clueLine: null },
    { lines: ['Tried the gym.', 'The gym won.', 'See you next year.'], low: 180, high: 340, vibe: 'mid', clueLine: null },
    { lines: ['Big match tonight, so here is my cat.', 'She does not follow football.', 'Neither do I.'], low: 50, high: 120, vibe: 'mid', clueLine: 0, clue: 'Big match tonight. Nobody is on their phone.' },
    { lines: ['I learned one magic trick.', 'I cannot undo it.', 'Send help and a ladder.'], low: 310, high: 490, vibe: 'high', clueLine: null },
    { lines: ['My plant died.', 'It had a good week.', 'Please respect our privacy.'], low: 160, high: 310, vibe: 'mid', clueLine: null },
    { lines: ['Exam week.', 'I made a study plan.', 'The plan is beautiful. I have learned nothing.'], low: 280, high: 460, vibe: 'mid', clueLine: 0, clue: 'Exam week. The whole campus is avoiding work.' },
    { lines: ['Posting from the bus.', 'The Wi-Fi is one bar.', 'The photo did not load.'], low: 55, high: 125, vibe: 'mid', clueLine: 2, clue: 'No photo. Just a grey box.' },
    { lines: ['I tried to whistle.', 'A dog came.', 'It is mine now, I think.'], low: 220, high: 400, vibe: 'high', clueLine: null },
    { lines: ['Day off.', 'I did nothing.', 'I did it very well.'], low: 110, high: 240, vibe: 'low', clueLine: null }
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
    { id: 'debt', name: 'Clear the $10,000 debt', reward: 0 }
  ],
  // Chapter 2. Three are open at a time, in this order.
  missions2: [
    { id: 'plan', name: 'Make your first investment at the bank', reward: 60 },
    { id: 'pass', name: 'Pass the bank test', reward: 150 },
    { id: 'w5', name: 'Be worth $5,000', reward: 200 },
    { id: 'desk', name: 'Win 2% in one day at the bank', reward: 150 },
    { id: 'lab', name: 'Get into the research room', reward: 150 },
    { id: 'run5', name: 'Make a profit 5 days in a row', reward: 250 },
    { id: 'key', name: 'Get the keys to your first home', reward: 300 },
    { id: 'chair', name: 'Meet the chairman of the bank', reward: 300 },
    { id: 'rank', name: 'Be promoted at the bank', reward: 400 },
    { id: 'w50', name: 'Be worth $50,000', reward: 600 },
    { id: 'free', name: 'Own a home with no loan left', reward: 800 },
    { id: 'peak', name: 'Live on the Peak', reward: 2000 }
  ],

  /* Daily missions fill the list once the missions above run low. New ones every morning.
     night = checked when the day ends. Rewards grow like event money. The rules are in engine.js. */
  // Homes for sale, cheapest first. price in dollars. down = smallest down payment. Buying the first one is the goal of chapter 2.
  homes: [
    { id: 'walkup', name: 'Old walk-up', price: 30000, down: 0.1, pays: 180, has: ['cook', 'bath'], text: 'Third floor, no lift. Big window, new floor. A bit closer to work.' },
    { id: 'sea', name: 'Sea view flat', price: 120000, down: 0.2, pays: 120, has: ['cook', 'tv', 'air', 'bath'], text: 'White walls and nothing but water outside the window.' },
    { id: 'peak', name: 'Peak penthouse', price: 500000, down: 0.3, pays: 60, has: ['bar', 'tv', 'piano', 'pool', 'bath'], text: 'The whole city below you. Comes with a pool, a car and a golden bull nobody asked for.' }
  ],
  // The bank desk. start in cents. right = how often that person's tip is true.
  desk: {
    sources: [{ name: 'Research desk', right: 0.74 }, { name: 'The printer guy', right: 0.58 }, { name: "The boss's nephew", right: 0.36 }],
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
  plans: [
    { id: 'deposit', name: 'Fixed deposit', days: 7, p: 1, win: 0.2, lose: 0 },
    { id: 'bond', name: 'Bond fund', days: 7, p: 0.8, win: 0.35, lose: -0.1 },
    { id: 'gamble', name: 'Go-for-it fund', days: 7, p: 0.55, win: 1.5, lose: -0.4 }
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
    { id: 'news', name: 'Read the news and buy or short that stock', reward: 20, debt: true }
  ]
};

if (typeof module !== 'undefined') module.exports = SG_CONTENT;
