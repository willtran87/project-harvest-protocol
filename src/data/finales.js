// @ts-check
// Mission finales (boss-fights): the five missions without a boss end on theirbiggest fight, announced as the last one.
// When the mission's own objective is complete, the win waits (game/finale.js): the mission's mini-boss leaves its post and
// drops in near you, with a squad on the bigger missions (elite-led on m3 and m6; a plain crew on m2 and m7, whose finales ran long) (its leader gets the mid-boss kit, miniboss.js
// attachMid via formations.js); once they are down, the mission ends. If its mini-boss has already been seen off, the squad
// alone is the finale. Each mini-boss is the lesson for the next boss (data/minibosses.js), so the finale rehearses it.
// No imports. Pairs are [market, war]; the market half never uses a combat word (tests/naming-audit.mjs).
//   call   seconds between the announcement and the arrival (frames for the squad are asked for at the start of the mission)
//   squad  [[kind, n]] arriving with it (template `tpl`, formations.js); [] = the mini-boss alone (mission 1 stays gentle)
//   hpK    the mini-boss comes to the finale with at most this share of its hull (it fights beside a squad here)
export const FINALES = {
  m1: {
    call: 3, hpK: 0.7, tpl: 'line', squad: [], fallback: [['x_grunt', 1], ['grunt', 2]],
    banner: ['Last guest of the morning: the Greeter wants a word!', 'FINAL CONTACT // THE DOORMAN IS COMING TO YOU'],
    tabs: ['Tabs: "One more and the shift is done. Step off its long lunge, then give it a piece of your mind while it gets its breath back."', 'T.A.B.S.: FINAL CONTACT. SIDESTEP THE LUNGE, PUNISH THE RECOVERY. DROP IT AND THE SECTOR IS CLEAR.'],
    goal: ['Last guest: send the Greeter home', 'FINAL: DOWN THE DOORMAN'],
    done: ['That was the last of the breakfast rush!', 'FINAL CONTACT DOWN // SECTOR CLEAR'],
  },
  m2: {
    // (squad: the least a line squad holds; fewer and formations.js fills it up)
    call: 3, hpK: 0.55, tpl: 'line', squad: [['grunt', 1], ['flak', 1]], fallback: [['x_grunt', 1], ['flak', 1], ['grunt', 1]],
    banner: ['Mister Poppins has come for the last delivery, and brought a crew!', 'FINAL CONTACT // GATECRASHER INBOUND WITH ESCORT'],
    tabs: ['Tabs: "Last stop. When the poppers fan out, stand in a clear slice between them. Its crew leader rallies them, so see to the leader."', 'T.A.B.S.: FINAL CONTACT. STAND IN THE GAPS OF THE FAN. DROP THE SQUAD LEADER FIRST.'],
    goal: ['Last stop: see off Mister Poppins and crew', 'FINAL: DOWN THE GATECRASHER AND ESCORT'],
    done: ['Every parcel delivered, every guest home!', 'FINAL CONTACT DOWN // DELIVERY ROUTE SECURE'],
  },
  m3: {
    call: 3, hpK: 0.45, tpl: 'line', squad: [['x_grunt', 1], ['grunt', 1]], fallback: [['x_grunt', 1], ['sniper', 1], ['grunt', 2]],
    banner: ['The Sommelier wants the last word, and a table of friends!', 'FINAL CONTACT // LONG LANCE INBOUND WITH ESCORT'],
    tabs: ['Tabs: "Last table. When its long line goes white, get something solid between you. Its friends follow their host: start there."', 'T.A.B.S.: FINAL CONTACT. BREAK LINE OF SIGHT ON THE LANCE. DROP THE SQUAD LEADER FIRST.'],
    goal: ['Last table: see off the Sommelier and friends', 'FINAL: DOWN THE LONG LANCE AND ESCORT'],
    done: ['The festival tables are all yours!', 'FINAL CONTACT DOWN // POSITIONS HELD'],
  },
  m6: {
    call: 3, hpK: 0.6, tpl: 'line', squad: [['x_grunt', 1], ['grunt', 1], ['flak', 1]], fallback: [['x_grunt', 1], ['flak', 2], ['grunt', 2]],
    banner: ['The Egg Baron cuts you off at the last stall, with a crowd!', 'FINAL CONTACT // RAINMAKER INBOUND WITH ESCORT'],
    tabs: ['Tabs: "Last stall. Its eggs land in a ring first, then the middle: stay in, then step out. Its crowd leader keeps them together."', 'T.A.B.S.: FINAL CONTACT. RING FIRST, THEN CENTRE: IN, THEN OUT. DROP THE SQUAD LEADER FIRST.'],
    goal: ['Last stall: see off the Egg Baron and crowd', 'FINAL: DOWN THE RAINMAKER AND ESCORT'],
    done: ['The whole bazaar has gone quiet. Lovely!', 'FINAL CONTACT DOWN // PURSUIT COMPLETE'],
  },
  m7: {
    call: 3, hpK: 1, tpl: 'line', squad: [['grunt', 1], ['flak', 1]], fallback: [['x_grunt', 1], ['flak', 1], ['grunt', 1]],
    banner: ['Auntie Chili wants the float for herself, and brought a crowd!', 'FINAL CONTACT // CINDER SAINT INBOUND WITH ESCORT'],
    tabs: ['Tabs: "Last turn of the parade. Step round the side of her burn; afterwards she has to cool down, and that is your moment."', 'T.A.B.S.: FINAL CONTACT. LEAVE THE CONE SIDEWAYS, PUNISH WHILE IT VENTS. DROP THE SQUAD LEADER FIRST.'],
    goal: ['Last turn: see off Auntie Chili and crowd', 'FINAL: DOWN THE CINDER SAINT AND ESCORT'],
    done: ['The float made it, and the parade is yours!', 'FINAL CONTACT DOWN // CONVOY DELIVERED'],
  },
};
